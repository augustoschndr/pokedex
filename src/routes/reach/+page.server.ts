import { error } from '@sveltejs/kit';
import { advice, METRICS, RANGES, reach } from '$lib/reach';
import { reading, WORDS, type PostKind } from '$lib/social';
import { timeZone } from '$lib/server/env';
import { listPieces } from '$lib/server/pieces';
import { claudeReading, publishedPosts } from '$lib/server/published';
import { accounts } from '$lib/server/social';
import { formatInZone, nowMs } from '$lib/server/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url, cookies }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const id = locals.user.id;
	const now = nowMs();
	const today = formatInZone(now, timeZone()).slice(0, 10);
	const all = publishedPosts(id, -1); // -1 is no limit: a year has to add up
	const names = accounts(id).map((a) => ({ key: `${a.platform}:${a.handle}`, platform: a.platform, handle: a.handle, problem: a.problem, stale: Boolean(a.problem) || now - (a.synced_epoch ?? 0) > 2 * 86_400_000 }));
	// Without choices in the address, the page opens the way you left it.
	const asked = url.search ? url.searchParams : new URLSearchParams(cookies.get('pokedex_reach'));
	const range = RANGES.find((r) => String(r.days) === asked.get('days')) ?? RANGES[1];
	const by = METRICS.find((m) => m === asked.get('by')) ?? 'views';
	const kinds = (Object.keys(WORDS) as PostKind[]).filter((k) => all.some((p) => p.kind === k));
	const kind = kinds.find((k) => k === asked.get('kind')) ?? null;
	// Only accounts with posts can be picked, the busiest first.
	const sent = Map.groupBy(all, (p) => `${p.platform}:${p.account}`);
	const picks = names.filter((n) => sent.has(n.key)).sort((a, b) => sent.get(b.key)!.length - sent.get(a.key)!.length);
	const some = picks.map((n) => n.key).filter((k) => asked.getAll('on').includes(k));
	const on = some.length && some.length < picks.length ? some : null;
	const tip = advice(all, today, now, by);
	// The next post already written for that channel, or the shapes to write one in.
	const piece = tip && listPieces(id).find((p) => !p.posted_day && p.channel?.trim().toLowerCase() === tip.platform);
	return {
		names,
		picks,
		range,
		on,
		by,
		kind,
		kinds,
		tip: tip && { ...tip, piece: piece ? { id: piece.id, title: piece.title } : null },
		claude: claudeReading(id),
		lines: reading(on ? all.filter((p) => on.includes(`${p.platform}:${p.account}`)) : all, now, names.filter((n) => n.stale).map((n) => n.key)),
		...reach(all, range, today, now, { on, kind, by })
	};
};
