import { isoDateInZone } from '$lib/calendar';
import { findLesson, LESSONS, streak } from '$lib/learn/course';
import { db } from './db';
import { timeZone } from './env';
import { nowIso, nowMs } from './time';

export type LearnProgress = {
	done: string[];
	xp: number;
	streak: number;
	todayXp: number;
	next: string | null;
};

export function learnProgress(userId: string): LearnProgress {
	const rows = db()
		.prepare('SELECT lesson_id, xp, day FROM lesson_done WHERE user_id = ?')
		.all(userId) as { lesson_id: string; xp: number; day: string }[];
	const today = isoDateInZone(nowMs(), timeZone());
	const done = [...new Set(rows.map((r) => r.lesson_id))];
	return {
		done,
		xp: rows.reduce((sum, r) => sum + r.xp, 0),
		streak: streak(
			rows.map((r) => r.day),
			today
		),
		todayXp: rows.filter((r) => r.day === today).reduce((sum, r) => sum + r.xp, 0),
		next: LESSONS.find((l) => !done.includes(l.id))?.id ?? null
	};
}

/** One row per lesson per day, so a replay on another day still counts toward the streak. */
export function recordLesson(userId: string, lessonId: string, xp: number): boolean {
	if (!findLesson(lessonId)) return false;
	db()
		.prepare(
			`INSERT INTO lesson_done (user_id, lesson_id, xp, day, done_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, lesson_id, day) DO UPDATE SET xp = MAX(xp, excluded.xp), done_at = excluded.done_at`
		)
		.run(userId, lessonId, xp, isoDateInZone(nowMs(), timeZone()), nowIso());
	return true;
}
