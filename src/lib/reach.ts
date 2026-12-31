import { addDays, diffDays, formatShort, parseIso, toIso } from './calendar.ts';
import { median, PLATFORM_NAME, settledBy, type Platform, type PostKind } from './social.ts';

/** Reach across every channel, from the posts as they stand now. Pure, so it can be tested without a server. */
export type Seen = { platform: Platform; id: string; account: string; kind: PostKind; text: string; day: string; at: number; views: number | null; likes: number | null; replies: number };

/** What the page counts. `count` below is always the one picked. */
export const METRICS = ['views', 'likes', 'replies'] as const;
export type Metric = (typeof METRICS)[number];
export const metricWord = (by: Metric, n: number) => (n === 1 ? { views: 'view', likes: 'like', replies: 'reply' }[by] : by);
type Counted<T extends Seen = Seen> = T & { count: number | null };
const counted = <T extends Seen>(posts: T[], by: Metric): Counted<T>[] => posts.map((p) => ({ ...p, count: p[by] }));

/** `on` keeps some accounts and `kind` one format. */
export type View = { on?: string[] | null; kind?: PostKind | null; by?: Metric };

export const RANGES = [
	{ days: 30, label: '30 days', short: '30D', unit: 'day' },
	{ days: 91, label: '13 weeks', short: '13W', unit: 'week' },
	{ days: 365, label: '12 months', short: '12M', unit: 'month' }
] as const;
export type Range = (typeof RANGES)[number];

