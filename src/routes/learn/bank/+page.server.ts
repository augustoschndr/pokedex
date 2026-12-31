import { error, fail, redirect } from '@sveltejs/kit';
import { contentBank, markPosted, moveLesson } from '$lib/server/learn';
import { addDish, duePiece, freeDay, getPiece, inBank, listDishes, serveDish } from '$lib/server/pieces';
import { isLocked } from '$lib/server/publish';
import { resultActions } from '$lib/server/result-actions';
import { finishUpload, removeMedia } from '$lib/server/media';
import { wakeClaude } from '$lib/server/wake';
import { z } from 'zod';
import { TARGETS } from '$lib/social';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const due = duePiece(locals.user.id);
	return { due: due && { id: due.id, title: due.title }, dishes: listDishes(locals.user.id), free: freeDay(locals.user.id), pieces: contentBank(locals.user.id) };
};

export const actions: Actions = {
	start: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const voice = z.array(z.object({ upload: z.string(), ext: z.string(), size: z.coerce.number() })).max(5).safeParse(JSON.parse(String(form.get('voice') ?? '[]'))).data;
		const text = String(form.get('text') ?? '').replaceAll('\r\n', '\n').trim();
		const target = TARGETS.find((t) => t === form.get('target'));
		if (!voice || (!text && !voice.length) || text.length > 4000 || !target) return fail(400, { message: 'Write it or say it first.' });
		const audio = voice.map((part) => finishUpload(part.upload, part.ext, part.size, 'voice'));
		if (audio.includes(null)) {
			for (const name of audio) if (name) removeMedia(name);
			return fail(400, { message: 'The recording did not arrive.' });
		}
		const id = addDish(locals.user.id, text, target, { idea: { text, audio: audio as string[] } });
		wakeClaude();
		redirect(303, `/roadmap/${id}`);
	},
	serve: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const id = String(form.get('id'));
		const piece = getPiece(locals.user.id, id);
		// This page can be old: a day or a time you gave it on another device stays.
		if (!piece || !inBank(piece) || isLocked(locals.user.id, id)) return fail(409, { message: 'It has a day already.' });
		return serveDish(locals.user.id, id, String(form.get('day'))) ? { served: true } : fail(400, { message: 'That day did not work. Open the post and pick another.' });
	},
	move: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = moveLesson(locals.user.id, String((await request.formData()).get('id')));
		if (!id) return fail(400, { message: 'Finish the quest first' });
		redirect(303, `/roadmap/${id}`);
	},
	posted: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = (await request.formData()).get('id');
		if (typeof id !== 'string' || !markPosted(locals.user.id, id)) return fail(400, { message: 'Finish the quest first' });
		return { posted: id };
	},
	// ResultForm lives on Posted now. A page left open from before still posts here.
	...resultActions
};
