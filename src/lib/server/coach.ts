import { eveningNote, morningNote, noteAt, openQuestion, slotAt, tail, type CoachInput, type CoachNote } from '$lib/learn/coach';
import { db } from './db';
import { timeZone } from './env';
import { contentBank, journalEntries, learnProgress, reviewPosts } from './learn';
import { nextCheckpoint } from './checkpoints';
import { duePiece } from './pieces';
import { daysOff } from './rest';
import { pushToUser } from './push';
import { todayPage } from './screens';
import { shiftSchedule } from './schedule';
import { formatInZone, nowMs } from './time';

function hourNow(now = nowMs()): number {
	return Number(new Intl.DateTimeFormat('en-US', { timeZone: timeZone(), hour: 'numeric', hourCycle: 'h23' }).format(now));
}

function sundayReview(userId: string, today: string): CoachInput['review'] {
	if (new Date(`${today}T12:00:00Z`).getUTCDay() !== 0) return null;
	const { week } = reviewPosts(userId);
	const open = week.filter((p) => !p.brought).length;
	// Done for the week once every post is logged and next week went to Claude: Today goes back to the day's task.
	const planned = db().prepare("SELECT 1 FROM note WHERE user_id = ? AND sender = 'you' AND text LIKE 'Sunday review, next week:%' AND epoch > ?").get(userId, nowMs() - 86_400_000);
	return week.length && (open > 0 || !planned) ? { posts: week.length, open } : null;
}

export function coachInput(userId: string): CoachInput {
	const progress = learnProgress(userId);
	const focus = todayPage(userId).focus;
	const due = duePiece(userId);
	const checkpoint = nextCheckpoint(userId);
	return {
		today: progress.today,
		focus:
			focus && focus.when === 'today' && !focus.done
				? { title: focus.title, prep: focus.steps[0] ? `First: ${focus.steps[0].title}.` : focus.summary, href: focus.href, waited: focus.waited }
				: null,
		due: due ? { title: due.title, where: [due.brand, due.channel].filter(Boolean).join(' · ') || 'Social', href: `/roadmap/${encodeURIComponent(due.id)}` } : null,
		ready: contentBank(userId).map((p) => ({ id: p.id, title: p.title, where: p.where })),
		next: progress.next,
		week: progress.week,
		checkpoint: checkpoint?.due ? { title: checkpoint.title, due: checkpoint.due } : null,
		decided: progress.decided,
		hour: hourNow(),
		journaledToday: journalEntries(userId, 1)[0]?.day === progress.today,
		streak: progress.streak,
		off: progress.rest.today,
		review: sundayReview(userId, progress.today)
	};
}

/** What the Today screen shows right now. The push says where the week stands; Today shows it, so the words leave it out. */
export function coachNote(userId: string): CoachNote & { journaledToday: boolean; question: string | null } {
	const input = coachInput(userId);
	const note = noteAt(input);
	return { ...note, body: note.body.replace(tail(input), '').trim(), journaledToday: input.journaledToday, question: openQuestion(input) };
}

async function tick(): Promise<void> {
	const now = nowMs();
	const slot = slotAt(hourNow(now));
	if (!slot) return;
	const day = formatInZone(now).slice(0, 10);
	const users = db().prepare('SELECT DISTINCT user_id FROM push_subscription').all() as { user_id: string }[];
	for (const { user_id } of users) {
		try {
			if (daysOff(user_id).includes(day)) continue;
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
