import { error, fail, redirect } from '@sveltejs/kit';
import { findLesson, lessonXp, slotsOf } from '$lib/learn/course';
import { journalEntries, lessonDrafts, recordLesson, saveDraft } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	if (!findLesson(params.id)) error(404, 'Not found');
	return { id: params.id, drafts: lessonDrafts(locals.user.id, params.id), journal: journalEntries(locals.user.id).filter((e) => e.text).slice(0, 4) };
};

export const actions: Actions = {
	draft: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const slot = form.get('slot');
		const text = form.get('text');
		if (typeof slot !== 'string' || typeof text !== 'string') return fail(400, { message: 'Bad draft' });
		if (!saveDraft(locals.user.id, params.id, slot, text)) return fail(400, { message: 'Bad draft' });
		return { saved: slot };
	},
	complete: async ({ locals, params, request }) => {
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
		// A quest is the piece it leaves: an empty one pays nothing and grows nothing.
		if (slotsOf(found.lesson).some((slot) => !written[slot]?.trim())) return fail(400, { message: 'Something is not written yet' });
		recordLesson(locals.user.id, params.id, lessonXp(found.lesson, right), written);
		redirect(303, '/learn');
	}
};
