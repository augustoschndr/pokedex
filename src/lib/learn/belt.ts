import { addDays, startOfWeek } from '../calendar.ts';
import { WEEKLY_JOURNAL, WEEKLY_LETTERS, WEEKLY_POSTS } from './course.ts';

/** XP that makes a day count. One tree. */
export const DAY_GOAL = 27;

/**
 * One step of the ladder: 9 posts and the XP that comes with them. Belt 1 asks for one step, belt 2 for two more,
 * belt 3 for three more, so every belt is longer than the last by the same amount.
 */
export const STEP = { posts: 9, xp: 540 } as const;

/** Each belt also teaches one martial art, worn as its badge. */
export type Art = { name: string; from: string; emoji: string; lesson: string };

/** Karate's order. A belt asks for XP and for posts that really went out, so studying alone never earns one. */
export const BELTS: { name: string; color: string; art?: Art }[] = [
	{ name: 'White', color: '#f4f1ea' },
	{ name: 'Yellow', color: '#e9bd3a', art: { name: 'Oil wrestling', from: 'Turkey', emoji: '🤼', lesson: 'Nothing is easy to hold. Grip it again.' } },
	{ name: 'Orange', color: '#dd7a2e', art: { name: 'Tahtib', from: 'Egypt', emoji: '🥁', lesson: 'It is done to music, with people watching.' } },
	{ name: 'Green', color: '#3f8a5a', art: { name: 'Backhold', from: 'Scotland', emoji: '🫂', lesson: 'Let go first and you lose. Keep the rhythm.' } },
	{ name: 'Blue', color: '#2443c9', art: { name: 'Vovinam', from: 'Vietnam', emoji: '🦵', lesson: 'Known for flying scissor takedowns. Take the leap.' } },
	{ name: 'Purple', color: '#6b45a8', art: { name: 'Muay Thai', from: 'Thailand', emoji: '🥊', lesson: 'Eight ways to strike. Use every channel.' } },
	{ name: 'Brown', color: '#7a4a2b', art: { name: 'Silat', from: 'Malaysia', emoji: '🐅', lesson: 'Work up close. Talk to people one by one.' } },
	{ name: 'Black', color: '#1b1917', art: { name: 'Capoeira', from: 'Brazil', emoji: '🤸', lesson: 'Fight, dance and music at once. Your own style.' } }
];
export const BLACK = BELTS.length - 1;

/** The big goals, in followers over all accounts: multiples of 9, each about three times the last. Black asks for the first, each dan for the next. The coloured belts never ask: you can't control followers, only the work. */
export const BIG_GOALS = [9_000, 27_000, 90_000, 297_000, 999_000];

export type Belt = { rank: number; name: string; xp: number; posts: number; followers: number; color: string; /** Gold bars on the black belt. */ dan: number };

const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** After black the ladder goes on the same way: each dan is a step longer and asks for the next big goal. */
export function beltOf(rank: number): Belt {
	const base = BELTS[Math.min(rank, BLACK)];
	const over = Math.max(0, rank - BLACK);
	const steps = (rank * (rank + 1)) / 2;
	return {
		rank,
		name: over ? `Black belt, ${nth(over + 1)} dan` : `${base.name} belt`,
		xp: steps * STEP.xp,
		posts: steps * STEP.posts,
		followers: rank < BLACK ? 0 : BIG_GOALS[Math.min(over, BIG_GOALS.length - 1)],
		color: base.color,
		dan: rank < BLACK ? 0 : over + 1
	};
}

export type BeltView = { now: Belt; next: Belt; xpLeft: number; postsLeft: number; followersLeft: number; xpPart: number; postsPart: number };

/** `kept` is the highest belt already shown, so a change to the ladder never takes one back. */
export function beltFor(xp: number, posts: number, followers = 0, kept = 0): BeltView {
	let rank = kept;
	const earned = (b: Belt) => xp >= b.xp && posts >= b.posts && followers >= b.followers;
	while (earned(beltOf(rank + 1))) rank++;
	const now = beltOf(rank);
	const next = beltOf(rank + 1);
	const part = (have: number, from: number, to: number) => Math.min(1, Math.max(0, (have - from) / (to - from)));
	return {
		now,
		next,
		xpLeft: Math.max(0, next.xp - xp),
		postsLeft: Math.max(0, next.posts - posts),
		followersLeft: Math.max(0, next.followers - followers),
		xpPart: part(xp, now.xp, next.xp),
		postsPart: part(posts, now.posts, next.posts)
	};
}

