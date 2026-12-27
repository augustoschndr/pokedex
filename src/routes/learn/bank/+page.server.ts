import { error, fail } from '@sveltejs/kit';
import { contentBank, markPosted, postLog } from '$lib/server/learn';
import { duePiece } from '$lib/server/pieces';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const due = duePiece(locals.user.id);
	return { due: due && { id: due.id, title: due.title }, pieces: contentBank(locals.user.id), log: postLog(locals.user.id) };
};

export const actions: Actions = {
	posted: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = (await request.formData()).get('id');
		if (typeof id !== 'string' || !markPosted(locals.user.id, id)) return fail(400, { message: 'Finish the quest first' });
		return { posted: id };
	}
};
