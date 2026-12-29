import { error, fail, redirect } from '@sveltejs/kit';
import { tickBoard } from '$lib/server/board';
import { isoDateInZone } from '$lib/calendar';
import { timeZone } from '$lib/server/env';
import { nowMs } from '$lib/server/time';
import { currentTodos, toggleTodo } from '$lib/server/content';
import type { Actions, PageServerLoad } from './$types';

// The layout already loaded every tab; reuse it rather than query twice.
export const load: PageServerLoad = async ({ parent }) => {
	const { tabs } = await parent();
	if (!tabs) throw redirect(303, '/login');
	return tabs.today;
};

export const actions: Actions = {
	tick: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		if (!tickBoard(locals.user.id, String(form.get('day')), String(form.get('id')), form.get('done') === '1')) return fail(400);
		return { ticked: true };
	},
	/** `done` says what you wanted, so a double tap or a second device never flips it back. Only on its own day: a page left open overnight must not open yesterday's task again. */
	task: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const task = currentTodos(locals.user.id).items.find((t) => t.id === String(form.get('id')));
		if (!task || form.get('day') !== isoDateInZone(nowMs(), timeZone())) return fail(400);
		if (task.done !== (form.get('done') === '1')) toggleTodo(locals.user.id, task.id);
		return { ticked: true };
	}
};
