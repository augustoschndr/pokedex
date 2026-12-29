import { addDays, isoDateInZone } from '$lib/calendar';
import { boardOn, boardProblem, canTick, type Board, type BoardItem } from '$lib/learn/board';
import { DAY_GOAL } from '$lib/learn/belt';
import { db, getMeta, setMeta } from './db';
import { timeZone } from './env';
import { learnProgress } from './learn';
import { nowMs } from './time';

const today = () => isoDateInZone(nowMs(), timeZone());

export function boardsOf(userId: string): Board[] {
	return JSON.parse(getMeta(userId, 'boards') || '[]') as Board[];
}

/** The first list starts today, and can be fixed until its first tick. A later one starts tomorrow, so a day never changes its rules halfway. */
export function nextStart(userId: string): string {
	const boards = boardsOf(userId);
	const played = boards.length > 1 || (boards.length === 1 && (boards[0].since < today() || hasTicks(userId)));
	return played ? addDays(today(), 1) : today();
}

export function saveBoard(userId: string, items: BoardItem[], byYou: boolean, briefId = ''): string | null {
	const problem = boardProblem(items);
	if (problem) return problem;
	const boards = boardsOf(userId);
	const since = nextStart(userId);
	const board: Board = { since, items, by_you: byYou, tasks: true };
	// A tree today's XP already grew stays, but XP earned after the first list no longer grows one.
	if (boards.length ? boards[0].since === since && boards[0].had_tree : learnProgress(userId).todayXp >= DAY_GOAL) board.had_tree = true;
	setMeta(userId, 'boards', JSON.stringify([...boards.filter((b) => b.since < since), board]), briefId);
	return null;
}

function hasTicks(userId: string): boolean {
	return db().prepare('SELECT 1 FROM board_tick WHERE user_id = ? LIMIT 1').get(userId) !== undefined;
}

/** True when the newest list is one you wrote, so a brief leaves it alone. */
export const boardIsYours = (userId: string) => boardsOf(userId).at(-1)?.by_you ?? false;

export function ticksOf(userId: string): Map<string, Set<string>> {
	const byDay = new Map<string, Set<string>>();
	for (const t of db().prepare('SELECT day, item_id FROM board_tick WHERE user_id = ?').all(userId) as { day: string; item_id: string }[]) {
		byDay.set(t.day, (byDay.get(t.day) ?? new Set()).add(t.item_id));
	}
	return byDay;
}

/** Only today can be ticked: a page left open overnight must not write on the wrong day. */
export function tickBoard(userId: string, day: string, itemId: string, done: boolean): boolean {
	const item = boardOn(boardsOf(userId), today())?.items.find((i) => i.id === itemId);
	if (day !== today() || !item || !canTick(item)) return false;
	db()
		.prepare(done ? 'INSERT OR IGNORE INTO board_tick (user_id, day, item_id) VALUES (?, ?, ?)' : 'DELETE FROM board_tick WHERE user_id = ? AND day = ? AND item_id = ?')
		.run(userId, day, itemId);
	return true;
}

