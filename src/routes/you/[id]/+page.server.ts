import { error, fail, redirect } from '@sveltejs/kit';
import { getTask, putAwayTask, saveTask } from '$lib/server/content';
import { readTaskForm } from '$lib/server/task-form';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const task = getTask(locals.user.id, 'todo', params.id);
	if (!task) error(404, 'Not found');
	return { task };
};

export const actions: Actions = {
	save: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const edit = readTaskForm(await request.formData());
		if (!edit) return fail(400, { message: 'A task needs a name' });
		return saveTask(locals.user.id, params.id, edit) ? { ok: true } : fail(404, { message: 'Not found' });
	},
	away: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (!putAwayTask(locals.user.id, params.id, true)) return fail(404, { message: 'Not found' });
		redirect(303, '/you');
	},
	back: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		return putAwayTask(locals.user.id, params.id, false) ? { ok: true } : fail(404, { message: 'Not found' });
	}
};
