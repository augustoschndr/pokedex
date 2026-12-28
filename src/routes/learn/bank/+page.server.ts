import { error, fail } from '@sveltejs/kit';
import { contentBank, linkForm, logResultForm, markPosted, postLog, reviewPosts } from '$lib/server/learn';
import { duePiece } from '$lib/server/pieces';
import { accounts } from '$lib/server/social';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const due = duePiece(locals.user.id);
	const log = postLog(locals.user.id);
	return { connected: accounts(locals.user.id).length > 0, due: due && { id: due.id, title: due.title }, pieces: contentBank(locals.user.id), log, open: reviewPosts(locals.user.id).week.filter((p) => !p.brought).length };
};

export const actions: Actions = {
	posted: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = (await request.formData()).get('id');
		if (typeof id !== 'string' || !markPosted(locals.user.id, id)) return fail(400, { message: 'Finish the quest first' });
		return { posted: id };
	},
	result: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (!logResultForm(locals.user.id, await request.formData())) return fail(400, { message: 'Check the numbers' });
		return { logged: true };
	},
	link: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const problem = await linkForm(locals.user.id, await request.formData());
		return problem ? fail(400, { message: problem }) : { linked: true };
	}
};
