import { error } from '@sveltejs/kit';
import { listNotes } from '$lib/server/notes';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	return { notes: listNotes(locals.user.id) };
};
