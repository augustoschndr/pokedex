import { error, fail, redirect } from '@sveltejs/kit';
import { AUTOS, MAX_ITEMS, type Auto, type BoardItem } from '$lib/learn/board';
import { boardsOf, nextStart, saveBoard } from '$lib/server/board';
import { randomId } from '$lib/server/crypto';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const boards = boardsOf(locals.user.id);
	// Tasks and posts have their own place in the day now.
	return { items: (boards.at(-1)?.items ?? []).filter((i) => i.auto !== 'task' && i.auto !== 'post'), tomorrow: boards.length > 0 && nextStart(locals.user.id) > boards[0].since };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const all = (key: string) => form.getAll(key).map((v) => (typeof v === 'string' ? v.trim() : ''));
		const [ids, texts, ats, points, autos] = ['id', 'text', 'at', 'points', 'auto'].map(all);
		if ([texts, ats, points, autos].some((list) => list.length !== ids.length) || ids.length > MAX_ITEMS) return fail(400, { message: 'Not saved. Load the page again.' });
		const items: BoardItem[] = ids.map((id, i) => ({
			id: /^[A-Za-z0-9._:-]{1,200}$/.test(id) ? id : randomId(),
			text: texts[i].slice(0, 80),
			at: /^([01]\d|2[0-3]):[0-5]\d$/.test(ats[i]) ? ats[i] : null,
			points: Number(points[i]),
			auto: Object.hasOwn(AUTOS, autos[i]) ? (autos[i] as Auto) : null
		}));
		const problem = saveBoard(locals.user.id, items, true);
		if (problem) return fail(400, { message: problem });
		redirect(303, '/today');
	}
};
