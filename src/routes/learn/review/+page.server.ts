import { error, fail } from '@sveltejs/kit';
import { weekReview } from '$lib/learn/results';
import { linkForm, logResultForm, reviewPosts } from '$lib/server/learn';
import { addDays } from '$lib/calendar';
import { addNote } from '$lib/server/notes';
import { accounts } from '$lib/server/social';
import { wakeClaude } from '$lib/server/wake';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const { week, older, today } = reviewPosts(locals.user.id);
	return { connected: accounts(locals.user.id).length > 0, week, older, review: weekReview(week), from: addDays(today, -6), to: today };
};

export const actions: Actions = {
	result: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (!logResultForm(locals.user.id, await request.formData())) return fail(400, { message: 'Check the numbers' });
		return { logged: true };
	},
	link: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const problem = await linkForm(locals.user.id, await request.formData());
		return problem ? fail(400, { message: problem }) : { linked: true };
	},
	plan: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const text = (await request.formData()).get('text');
		if (typeof text !== 'string' || !text.trim()) return fail(400, { message: 'Write what you want to post' });
		// Claude reads it with the week's numbers (GET /api/v1/posts) and writes next week's Roadmap.
		addNote(locals.user.id, 'you', `Sunday review, next week:\n${text.trim().slice(0, 3900)}`, null);
		wakeClaude();
		return { planned: true };
	}
};
