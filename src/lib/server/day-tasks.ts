import { isoDateInZone } from '$lib/calendar';
import { DAY_TASKS } from '$lib/learn/board';
import { effectiveDate } from '$lib/schedule';
import { db, getMeta, setMeta } from './db';
import { timeZone } from './env';
import { duePiece, listPieces } from './pieces';
import { nowMs } from './time';

/** `todo:<id>` or `piece:<id>`, the same names the day's finished work goes by. */
export type DayTask = { key: string; title: string; brand: string | null; date: string | null; done: boolean; href: string };
/** `by_you`: you chose them, so nothing fills or swaps them. */
type Picks = { keys: string[]; by_you: boolean };

const META = 'day_tasks';
const today = () => isoDateInZone(nowMs(), timeZone());

export function picksOf(userId: string): Record<string, Picks> {
	return JSON.parse(getMeta(userId, META) || '{}') as Record<string, Picks>;
}

function save(userId: string, day: string, picks: Picks): void {
	setMeta(userId, META, JSON.stringify({ ...picksOf(userId), [day]: picks }), '');
}

/** Everything that can be one of the day's three: open work, and what was finished today. The order is the order they are picked in. */
export function dayChoices(userId: string, settled: ReadonlySet<string>): DayTask[] {
	const day = today();
	const due = duePiece(userId)?.id;
	const pieces = listPieces(userId)
		.filter((p) => p.id === due || p.posted_day === day)
		.map((p) => ({ key: `piece:${p.id}`, title: p.title, brand: p.brand, date: p.post_on, done: p.posted_day === day, href: `/roadmap/${encodeURIComponent(p.id)}` }));
	const rows = db().prepare('SELECT id, text, brand, done, base_date, scheduled_on FROM todo WHERE user_id = ? AND (archived = 0 OR done = 1) ORDER BY sort_order, id').all(userId) as { id: string; text: string; brand: string | null; done: number; base_date: string | null; scheduled_on: string | null }[];
	const todos = rows
		.map((r) => ({ key: `todo:${r.id}`, title: r.text, brand: r.brand, date: effectiveDate(r.base_date, r.scheduled_on, r.id) || null, done: r.done === 1, href: `/you/${encodeURIComponent(r.id)}` }))
		// Finished on another day: it already counted there.
		.filter((t) => !t.done || settled.has(t.key))
		.sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'));
	return [...pieces, ...todos];
}

/**
 * The three tasks today's tree asks for. Picked by the app in the order of their days, then the ones without a day.
 * Work planned for a later day is left there. They stay put all day, unless one is put away.
 */
export function tasksOfToday(userId: string, settled: ReadonlySet<string>): DayTask[] {
	const day = today();
	const choices = dayChoices(userId, settled);
	const saved = picksOf(userId)[day];
	const keys = (saved?.keys ?? choices.filter((c) => c.done).map((c) => c.key)).filter((key) => choices.some((c) => c.key === key)).slice(0, DAY_TASKS);
	if (!saved?.by_you) {
		for (const c of choices) if (keys.length < DAY_TASKS && !c.done && !keys.includes(c.key) && (!c.date || c.date <= day)) keys.push(c.key);
	}
	if (!saved || saved.keys.join() !== keys.join()) save(userId, day, { keys, by_you: saved?.by_you ?? false });
	return keys.map((key) => choices.find((c) => c.key === key)!);
}

/** Your own three. One already finished today stays in. */
export function chooseTasks(userId: string, day: string, keys: string[], settled: ReadonlySet<string>): boolean {
	if (day !== today() || keys.length > DAY_TASKS || new Set(keys).size !== keys.length) return false;
	const choices = dayChoices(userId, settled);
	const kept = tasksOfToday(userId, settled).filter((t) => t.done);
	if (keys.some((key) => !choices.some((c) => c.key === key)) || kept.some((t) => !keys.includes(t.key))) return false;
	save(userId, day, { keys, by_you: true });
	return true;
}

/** After a brief: what the app picked and is still open is picked again, so a task Claude put on today gets in. */
export function repick(userId: string): void {
	const saved = picksOf(userId)[today()];
	if (!saved || saved.by_you) return;
	const isDone = (key: string) =>
		key.startsWith('piece:')
			? db().prepare('SELECT 1 FROM piece WHERE user_id = ? AND id = ? AND posted_day IS NOT NULL').get(userId, key.slice(6))
			: db().prepare('SELECT 1 FROM todo WHERE user_id = ? AND id = ? AND done = 1').get(userId, key.slice(5));
	save(userId, today(), { keys: saved.keys.filter(isDone), by_you: false });
}
