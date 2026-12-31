import { error, fail } from '@sveltejs/kit';
import { figmaUrl, readFigmaLink } from '$lib/figma';
import { updateFromFigma } from '$lib/server/figma';
import { finishUpload, mediaFile, removeMedia } from '$lib/server/media';
import { listNotes } from '$lib/server/notes';
import { changeMedia, editPiece, getPiece, keepsPosted, makeStills, unpostPiece } from '$lib/server/pieces';
import { isLocked, lastAccounts, postedByHand, publishViews, startPublish, unschedule } from '$lib/server/publish';
import { accounts, accountView, configured, figmaAccount } from '$lib/server/social';
import { formatInZone, nowMs, zonedEpoch } from '$lib/server/time';
import { byHand, TARGETS } from '$lib/social';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const piece = getPiece(locals.user.id, params.id);
	if (!piece) error(404, 'Not found');
	return {
		keepsPosted: keepsPosted(locals.user.id, piece.id),
		outs: publishViews(locals.user.id, piece.id),
		accounts: accounts(locals.user.id).filter((a) => !byHand(a.platform)).map(accountView),
		last: lastAccounts(locals.user.id, piece.brand),
		figma: { on: Boolean(figmaAccount(locals.user.id)), ready: configured('figma'), url: piece.figma && figmaUrl(piece.figma) },
		now: formatInZone(nowMs()).slice(0, 16),
		// A file that was never uploaded is left out rather than shown broken.
		piece: { ...piece, posts: piece.posts.map((post) => ({ ...post, media: post.media.filter((name) => mediaFile(name)) })) },
		missing: piece.posts.flatMap((post) => post.media).filter((name) => !mediaFile(name)).length,
		notes: listNotes(locals.user.id, { kind: 'piece', id: piece.id })
	};
};

const BUSY = 'It has a time, is going out, or may be out already';

const level = z.number().int().min(1).max(100);
const songSchema = z.object({ id: z.string().regex(/^\d{1,40}$/), title: z.string().max(200), artist: z.string().max(200), volume: level, voice: level });
const orderSchema = z.object({
	at: z.object({ day: z.string(), time: z.string() }).nullable(),
	to: z.array(z.object({ platform: z.enum(TARGETS), account: z.string().max(200), hand: z.boolean().optional(), text: z.string().max(25_000).optional(), song: songSchema.optional(), shown: z.string().max(200_000) })).min(1).max(TARGETS.length)
});

export const actions: Actions = {
	publish: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		let order: z.infer<typeof orderSchema>;
		try {
			order = orderSchema.parse(JSON.parse(String((await request.formData()).get('order'))));
		} catch {
			return fail(400, { message: 'Pick where and when it goes out.' });
		}
		const at = order.at && zonedEpoch(order.at.day, order.at.time);
		if (order.at && !at) return fail(400, { message: 'Pick a day and a time.' });
		const problem = startPublish(locals.user.id, params.id, order.to, at);
		return problem ? fail(400, { message: problem }) : { ok: true };
	},
	unschedule: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		return unschedule(locals.user.id, params.id, String((await request.formData()).get('platform'))) ? { ok: true } : fail(409, { message: 'Too late, it is going out already.' });
	},
	attach: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (isLocked(locals.user.id, params.id)) return fail(409, { message: BUSY });
		const form = await request.formData();
		const name = finishUpload(String(form.get('upload')), String(form.get('ext')), Number(form.get('size')));
		if (name && changeMedia(locals.user.id, params.id, name, true)) {
			// The file is on the post already: without its small pictures the Roadmap shows the channel's letters.
			await makeStills(name).catch((cause) => console.error('stills', cause instanceof Error ? cause.message : cause));
			return { ok: true };
		}
		if (name) removeMedia(name);
		return fail(400, { message: 'That file was not added. Try once more.' });
	},
	detach: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (isLocked(locals.user.id, params.id)) return fail(409, { message: BUSY });
		return changeMedia(locals.user.id, params.id, String((await request.formData()).get('name')), false) ? { ok: true } : fail(400, { message: 'That file stays' });
	},
	figma: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (isLocked(locals.user.id, params.id)) return fail(409, { message: BUSY });
		const spot = readFigmaLink(String((await request.formData()).get('link')));
		if (!spot) return fail(400, { message: 'That is not a link to a slide. In Figma, tap the first slide and copy its link.' });
		const problem = await updateFromFigma(locals.user.id, params.id, spot);
		return problem ? fail(400, { message: problem }) : { ok: true };
	},
	save: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (isLocked(locals.user.id, params.id)) return fail(409, { message: BUSY });
		const texts = (await request.formData()).getAll('text').map((t) => String(t).replaceAll('\r\n', '\n').slice(0, 4000));
		return editPiece(locals.user.id, params.id, texts) ? { ok: true } : fail(400, { message: 'A post needs some text' });
	},
	posted: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const platform = (await request.formData()).get('platform');
		const problem = postedByHand(locals.user.id, params.id, platform ? String(platform) : undefined);
		return problem ? fail(409, { message: problem }) : { ok: true };
	},
	unpost: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (keepsPosted(locals.user.id, params.id)) return fail(409, { message: 'It is out on another platform' });
		return unpostPiece(locals.user.id, params.id) ? { ok: true } : fail(400, { message: 'Not posted yet' });
	}
};
