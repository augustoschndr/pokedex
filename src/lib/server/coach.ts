import { eveningNote, morningNote, slotAt, type CoachInput, type CoachNote } from '$lib/learn/coach';
import { db } from './db';
import { timeZone } from './env';
import { contentBank, journalEntries, learnProgress } from './learn';
import { pushToUser } from './push';
import { todayPage } from './screens';
import { shiftSchedule } from './schedule';
import { formatInZone, nowMs } from './time';

export function coachInput(userId: string): CoachInput {
	const progress = learnProgress(userId);
	const focus = todayPage(userId).focus;
	return {
		today: progress.today,
		focus:
			focus && focus.when === 'today' && !focus.done
				? { title: focus.title, prep: focus.steps[0] ? `First: ${focus.steps[0].title}.` : focus.summary, href: focus.href }
				: null,
		ready: contentBank(userId).map((p) => ({ id: p.id, title: p.title, where: p.where })),
		next: progress.next,
		week: progress.week,
		journaledToday: journalEntries(userId, 1)[0]?.day === progress.today,
		streak: progress.streak
	};
}

export function coachNote(userId: string): CoachNote {
	return morningNote(coachInput(userId));
}

async function tick(): Promise<void> {
	const now = nowMs();
	const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: timeZone(), hour: 'numeric', hourCycle: 'h23' }).format(now));
	const slot = slotAt(hour);
	if (!slot) return;
	const day = formatInZone(now).slice(0, 10);
	const users = db().prepare('SELECT DISTINCT user_id FROM push_subscription').all() as { user_id: string }[];
	for (const { user_id } of users) {
		try {
			// Claim the slot first, so two ticks can never send the same nudge.
			const claimed = db().prepare('INSERT OR IGNORE INTO coach_sent (user_id, day, slot) VALUES (?, ?, ?)').run(user_id, day, slot);
			if (claimed.changes === 0) continue;
			// Unfinished tasks slide to today on the first visit; the push comes before that visit.
			shiftSchedule(user_id, now);
			const input = coachInput(user_id);
			const note = slot === 'morning' ? morningNote(input) : eveningNote(input);
			if (!note) continue;
			const report = await pushToUser(user_id, { title: `${note.lead}: ${note.title}`, body: note.body, url: note.url });
			// Nothing went out: free the slot so the next tick in this window tries again.
			if (report.sent === 0) db().prepare('DELETE FROM coach_sent WHERE user_id = ? AND day = ? AND slot = ?').run(user_id, day, slot);
		} catch (error) {
			console.error('coach', error instanceof Error ? error.message : error);
		}
	}
}

let started = false;

/** One timer in the server process. shortcut: one process only, move to a job queue if the app ever runs on two. */
export function startCoach(): void {
	if (started) return;
	started = true;
	setInterval(() => void tick().catch((error) => console.error('coach', error instanceof Error ? error.message : error)), 60_000).unref();
}
