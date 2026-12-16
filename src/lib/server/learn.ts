import { isoDateInZone } from '$lib/calendar';
import { assemble, findLesson, LESSONS, slotsOf, streak } from '$lib/learn/course';
import { db } from './db';
import { timeZone } from './env';
import { nowIso, nowMs } from './time';

export type LearnProgress = {
	done: string[];
	xp: number;
	streak: number;
	todayXp: number;
	next: string | null;
	pieces: number;
};

const MAX_TEXT = 4000;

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
		next: LESSONS.find((l) => !done.includes(l.id))?.id ?? null,
		pieces: done.filter((id) => findLesson(id)).length
	};
}

export function lessonDrafts(userId: string, lessonId: string): Record<string, string> {
	const rows = db()
		.prepare('SELECT slot, text FROM lesson_draft WHERE user_id = ? AND lesson_id = ?')
		.all(userId, lessonId) as { slot: string; text: string }[];
	return Object.fromEntries(rows.map((r) => [r.slot, r.text]));
}

/** Finished pieces, in course order, with what you wrote filled in. */
export function contentBank(userId: string): { id: string; title: string; format: string; model: string; text: string }[] {
	const done = new Set(learnProgress(userId).done);
	return LESSONS.filter((l) => done.has(l.id)).map((l) => ({
		id: l.id,
		title: l.title,
		format: l.format,
		model: l.model,
		text: assemble(l, lessonDrafts(userId, l.id))
	}));
}

/** One row per lesson per day, so a replay on another day still counts toward the streak. Unknown slots are ignored. */
export function recordLesson(userId: string, lessonId: string, xp: number, written: Record<string, string>): boolean {
	const found = findLesson(lessonId);
	if (!found) return false;
	const slots = new Set(slotsOf(found.lesson));
	const now = nowIso();
	db().transaction(() => {
		db()
			.prepare(
				`INSERT INTO lesson_done (user_id, lesson_id, xp, day, done_at) VALUES (?, ?, ?, ?, ?)
				 ON CONFLICT (user_id, lesson_id, day) DO UPDATE SET xp = MAX(xp, excluded.xp), done_at = excluded.done_at`
			)
			.run(userId, lessonId, xp, isoDateInZone(nowMs(), timeZone()), now);
		const save = db().prepare(
			`INSERT INTO lesson_draft (user_id, lesson_id, slot, text, updated_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, lesson_id, slot) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`
		);
		for (const [slot, text] of Object.entries(written)) {
			if (slots.has(slot) && text.trim()) save.run(userId, lessonId, slot, text.trim().slice(0, MAX_TEXT), now);
		}
	})();
	return true;
}
