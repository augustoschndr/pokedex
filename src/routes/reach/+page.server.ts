import { error } from '@sveltejs/kit';
import { advice, RANGES, reach } from '$lib/reach';
import { reading } from '$lib/social';
import { timeZone } from '$lib/server/env';
import { listPieces } from '$lib/server/pieces';
import { claudeReading, publishedPosts } from '$lib/server/published';
import { accounts } from '$lib/server/social';
import { formatInZone, nowMs } from '$lib/server/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const id = locals.user.id;
	const now = nowMs();
	const today = formatInZone(now, timeZone()).slice(0, 10);
	const all = publishedPosts(id, -1); // -1 is no limit: a year has to add up
	const names = accounts(id).map((a) => ({ key: `${a.platform}:${a.handle}`, platform: a.platform, handle: a.handle, problem: a.problem, stale: Boolean(a.problem) || now - (a.synced_epoch ?? 0) > 2 * 86_400_000 }));
	const range = RANGES.find((r) => String(r.days) === url.searchParams.get('days')) ?? RANGES[1];
	const on = names.find((n) => n.key === url.searchParams.get('on')) ?? null;
	const tip = advice(all, today, now);
	// The next post already written for that channel, or the shapes to write one in.
	const piece = tip && listPieces(id).find((p) => !p.posted_day && p.channel?.trim().toLowerCase() === tip.platform);
	return {
		names,
		range,
		on,
		tip: tip && { ...tip, piece: piece ? { id: piece.id, title: piece.title } : null },
		claude: claudeReading(id),
		lines: reading(on ? all.filter((p) => `${p.platform}:${p.account}` === on.key) : all, now, names.filter((n) => n.stale).map((n) => n.key)),
		...reach(all, range, today, now, on?.key)
	};
};
