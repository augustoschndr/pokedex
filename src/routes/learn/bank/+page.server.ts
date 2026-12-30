import { error, fail } from '@sveltejs/kit';
import { contentBank, markPosted } from '$lib/server/learn';
import { duePiece } from '$lib/server/pieces';
import { resultActions } from '$lib/server/result-actions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const due = duePiece(locals.user.id);
	return { due: due && { id: due.id, title: due.title }, pieces: contentBank(locals.user.id) };
};

export const actions: Actions = {
	posted: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = (await request.formData()).get('id');
		if (typeof id !== 'string' || !markPosted(locals.user.id, id)) return fail(400, { message: 'Finish the quest first' });
		return { posted: id };
	},
	// ResultForm lives on Posted now. A page left open from before still posts here.
	...resultActions
};
