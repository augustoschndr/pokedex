import { error, fail, redirect } from '@sveltejs/kit';
import { saveTask } from '$lib/server/content';
import { readTaskForm } from '$lib/server/task-form';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const edit = readTaskForm(await request.formData());
		if (!edit) return fail(400, { message: 'A task needs a name' });
		redirect(303, `/you/${saveTask(locals.user.id, null, edit)}`);
	}
};
