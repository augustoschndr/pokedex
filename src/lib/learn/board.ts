/** The day's board: what a good day is made of, worth 27 points in all. Trees come from here, XP only climbs belts. */
export const BOARD_POINTS = 27;
/** 90% of the board. Two points may slip, so the day survives one small miss and never a big one. */
export const TREE_POINTS = Math.ceil(BOARD_POINTS * 0.9);
/** No single thing can carry the day, so a board always holds at least nine. */
export const MAX_ITEM_POINTS = 3;
export const MAX_ITEMS = BOARD_POINTS;

/** What the app sees by itself. `learn` and `journal` leave a trace here, so they can't be ticked by hand. */
export const AUTOS = {
	task: { label: 'When a task or a decision is done', href: '/you', byHand: true },
	post: { label: 'When a post goes out', href: '/roadmap', byHand: true },
	learn: { label: 'When a Learn quest is finished', href: '/learn', byHand: false },
	journal: { label: 'When the journal is written', href: '/learn/journal', byHand: false }
} as const;
export type Auto = keyof typeof AUTOS;

export type BoardItem = { id: string; text: string; /** "05:30", or null for all day. */ at: string | null; points: number; auto: Auto | null };
/** A version of the list and its first day. Older days keep the list they were played with. */
export type Board = { since: string; items: BoardItem[]; by_you: boolean; /** First list only: the day it came had already grown its tree with XP. */ had_tree?: boolean };

export const canTick = (item: BoardItem) => !item.auto || AUTOS[item.auto].byHand;

export function boardOn(boards: Board[], day: string): Board | null {
	return boards.reduce<Board | null>((best, b) => (b.since <= day && (!best || b.since > best.since) ? b : best), null);
}

export const isDone = (item: BoardItem, ticks: ReadonlySet<string>, seen: ReadonlySet<Auto>) =>
	(item.auto !== null && seen.has(item.auto)) || (canTick(item) && ticks.has(item.id));

export function scoreOf(items: BoardItem[], ticks: ReadonlySet<string>, seen: ReadonlySet<Auto>): number {
	return items.reduce((sum, item) => sum + (isDone(item, ticks, seen) ? item.points : 0), 0);
}

/** Why a list can't be saved, or null. */
export function boardProblem(items: BoardItem[]): string | null {
	if (items.some((i) => !i.text.trim())) return 'Every line needs a name.';
	if (items.some((i) => !Number.isInteger(i.points) || i.points < 1 || i.points > MAX_ITEM_POINTS)) return `Each line is worth 1 to ${MAX_ITEM_POINTS} points.`;
	if (new Set(items.map((i) => i.id)).size !== items.length) return 'Two lines share an id.';
	// One finished task must not tick three lines.
	const autos = items.flatMap((i) => i.auto ?? []);
	const twice = autos.find((auto, i) => autos.indexOf(auto) !== i);
	if (twice) return `Only one line can count “${AUTOS[twice].label}”.`;
	const total = items.reduce((sum, i) => sum + i.points, 0);
	return total === BOARD_POINTS ? null : `The list adds up to ${total}. A day is ${BOARD_POINTS} points.`;
}

export const PERIODS = ['All day', 'Morning', 'Afternoon', 'Evening'] as const;
export type Period = (typeof PERIODS)[number];
export const periodOf = (at: string | null): Period => (!at ? 'All day' : at < '12:00' ? 'Morning' : at < '17:00' ? 'Afternoon' : 'Evening');
