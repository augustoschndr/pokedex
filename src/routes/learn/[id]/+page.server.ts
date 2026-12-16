import { error, fail, redirect } from '@sveltejs/kit';
import { findLesson, lessonXp } from '$lib/learn/course';
import { recordLesson } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	if (!findLesson(params.id)) error(404, 'Not found');
	return { id: params.id };
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const found = findLesson(params.id);
		if (!found) error(404, 'Not found');
		const right = Number((await request.formData()).get('right'));
		if (!Number.isInteger(right) || right < 0) return fail(400, { message: 'Bad score' });
		recordLesson(locals.user.id, params.id, lessonXp(found.lesson, right));
		redirect(303, '/learn');
	}
};
