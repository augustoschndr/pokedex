import { CHECKPOINT_XP } from '$lib/learn/course';
import { isoDateInZone } from '$lib/calendar';
import { db } from './db';
import { timeZone } from './env';
import { nowIso, nowMs } from './time';

export type CheckpointView = {
	id: string;
	phase_id: string;
	title: string;
	/** Yours if you set one, else the plan's. */
	due: string | null;
	due_by_you: boolean;
	reached_on: string | null;
};

/** Every milestone of the plan, dated ones first. What you did to one lives in `checkpoint`, so a new plan cannot undo it. */
export function listCheckpoints(userId: string): CheckpointView[] {
	const rows = db()
		.prepare(
			`SELECT m.id, m.phase_id, m.title, m.due AS plan_due, c.due AS my_due, c.reached_on
       FROM plan_milestone m JOIN plan_phase p ON p.user_id = m.user_id AND p.id = m.phase_id
       LEFT JOIN checkpoint c ON c.user_id = m.user_id AND c.id = m.id
       WHERE m.user_id = ? ORDER BY p.sort_order, p.id, m.sort_order`
		)
		.all(userId) as { id: string; phase_id: string; title: string; plan_due: string | null; my_due: string | null; reached_on: string | null }[];
	return rows
		.map(({ plan_due, my_due, ...row }) => ({ ...row, due: (my_due ?? plan_due) || null, due_by_you: my_due !== null }))
		.sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'));
}

const titleOf = (userId: string, id: string) =>
	(db().prepare('SELECT title FROM plan_milestone WHERE user_id = ? AND id = ?').get(userId, id) as { title: string } | undefined)?.title;

/** '' is a deadline you took off, which is not the same as one you never touched. */
export function setDue(userId: string, id: string, due: string): boolean {
	const title = titleOf(userId, id);
	if (!title) return false;
	db()
		.prepare(
			`INSERT INTO checkpoint (user_id, id, title, due, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, id) DO UPDATE SET due = excluded.due, updated_at = excluded.updated_at`
		)
		.run(userId, id, title, due, nowIso());
	return true;
}

/** Pays once, on the first day it was marked. Taking it back takes the XP back; marking it again within a week keeps the first day, so a slip cannot move it. */
export function setReached(userId: string, id: string, reached: boolean): boolean {
	const title = titleOf(userId, id);
	if (!title) return false;
	const day = reached ? isoDateInZone(nowMs(), timeZone()) : null;
	return (
		db()
			.prepare(
				`INSERT INTO checkpoint (user_id, id, title, reached_on, paid_on, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, id) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at,
           paid_on = CASE WHEN julianday(excluded.paid_on) - julianday(checkpoint.paid_on) <= 7 THEN checkpoint.paid_on ELSE COALESCE(excluded.paid_on, checkpoint.paid_on) END,
           reached_on = CASE WHEN julianday(excluded.paid_on) - julianday(checkpoint.paid_on) <= 7 THEN checkpoint.paid_on ELSE excluded.reached_on END
         WHERE (checkpoint.reached_on IS NULL) != (excluded.reached_on IS NULL)`
			)
			.run(userId, id, title, day, day, nowIso()).changes > 0
	);
}

/** Reached ones keep their XP even after the plan moves on without them. */
export function checkpointXp(userId: string): { xp: number; day: string }[] {
	const rows = db().prepare('SELECT reached_on FROM checkpoint WHERE user_id = ? AND reached_on IS NOT NULL').all(userId) as { reached_on: string }[];
	return rows.map((row) => ({ xp: CHECKPOINT_XP, day: row.reached_on }));
}

/** The next real deadline: the earliest dated one not reached, late ones included. */
export function nextCheckpoint(userId: string): CheckpointView | null {
	return listCheckpoints(userId).find((c) => c.due && !c.reached_on) ?? null;
}
