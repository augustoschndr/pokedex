import { isoDateInZone } from '$lib/calendar';
import { timeZone } from '$lib/server/env';
import { planPage } from '$lib/server/screens';
import { nowMs } from '$lib/server/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	return { plan: locals.user ? planPage(locals.user.id) : null, today: isoDateInZone(nowMs(), timeZone()) };
};
