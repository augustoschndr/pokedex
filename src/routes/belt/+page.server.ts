import { error, fail } from '@sveltejs/kit';
import { REWARD_TIERS } from '$lib/learn/belt';
import { getMeta, setMeta } from '$lib/server/db';
import { learnProgress } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const { belt, xp, trees, dragons, badges } = learnProgress(locals.user.id);
	return { belt, xp, posts: badges.find((b) => b.key === 'posts')?.have ?? 0, trees, dragons, badges, rewards: REWARD_TIERS.map((at) => ({ at, text: getMeta(locals.user!.id, `reward_${at}`) })) };
};

export const actions: Actions = {
	reward: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const at = REWARD_TIERS.find((tier) => String(tier) === form.get('at'));
		if (!at) return fail(400, { message: 'Unknown reward' });
		setMeta(locals.user.id, `reward_${at}`, String(form.get('text') ?? '').trim().slice(0, 120), '');
		return { saved: at };
	}
};
