import { error } from '@sveltejs/kit';
import { contentBank } from '$lib/server/learn';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	return { pieces: contentBank(locals.user.id) };
};
