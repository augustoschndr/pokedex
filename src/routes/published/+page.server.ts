import { error } from '@sveltejs/kit';
import { addDays } from '$lib/calendar';
import { reading } from '$lib/social';
import { postLog, reviewPosts } from '$lib/server/learn';
import { claudeReading, publishedPosts } from '$lib/server/published';
import { resultActions } from '$lib/server/result-actions';
import { accounts } from '$lib/server/social';
import { nowMs } from '$lib/server/time';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const id = locals.user.id;
	const all = publishedPosts(id);
	const on = url.searchParams.get('on');
	const names = accounts(id).map((a) => ({ key: `${a.platform}:${a.handle}`, platform: a.platform, handle: a.handle, problem: a.problem, stale: Boolean(a.problem) || nowMs() - (a.synced_epoch ?? 0) > 2 * 86_400_000 }));
	const picked = names.some((n) => n.key === on) ? on : null;
	const posts = picked ? all.filter((p) => `${p.platform}:${p.account}` === picked) : all;
	const { today, week } = reviewPosts(id);
	const from = addDays(today, -29);
	const month = posts.filter((p) => p.day >= from);
	const logs = postLog(id, from).filter((l) => !picked || month.some((p) => p.postId === l.id));
	const sum = (list: (number | null | undefined)[]) => list.reduce<number>((a, b) => a + (b ?? 0), 0);
	return {
		log: postLog(id),
		open: week.filter((p) => !p.brought).length,
		posts,
		names,
		picked,
		claude: claudeReading(id),
		lines: reading(posts, nowMs(), names.filter((n) => n.stale).map((n) => n.key)),
		month: { posts: month.length, views: sum(month.map((p) => p.views)), hasViews: month.some((p) => p.views !== null), replies: sum(month.map((p) => p.replies)), chats: sum(logs.map((l) => l.brought?.convos)), clients: sum(logs.map((l) => l.brought?.clients)) }
	};
};

export const actions: Actions = resultActions;
