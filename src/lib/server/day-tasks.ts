import { isoDateInZone, planDate } from '$lib/calendar';
import { DAY_TASKS } from '$lib/learn/board';
import { db, getMeta, setMeta } from './db';
import { timeZone } from './env';
import { duePiece, listPieces } from './pieces';
import { nowMs } from './time';

/** `key` is `todo:<id>` or `piece:<id>`, the same names the day's finished work goes by. */
export type DayTask = { key: string; title: string; brand: string | null; date: string | null; done: boolean; href: string };
/** Which open tasks Today suggests. Points never read this: any three finished things count. `by_you`: a brief leaves them alone. */
type Picks = { day: string; keys: string[]; by_you: boolean };

const today = () => isoDateInZone(nowMs(), timeZone());
const picksOf = (userId: string) => JSON.parse(getMeta(userId, 'day_tasks') || 'null') as Picks | null;
const save = (userId: string, picks: Picks) => setMeta(userId, 'day_tasks', JSON.stringify(picks), '');

/** Everything that can be one of the day's three: open work, and what was finished today. The order is the order they are picked in. */
export function dayChoices(userId: string, settled: ReadonlySet<string>): DayTask[] {
	const day = today();
	const due = duePiece(userId)?.id;
	const pieces = listPieces(userId)
		.filter((p) => p.id === due || p.posted_day === day)
		.map((p) => ({ key: `piece:${p.id}`, title: p.title, brand: p.brand, date: p.post_on, done: p.posted_day === day, href: `/roadmap/${encodeURIComponent(p.id)}` }));
	const rows = db().prepare('SELECT id, text, brand, done, base_date, earned_epoch FROM todo WHERE user_id = ? AND (archived = 0 OR done = 1) ORDER BY sort_order, id').all(userId) as { id: string; text: string; brand: string | null; done: number; base_date: string | null; earned_epoch: number | null }[];
	const todos = rows
		// Finished on another day, or opened again after one: it already counted there.
		.filter((r) => (r.done ? settled.has(`todo:${r.id}`) : r.earned_epoch === null || isoDateInZone(r.earned_epoch, timeZone()) === day))
		// The day it was planned for. Late work slides one a day, which would leave most of today empty.
		.map((r) => ({ key: `todo:${r.id}`, title: r.text, brand: r.brand, date: planDate(r.base_date, r.id), done: r.done === 1, href: `/you/${encodeURIComponent(r.id)}` }))
		.sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));
	return [...pieces, ...todos];
}

/**
 * The day's three. Finished work first takes a place, whatever it was. The rest is suggested: what you chose, or else
 * the post and the tasks of today or late, then the ones without a day. Work planned for a later day is left there.
 */
export function tasksOfToday(userId: string, settled: ReadonlySet<string>): DayTask[] {
	const day = today();
	const choices = dayChoices(userId, settled);
	const saved = picksOf(userId);
	const mine = saved?.day === day ? saved : null;
	const find = (key: string) => choices.find((c) => c.key === key);
	const done = choices.filter((c) => c.done).map((c) => c.key);
	let room = Math.max(0, DAY_TASKS - settled.size);
	// In the order they had, so a finished line stays where it was.
	const keys = (mine?.keys ?? []).filter((key) => find(key) && (find(key)!.done || room-- > 0));
	keys.push(...done.filter((key) => !keys.includes(key)));
	if (!mine?.by_you) {
		for (const c of choices) if (room > 0 && !c.done && !keys.includes(c.key) && (!c.date || c.date <= day)) (keys.push(c.key), room--);
	}
	const three = keys.slice(0, DAY_TASKS);
	// What was suggested and lost its place stays noted, so it comes back when a tick is undone.
	const note = [...three, ...(mine?.keys ?? []).filter((key) => find(key) && !three.includes(key))];
	if (!mine || mine.keys.join() !== note.join()) save(userId, { day, keys: note, by_you: mine?.by_you ?? false });
	return three.map((key) => find(key)!);
}

/** Your own three for today. */
export function chooseTasks(userId: string, day: string, keys: string[], settled: ReadonlySet<string>): boolean {
	if (day !== today()) return false;
	const open = dayChoices(userId, settled).filter((c) => !c.done && keys.includes(c.key)).map((c) => c.key);
	save(userId, { day, keys: open.slice(0, DAY_TASKS), by_you: true });
	return true;
}

/** After a brief: what the app suggested is picked again, so a task Claude put on today gets in. */
export function repick(userId: string): void {
	const saved = picksOf(userId);
	if (saved?.day === today() && !saved.by_you) save(userId, { ...saved, keys: [] });
}
