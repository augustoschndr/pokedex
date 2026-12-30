import { addDays, startOfWeek } from '../calendar.ts';
import { BOARD_POINTS, boardOn, scoreOf, TASK_POINTS, TREE_POINTS, type Auto, type Board } from './board.ts';
import { WEEKLY_JOURNAL, WEEKLY_LETTERS, WEEKLY_POSTS, WEEKLY_QUESTS } from './course.ts';
import { weekAsk } from './rest.ts';

/** XP that grew a tree before the board. Too easy: two tasks did it. */
export const DAY_GOAL = 27;

/**
 * One step of the ladder: 9 posts and the XP that comes with them. Belt 1 asks for one step, belt 2 for two more,
 * belt 3 for three more, so every belt is longer than the last by the same amount. Each art climbs the same 28 steps.
 */
export const STEP = { posts: 9, xp: 540 } as const;

/** Karate's order. A belt asks for XP and for posts that really went out, so studying alone never earns one. */
export const BELTS = [
	{ name: 'White', color: '#f4f1ea' },
	{ name: 'Yellow', color: '#e9bd3a' },
	{ name: 'Orange', color: '#dd7a2e' },
	{ name: 'Green', color: '#3f8a5a' },
	{ name: 'Blue', color: '#2443c9' },
	{ name: 'Purple', color: '#6b45a8' },
	{ name: 'Brown', color: '#7a4a2b' },
	{ name: 'Black', color: '#1b1917' }
] as const;
export const BLACK = BELTS.length - 1;
/** Avatars drawn so far, one a belt from the first white one. Each new look raises it. */
export const LOOKS = 1;
/** His painted face, for the You circle: static/avatar/face-<look>.webp, the newest look won. Raise `v` when a file changes, or phones keep the old one. */
export const faceOf = (rank: number) => `/avatar/face-${Math.min(rank + 1, LOOKS)}.webp?v=2`;

/**
 * Nobody earns the same black belt twice, so each big goal is another martial art, climbed from white to black.
 * `goal` is in followers over all accounts, a multiple of 9, about twice the one before. Only the black belt asks
 * for it: you can't control followers, only the work. The black belt wins the art's badge.
 */
export const ARTS = [
	{ name: 'Oil wrestling', from: 'Turkey', goal: 9_000, lesson: 'Nothing is easy to hold. Grip it again.' },
	{ name: 'Tahtib', from: 'Egypt', goal: 18_000, lesson: 'It is done to music, with people watching.' },
	{ name: 'Backhold', from: 'Scotland', goal: 45_000, lesson: 'Let go first and you lose. Keep the rhythm.' },
	{ name: 'Vovinam', from: 'Vietnam', goal: 99_000, lesson: 'Known for flying scissor takedowns. Take the leap.' },
	{ name: 'Muay Thai', from: 'Thailand', goal: 198_000, lesson: 'Eight ways to strike. Use every channel.' },
	{ name: 'Silat', from: 'Malaysia', goal: 450_000, lesson: 'Work up close. Talk to people one by one.' },
	{ name: 'Capoeira', from: 'Brazil', goal: 999_000, lesson: 'Fight, dance and music at once. Your own style.' }
] as const;

/** The card for a belt: art and belt, both counted from 1. Its pictures are static/cards/<id>-*.webp. */
export const cardId = (b: { art: number; step: number }) => `${b.art + 1}${b.step + 1}`;

export type Belt = { rank: number; name: string; /** Place in ARTS. */ art: number; /** Place in BELTS. */ step: number; black: boolean; xp: number; posts: number; followers: number; color: string };

/** Rank 0 is white in the first art, 7 its black belt, 8 yellow in the second art, and so on. */
export function beltOf(rank: number): Belt {
	const climb = Math.max(0, Math.ceil(rank / BLACK) - 1);
	const step = rank - climb * BLACK;
	const steps = (climb * BLACK * (BLACK + 1) + step * (step + 1)) / 2;
	// shortcut: after the last art the ladder repeats it, add an art before anyone gets near 999,000 followers.
	const art = Math.min(climb, ARTS.length - 1);
	return {
		rank,
		name: `${BELTS[step].name} belt`,
		art,
		step,
		black: step === BLACK,
		xp: steps * STEP.xp,
		posts: steps * STEP.posts,
		followers: step === BLACK ? ARTS[art].goal : 0,
		color: BELTS[step].color
	};
}

