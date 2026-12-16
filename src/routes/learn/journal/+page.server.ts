import { error, fail } from '@sveltejs/kit';
import { addJournal, journalEntries, markCrumb } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) error(401, 'Unauthorized');
	// A decision tapped on the trail arrives here to be written down and dated.
	return { entries: journalEntries(locals.user.id), start: (url.searchParams.get('start') ?? '').slice(0, 300) };
};

export const actions: Actions = {
	add: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const text = (await request.formData()).get('text');
		if (typeof text !== 'string' || !addJournal(locals.user.id, text)) return fail(400, { message: 'Write something first' });
		return { added: true };
	},
	crumb: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id) || !markCrumb(locals.user.id, id)) return fail(400, { message: 'Already posted' });
		return { crumb: id };
	}
};
