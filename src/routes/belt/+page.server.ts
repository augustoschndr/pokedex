import { error, fail } from '@sveltejs/kit';
import { REWARD_TIERS } from '$lib/learn/belt';
import { getMeta, setMeta } from '$lib/server/db';
import { dropHigherCounts, learnProgress, MAX_FOLLOWERS, saveFollowers } from '$lib/server/learn';
import type { Actions, PageServerLoad } from './$types';

/** The tiers were 6, 12 and 18. The keys stay, so a reward written before still shows. */
const rewardKey = (at: number) => `reward_${(at / 9) * 6}`;

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const { belt, followers, xp, trees, dragons, badges } = learnProgress(locals.user.id);
	return { belt, followers, xp, posts: badges.find((b) => b.key === 'posts')?.have ?? 0, trees, dragons, badges, rewards: REWARD_TIERS.map((at) => ({ at, text: getMeta(locals.user!.id, rewardKey(at)) })) };
};

export const actions: Actions = {
	followers: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		// "9.000" and "9,000" are both nine thousand.
		const text = String((await request.formData()).get('count') ?? '').trim();
		const count = /^(\d+|\d{1,3}([.,\s]\d{3})+)$/.test(text) ? Number(text.replace(/\D/g, '')) : NaN;
		if (!(count <= MAX_FOLLOWERS)) return fail(400, { message: 'Write the whole number, like 1240' });
		saveFollowers(locals.user.id, count);
		return { saved: 'followers' };
	},
	slip: ({ locals }) => {
		if (!locals.user) error(401, 'Unauthorized');
		dropHigherCounts(locals.user.id);
		return { saved: 'followers' };
	},
	reward: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const at = REWARD_TIERS.find((tier) => String(tier) === form.get('at'));
		if (!at) return fail(400, { message: 'Unknown reward' });
		setMeta(locals.user.id, rewardKey(at), String(form.get('text') ?? '').trim().slice(0, 120), '');
		return { saved: at };
	}
};