/** Bottom to top in every column, and always in the same colour. */
export const ORDER: Platform[] = ['instagram', 'x', 'youtube', 'tiktok'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (day: string) => formatShort(day).split(', ')[1];

type Span = { from: string; to: string; name: string; tick: string };

/** The columns: 30 days, 13 weeks that end today, or 12 calendar months. */
export function spans(range: Range, today: string): Span[] {
	if (range.unit === 'month') {
		const { y, m } = parseIso(today);
		return Array.from({ length: 12 }, (_, i) => {
			const from = toIso(y, m - 11 + i, 1);
			const month = MONTHS[parseIso(from).m - 1];
			return { from, to: addDays(toIso(y, m - 10 + i, 1), -1), name: `${month} ${from.slice(0, 4)}`, tick: month[0] };
		});
	}
	const size = range.unit === 'week' ? 7 : 1;
	return Array.from({ length: range.days / size }, (_, i) => {
		const from = addDays(today, 1 - range.days + i * size);
		const to = addDays(from, size - 1);
		return { from, to, name: size === 1 ? formatShort(from) : `${short(from)} to ${short(to)}`, tick: short(from) };
	});
}

const sum = (posts: Counted[]) => posts.reduce((all, p) => all + (p.count ?? 0), 0);
/** Null when the platform gave no number for any of them, which is not the same as nobody watching. */
const given = (posts: Counted[]) => (posts.length && posts.every((p) => p.count === null) ? null : sum(posts));
const within = (from: string, to: string) => (p: Seen) => p.day >= from && p.day <= to;
const byCount = (a: Counted, b: Counted) => (b.count ?? -1) - (a.count ?? -1);

/** The middle post, so one hit does not speak for all. Posts still collecting views are left out. Null when there are too few. */
function typical(posts: Counted[], now: number, enough: number): number | null {
	const list = posts.filter((p) => p.count !== null && p.at <= settledBy(now)).map((p) => p.count!);
	return list.length >= enough ? median(list) : null;
}

const key = (p: Pick<Seen, 'platform' | 'account'>) => `${p.platform}:${p.account}`;

/** Everything the page shows for one range. The list of channels always has them all. */
export function reach<T extends Seen>(list: T[], range: Range, today: string, now: number, { on = null, kind = null, by = 'views' }: View = {}) {
	const known = on ? list.filter((p) => on.includes(key(p))) : list;
	const all = counted(kind ? list.filter((p) => p.kind === kind) : list, by);
	const columns = spans(range, today);
	const [from, to] = [columns[0].from, today];
	const everyone = all.filter(within(from, to));
	const mine = on ? all.filter((p) => on.includes(key(p))) : all;
	const posts = mine.filter(within(from, to));

	// The time before is only compared when every channel was already being read then: X goes back 90 days at first, the others 50 posts or so.
	const before = addDays(from, -(diffDays(from, to) + 1));
	const compared = mine.filter(within(before, addDays(from, -1)));
	const comparable = [...Map.groupBy([...posts, ...compared], key).keys()].every((k) => known.some((p) => key(p) === k && p.day < before));
	const change = (is: number, was: number) => (comparable && was > 0 ? Math.round((is / was - 1) * 100) : null);

	const total = sum(everyone);
	// How far back each account is known. A column before all of that is unknown, not empty.
	const since = [...Map.groupBy(known, key)].map(([key, list]) => ({ key, day: list.reduce((day, p) => (p.day < day ? p.day : day), today) }));
	return {
		since: since.filter((s) => s.day > from),
		posts: posts.length,
		count: given(posts),
		totals: METRICS.map((by) => ({ by, count: given(counted(posts, by)) })),
		typical: typical(posts, now, 4),
		countChange: given(posts) === null ? null : change(sum(posts), sum(compared)),
		postsChange: change(posts.length, compared.length),
		columns: columns.map(({ from, to, name, tick }) => {
			const here = posts.filter(within(from, to));
			const best = [...here].sort(byCount)[0];
			return {
				name,
				tick,
				posts: here.length,
				unknown: since.every((s) => s.day > to),
				count: given(here),
				parts: ORDER.map((platform) => ({ platform, list: here.filter((p) => p.platform === platform) }))
					.filter(({ list }) => list.length)
					.map(({ platform, list }) => ({ platform, posts: list.length, count: sum(list) })),
				best: best ? { platform: best.platform, id: best.id, text: best.text, count: best.count } : null
			};
		}),
		channels: [...Map.groupBy(everyone, key)]
			.map(([k, list]) => ({ key: k, platform: list[0].platform, account: list[0].account, posts: list.length, count: given(list), typical: typical(list, now, 4), postShare: list.length / everyone.length, share: total ? sum(list) / total : 0 }))
			.sort((a, b) => (b.count ?? -1) - (a.count ?? -1)),
		formats: [...Map.groupBy(posts, (p) => `${p.platform}:${p.kind}`)]
			.map(([k, list]) => ({ key: k, platform: list[0].platform, kind: list[0].kind, posts: list.length, last: list.reduce((day, p) => (p.day > day ? p.day : day), ''), typical: typical(list, now, 3) }))
			.filter((f): f is typeof f & { typical: number } => f.typical !== null)
			.sort((a, b) => b.typical - a.typical),
		top: posts.filter((p) => p.count).sort(byCount).slice(0, 5)
	};
}

/** Where one more post brings the most, against where your posts go now. Null when there is only one channel to speak of. */
export function advice(all: Seen[], today: string, now: number, by: Metric = 'views'): { platform: Platform; title: string; body: string; versus: { platform: Platform; typical: number }[] } | null {
	const year = counted(all, by).filter(within(addDays(today, -364), today));
	const month = addDays(today, -29);
	const channels = [...Map.groupBy(year, (p) => p.platform)]
		.map(([platform, list]) => ({ platform, list, typical: typical(list, now, 4), lately: list.filter((p) => p.day >= month).length }))
		.filter((c): c is typeof c & { typical: number } => c.typical !== null)
		.sort((a, b) => b.typical - a.typical);
	const best = channels[0];
	const busy = channels.slice(1).sort((a, b) => b.lately - a.lately || b.list.length - a.list.length)[0];
	if (!best || !busy || best.typical <= busy.typical) return null;
	const [top, other] = [PLATFORM_NAME[best.platform], PLATFORM_NAME[busy.platform]];
	const count = (n: number) => (n === 0 ? 'not once' : n === 1 ? 'once' : `${n} times`);
	const ratio = busy.typical ? best.typical / busy.typical : 0;
	const title = ratio >= 2 ? `One ${top} post gets the ${by} of ${Math.round(ratio)} on ${other}` : `${top} gets you more ${by} a post than ${other}`;
	const body =
		best.lately < busy.lately
			? `In the last 30 days you posted ${count(busy.lately)} on ${other} and ${count(best.lately)} on ${top}.`
			: best.lately
				? `You posted there ${count(best.lately)} in the last 30 days.`
				: `Nothing went out there in the last 30 days.`;
	return { platform: best.platform, title, body, versus: [best, busy].map(({ platform, typical }) => ({ platform, typical })) };
}

/** A round number just above the tallest column, with a middle that is round too. */
export function ceiling(max: number): number {
	const unit = 10 ** Math.floor(Math.log10(Math.max(max, 2)));
	return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((n) => Math.round(n * unit * 10) / 10).find((n) => n >= max && n % 2 === 0) ?? 10 * unit;
}
