import { error, fail } from '@sveltejs/kit';
import { planPage } from '$lib/server/screens';
import { isoDateInZone } from '$lib/calendar';
import { setDue, setReached } from '$lib/server/checkpoints';
import { timeZone } from '$lib/server/env';
import { daySchema } from '$lib/server/schema';
import { nowMs } from '$lib/server/time';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const plan = planPage(locals.user.id);
	const phase = plan?.phases.find((item) => item.id === params.id) ?? null;
	if (!phase) error(404, 'Not found');
	return { phase, today: isoDateInZone(nowMs(), timeZone()) };
};

export const actions: Actions = {
	due: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const due = String(form.get('due') ?? '');
		if (due && !daySchema.safeParse(due).success) return fail(400, { message: 'That is not a day' });
		return setDue(locals.user.id, String(form.get('id') ?? ''), due) ? { ok: true } : fail(404, { message: 'Not found' });
	},
	reached: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		return setReached(locals.user.id, String(form.get('id') ?? ''), form.get('reached') === '1') ? { ok: true } : fail(409, { message: 'Already so' });
	}
};