export type BigGoalView = { have: number; goal: number; part: number; belt: string };

/** The mountain behind the belts: the first big goal not reached yet. Null once all are. */
export function bigGoalFor(followers: number): BigGoalView | null {
	const i = BIG_GOALS.findIndex((goal) => followers < goal);
	return i < 0 ? null : { have: followers, goal: BIG_GOALS[i], part: followers / BIG_GOALS[i], belt: beltOf(BLACK + i).name };
}

/** One count per day, so typing again the same day fixes a slip. The best day counts: a belt is never taken back. */
export function bestCount(days: Record<string, number>): number {
	return Math.max(0, ...Object.values(days));
}

/** "210 XP and 2 posts" */
export function beltAsk(b: { xpLeft: number; postsLeft: number; followersLeft: number }): string {
	const asks = [b.xpLeft ? `${b.xpLeft.toLocaleString('en')} XP` : '', b.postsLeft ? `${b.postsLeft} ${b.postsLeft === 1 ? 'post' : 'posts'}` : '', b.followersLeft ? `${b.followersLeft.toLocaleString('en')} ${b.followersLeft === 1 ? 'follower' : 'followers'}` : ''].filter(Boolean);
	return asks.length > 2 ? `${asks[0]}, ${asks[1]} and ${asks[2]}` : asks.join(' and ');
}

/** Days that reached the goal. */
export function treesOf(rows: { day: string; xp: number }[]): number {
	const byDay = new Map<string, number>();
	for (const r of rows) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.xp);
	return [...byDay.values()].filter((xp) => xp >= DAY_GOAL).length;
}

/** Weeks, Monday to Sunday, with the whole rhythm done: the posts, the Letter and the journal days. */
export function dragonsOf(posts: string[], letters: string[], journalDays: string[]): number {
	const count = (days: string[], week: string) => days.filter((d) => startOfWeek(d) === week).length;
	return [...new Set(letters.map(startOfWeek))].filter(
		(week) => count(posts, week) >= WEEKLY_POSTS && count(letters, week) >= WEEKLY_LETTERS && count(journalDays, week) >= WEEKLY_JOURNAL
	).length;
}

export function longestStreak(days: string[]): number {
	const set = new Set(days);
	let best = 0;
	for (const day of set) {
		if (set.has(addDays(day, -1))) continue;
		let n = 1;
		while (set.has(addDays(day, n))) n++;
		best = Math.max(best, n);
	}
	return best;
}

/** Dragons that open a real-life reward, the three tiers of the old routine page. */
export const REWARD_TIERS = [6, 12, 18] as const;

export type Totals = { posts: number; letters: number; journal: number; crumbs: number; tasks: number; decisions: number; quests: number; best: number; checkpoints: number };

const BADGES: { key: keyof Totals; emoji: string; name: string; unit: string; tiers: [number, number, number] }[] = [
	{ key: 'posts', emoji: '📣', name: 'Out loud', unit: 'posts out', tiers: [1, 25, 100] },
	{ key: 'checkpoints', emoji: '🚩', name: 'Made it real', unit: 'checkpoints reached', tiers: [1, 5, 12] },
	{ key: 'letters', emoji: '✉️', name: 'Letter writer', unit: 'Letters sent', tiers: [1, 4, 12] },
	{ key: 'best', emoji: '🔥', name: 'Kept the fire', unit: 'days in a row', tiers: [3, 7, 30] },
	{ key: 'decisions', emoji: '⚖️', name: 'Made the call', unit: 'decisions made', tiers: [1, 10, 25] },
	{ key: 'tasks', emoji: '🔨', name: 'Got it done', unit: 'tasks finished', tiers: [5, 25, 100] },
	{ key: 'journal', emoji: '📓', name: 'Kept the diary', unit: 'journal days', tiers: [5, 20, 60] },
	{ key: 'crumbs', emoji: '💭', name: 'Thinks in public', unit: 'Mindcrumbs out', tiers: [1, 10, 30] },
	{ key: 'quests', emoji: '🎓', name: 'Did the homework', unit: 'quests finished', tiers: [1, 10, 20] }
];

/** Like GitHub's: one badge per habit, worn as ×1, ×2 and ×3. */
export function badgesFor(totals: Totals) {
	return BADGES.map((b) => {
		const have = totals[b.key];
		const level = b.tiers.filter((t) => have >= t).length;
		return { ...b, have, level, next: b.tiers[level] ?? null };
	});
}
