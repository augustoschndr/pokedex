import { learnProgress } from '$lib/server/learn';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	progress: locals.user ? learnProgress(locals.user.id) : null
});
