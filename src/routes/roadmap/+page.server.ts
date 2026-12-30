import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The layout already loaded every tab; reuse it rather than query twice.
export const load: PageServerLoad = async ({ parent }) => {
	const { tabs } = await parent();
	if (!tabs) throw redirect(303, '/login');
	return tabs.roadmap;
};