export type BeltView = { now: Belt; next: Belt; xpLeft: number; postsLeft: number; followersLeft: number; xpPart: number; postsPart: number; /** The best follower count. */ have: number };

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
		postsPart: part(posts, now.posts, next.posts),
		have: followers
	};
}

/** One count per day, so typing again the same day fixes a slip. The best day counts: a belt is never taken back. */
export function bestCount(days: Record<string, number>): number {
	return Math.max(0, ...Object.values(days));
}

/** "210 XP and 2 posts to Yellow belt" */
export function beltAsk(b: BeltView): string {
	const asks = [b.xpLeft ? `${b.xpLeft.toLocaleString('en')} XP` : '', b.postsLeft ? `${b.postsLeft} ${b.postsLeft === 1 ? 'post' : 'posts'}` : '', b.followersLeft ? `${b.followersLeft.toLocaleString('en')} ${b.followersLeft === 1 ? 'follower' : 'followers'}` : ''].filter(Boolean);
	const list = asks.length > 2 ? `${asks[0]}, ${asks[1]} and ${asks[2]}` : asks.join(' and ');
	return `${list} to ${b.next.name}${b.next.art !== b.now.art ? ` in ${ARTS[b.next.art].name}` : ''}`;
}

export type DayResult = { /** Points on the board, or null before there was one. */ points: number | null; tree: boolean; /** How far the tree has grown, 0 to 1. */ part: number };

/**
 * A day's tree. With a board it takes 25 of its 27 points. The days before the first board keep the old rule (27 XP),
 * and so does a tree already grown when it arrived, so a tree is never taken back.
 */
export function dayResult(boards: Board[], day: string, xp: number, ticks: ReadonlySet<string>, seen: ReadonlySet<Auto>, tasks = 0): DayResult {
	const board = boardOn(boards, day);
	if (!board) return { points: null, tree: xp >= DAY_GOAL, part: Math.min(1, xp / DAY_GOAL) };
	const points = scoreOf(board.items, ticks, seen) + (board.tasks ? tasks * TASK_POINTS : 0);
	return { points, tree: points >= TREE_POINTS || (board.had_tree === true && board.since === day), part: points / BOARD_POINTS };
}

/** The first whole week with a board. The week it arrives in keeps the old ask: its first days are already gone. */
export const fullFrom = (boards: Board[]): string | null => (boards.length ? startOfWeek(addDays(boards[0].since, 6)) : null);

export type WeekLog = { posts: string[]; letters: string[]; journal: string[]; quests: string[]; trees: string[]; /** Every day marked as off, also one a tree grew on. */ off?: string[] };

/**
 * Weeks, Monday to Sunday, with everything done: the trees, the posts, the Letter, the journal days and the quests.
 * `from` is the first Monday with a board (`fullFrom`). Weeks before it never asked for trees or quests.
 */
export function dragonsOf(log: WeekLog, from: string | null): number {
	const count = (days: string[], week: string) => days.filter((d) => startOfWeek(d) === week).length;
	return [...new Set(log.letters.map(startOfWeek))].filter(
		(week) =>
			count(log.posts, week) >= WEEKLY_POSTS &&
			count(log.letters, week) >= WEEKLY_LETTERS &&
			(!from || week < from ? count(log.journal, week) >= WEEKLY_JOURNAL : weekAsk(log, week).met && count(log.quests, week) >= WEEKLY_QUESTS)
	).length;
}

export function longestStreak(days: string[], off: readonly string[] = []): number {
	const set = new Set(days);
	let best = 0;
	let n = 0;
	let last = '';
	for (const day of [...new Set([...days, ...off])].sort()) {
		if (last !== addDays(day, -1)) n = 0;
		if (set.has(day)) best = Math.max(best, ++n);
		last = day;
	}
	return best;
}

/** Dragons that open a real-life reward. */
export const REWARD_TIERS = [9, 18, 27] as const;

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
