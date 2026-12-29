import { error, fail, redirect } from '@sveltejs/kit';
import { chooseTasks, dayChoices } from '$lib/server/day-tasks';
import { learnProgress } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const { board, today, worked } = learnProgress(locals.user.id);
	if (!board?.tasks) redirect(303, '/today');
	return { day: today, picked: board.tasks.map((t) => t.key), choices: dayChoices(locals.user.id, new Set(worked)) };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		if (!chooseTasks(locals.user.id, String(form.get('day')), form.getAll('key').map(String), new Set(learnProgress(locals.user.id).worked))) return fail(400, { message: 'The day or your tasks changed. Load the page again.' });
		redirect(303, '/today');
	}
};
