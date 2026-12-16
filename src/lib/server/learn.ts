import { isoDateInZone, startOfWeek } from '$lib/calendar';
import { assemble, findLesson, LESSONS, POST_XP, slotsOf, streak } from '$lib/learn/course';
import { db } from './db';
import { timeZone } from './env';
import { nowIso, nowMs } from './time';

export type LearnProgress = {
	done: string[];
	posted: string[];
	xp: number;
	streak: number;
	todayXp: number;
	postedThisWeek: number;
	next: string | null;
};

const MAX_TEXT = 4000;

function today(): string {
	return isoDateInZone(nowMs(), timeZone());
}

export function learnProgress(userId: string): LearnProgress {
	const done = db()
		.prepare('SELECT lesson_id, xp, day FROM lesson_done WHERE user_id = ?')
		.all(userId) as { lesson_id: string; xp: number; day: string }[];
	const posts = db()
		.prepare('SELECT lesson_id, xp, day FROM lesson_posted WHERE user_id = ?')
		.all(userId) as { lesson_id: string; xp: number; day: string }[];
	const now = today();
	const rows = [...done, ...posts];
	// Only quests that still exist, so a renamed quest never leaves a count that can't reach zero.
	const ids = [...new Set(done.map((r) => r.lesson_id))].filter((id) => findLesson(id));
	return {
		done: ids,
		posted: posts.map((r) => r.lesson_id).filter((id) => ids.includes(id)),
		xp: rows.reduce((sum, r) => sum + r.xp, 0),
		streak: streak(
			rows.map((r) => r.day),
			now
		),
		todayXp: rows.filter((r) => r.day === now).reduce((sum, r) => sum + r.xp, 0),
		postedThisWeek: posts.filter((r) => r.day >= startOfWeek(now)).length,
		next: LESSONS.find((l) => !ids.includes(l.id))?.id ?? null
	};
}

export function lessonDrafts(userId: string, lessonId: string): Record<string, string> {
	const rows = db()
		.prepare('SELECT slot, text FROM lesson_draft WHERE user_id = ? AND lesson_id = ?')
		.all(userId, lessonId) as { slot: string; text: string }[];
	return Object.fromEntries(rows.map((r) => [r.slot, r.text]));
}

/** Finished pieces, in course order, with what you wrote filled in. */
export function contentBank(userId: string) {
	const progress = learnProgress(userId);
	const done = new Set(progress.done);
	const posted = new Set(progress.posted);
	return LESSONS.filter((l) => done.has(l.id)).map((l) => ({
		id: l.id,
		title: l.title,
		format: l.format,
		model: l.model,
		posted: posted.has(l.id),
		text: assemble(l, lessonDrafts(userId, l.id))
	}));
}

/** Saves one written part as soon as you tap Save, so closing a quest midway keeps it. */
export function saveDraft(userId: string, lessonId: string, slot: string, text: string): boolean {
	const found = findLesson(lessonId);
	if (!found || !slotsOf(found.lesson).includes(slot) || !text.trim()) return false;
	db()
		.prepare(
			`INSERT INTO lesson_draft (user_id, lesson_id, slot, text, updated_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, lesson_id, slot) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`
		)
		.run(userId, lessonId, slot, text.trim().slice(0, MAX_TEXT), nowIso());
	return true;
}

/** One row per quest per day, so a replay on another day still counts toward the streak. */
export function recordLesson(userId: string, lessonId: string, xp: number, written: Record<string, string>): boolean {
	if (!findLesson(lessonId)) return false;
	db().transaction(() => {
		db()
			.prepare(
				`INSERT INTO lesson_done (user_id, lesson_id, xp, day, done_at) VALUES (?, ?, ?, ?, ?)
				 ON CONFLICT (user_id, lesson_id, day) DO UPDATE SET xp = MAX(xp, excluded.xp), done_at = excluded.done_at`
			)
			.run(userId, lessonId, xp, today(), nowIso());
		for (const [slot, text] of Object.entries(written)) saveDraft(userId, lessonId, slot, text);
	})();
	return true;
}

/** The real-world win: you published it. Pays once per piece, and only for a finished quest. */
export function markPosted(userId: string, lessonId: string): boolean {
	const finished = db()
		.prepare('SELECT 1 FROM lesson_done WHERE user_id = ? AND lesson_id = ? LIMIT 1')
		.get(userId, lessonId);
	if (!finished) return false;
	db()
		.prepare(
			`INSERT INTO lesson_posted (user_id, lesson_id, xp, day, posted_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, lesson_id) DO NOTHING`
		)
		.run(userId, lessonId, POST_XP, today(), nowIso());
	return true;
}
