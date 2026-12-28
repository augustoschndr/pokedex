import { error, fail } from '@sveltejs/kit';
import { finishUpload, mediaFile, removeMedia } from '$lib/server/media';
import { listNotes } from '$lib/server/notes';
import { changeMedia, editPiece, getPiece, makeStills, postPiece, unpostPiece } from '$lib/server/pieces';
import { isLocked, isSending, lastAccountFor, publishView, startPublish } from '$lib/server/publish';
import { accounts, accountView } from '$lib/server/social';
import { planPost } from '$lib/social';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const piece = getPiece(locals.user.id, params.id);
	if (!piece) error(404, 'Not found');
	const platform = planPost(piece.channel, piece.posts)?.platform;
	return {
		publish: publishView(locals.user.id, piece.id),
		accounts: accounts(locals.user.id).filter((a) => a.platform === platform).map(accountView),
		lastAccount: platform ? lastAccountFor(locals.user.id, piece.brand, platform) : null,
		// A file that was never uploaded is left out rather than shown broken.
		piece: { ...piece, posts: piece.posts.map((post) => ({ ...post, media: post.media.filter((name) => mediaFile(name)) })) },
		missing: piece.posts.flatMap((post) => post.media).filter((name) => !mediaFile(name)).length,
		notes: listNotes(locals.user.id, { kind: 'piece', id: piece.id })
	};
};

const BUSY = 'It is going out, or may be out already';

export const actions: Actions = {
	publish: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const problem = startPublish(locals.user.id, params.id, String(form.get('account') ?? ''), String(form.get('shown') ?? ''));
		return problem ? fail(400, { message: problem }) : { ok: true };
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
	save: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (isLocked(locals.user.id, params.id)) return fail(409, { message: BUSY });
		const texts = (await request.formData()).getAll('text').map((t) => String(t).replaceAll('\r\n', '\n').slice(0, 4000));
		return editPiece(locals.user.id, params.id, texts) ? { ok: true } : fail(400, { message: 'A post needs some text' });
	},
	posted: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (isSending(locals.user.id, params.id)) return fail(409, { message: BUSY });
		return postPiece(locals.user.id, params.id) ? { ok: true } : fail(400, { message: 'Already posted' });
	},
	unpost: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		return unpostPiece(locals.user.id, params.id) ? { ok: true } : fail(400, { message: 'Not posted yet' });
	}
};
