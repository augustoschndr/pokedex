import { redirect } from '@sveltejs/kit';
import { tabsData } from '$lib/server/tabs';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) throw redirect(303, '/login');
	return tabsData(locals.user.id).today;
};
