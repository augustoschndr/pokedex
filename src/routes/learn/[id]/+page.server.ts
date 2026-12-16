import { error, fail, redirect } from '@sveltejs/kit';
import { findLesson, lessonXp, slotsOf } from '$lib/learn/course';
import { lessonDrafts, recordLesson } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	if (!findLesson(params.id)) error(404, 'Not found');
	return { id: params.id, drafts: lessonDrafts(locals.user.id, params.id) };
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const found = findLesson(params.id);
		if (!found) error(404, 'Not found');
		const form = await request.formData();
		const right = Number(form.get('right'));
		if (!Number.isInteger(right) || right < 0) return fail(400, { message: 'Bad score' });
		const written: Record<string, string> = {};
		for (const slot of slotsOf(found.lesson)) {
			const value = form.get(`slot_${slot}`);
			if (typeof value === 'string') written[slot] = value;
		}
		recordLesson(locals.user.id, params.id, lessonXp(found.lesson, right), written);
		redirect(303, '/learn');
	}
};
