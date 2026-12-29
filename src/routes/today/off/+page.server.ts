import { error, fail, redirect } from '@sveltejs/kit';
import { canRest, restWeeks } from '$lib/learn/rest';
import { boardsOf } from '$lib/server/board';
import { learnProgress } from '$lib/server/learn';
import { daysOff, setDayOff } from '$lib/server/rest';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const first = boardsOf(locals.user.id)[0]?.since;
	if (!first) redirect(303, '/today');
	const { today, rest } = learnProgress(locals.user.id);
	const off = daysOff(locals.user.id);
	return {
		today,
		left: rest.left,
		weeks: restWeeks(today).map((week) => week.map((day) => ({ day, off: off.includes(day), open: day >= today && (off.includes(day) || canRest(first, rest.spent, day)) })))
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const { rest } = learnProgress(locals.user.id);
		if (!setDayOff(locals.user.id, String(form.get('day')), form.get('off') === '1', rest.spent)) return fail(400, { message: 'That day can’t be taken any more. Here is how it stands now.' });
		return { saved: true };
	}
};
