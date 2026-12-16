import { findLesson, kindOf, phaseOn, WEEKLY_POSTS, type Kind } from './course.ts';

/** What to have at hand before you start, per format. */
export const PREP: Record<Kind, string> = {
	film: 'Charge the camera, clear the desk, and block an hour with the door shut.',
	reel: 'Find window light, wipe the lens, and have the script open on the Teleprompter.',
	stories: 'Keep the phone on you and shoot the five frames as the day goes.',
	carousel: 'Open the ID package file and write the cover line before anything else.',
	thread: 'Collect the numbers and one screenshot as proof before you write.',
	letter: 'Open your journal from this week and pick the one thing worth a Letter.',
	text: 'Ten quiet minutes and your notes are enough.'
};

/** lead + title is the push headline; the Today screen shows them on two lines. */
export type CoachNote = { lead: string; title: string; body: string; url: string; cta: string };

export type CoachInput = {
	today: string;
	/** A task the brief put on today, still open. */
	focus: { title: string; prep: string | null; href: string } | null;
	/** Pieces written and waiting to be posted, oldest first. */
	ready: { id: string; title: string; where: string }[];
	next: string | null;
	week: { posts: number };
	journaledToday: boolean;
	streak: number;
};

function tail(input: CoachInput): string {
	const { section, daysLeft } = phaseOn(input.today);
	const posts = `${Math.min(input.week.posts, WEEKLY_POSTS)} of ${WEEKLY_POSTS} posts this week.`;
	return section && daysLeft <= 7 ? `${posts} ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left in this phase.` : posts;
}

/** The one thing to do now and how to get ready for it. The morning push and the Today screen both read this. */
export function morningNote(input: CoachInput): CoachNote {
	if (input.focus) {
		return {
			lead: 'Today',
			title: input.focus.title,
			body: [input.focus.prep, tail(input)].filter(Boolean).join(' '),
			url: input.focus.href,
			cta: 'Open the task'
		};
	}
	const piece = input.ready[0];
	if (piece) {
		const found = findLesson(piece.id);
		const kind = found ? kindOf(found.lesson) : 'text';
		const prep = kind === 'text' ? 'Copy it from the bank and send it.' : 'It is written. Open the bank for the steps to get it out.';
		return { lead: 'Post today', title: piece.title, body: `${piece.where}. ${prep} ${tail(input)}`, url: '/learn/bank', cta: 'Open the bank' };
	}
	const lesson = input.next ? (findLesson(input.next)?.lesson ?? null) : null;
	if (lesson) {
		return {
			lead: "Today's quest",
			title: lesson.title,
			body: `${lesson.format}, about ten minutes. ${PREP[kindOf(lesson)]} ${tail(input)}`,
			url: `/learn/${lesson.id}`,
			cta: 'Start the quest'
		};
	}
	return {
		lead: 'Today',
		title: 'Pick a format and run it again',
		body: `Every quest is open. A new piece today keeps the week moving. ${tail(input)}`,
		url: '/learn',
		cta: 'Open Learn'
	};
}

/** The evening nudge, only when the journal is still empty today. */
export function eveningNote(input: CoachInput): CoachNote | null {
	if (input.journaledToday) return null;
	const keep = input.streak > 0 ? ` It keeps your ${input.streak}-day streak.` : '';
	return {
		lead: 'Journal',
		title: 'Two lines before the day ends',
		body: `What happened today that a post could use? Write it while it is fresh.${keep}`,
		url: '/learn/journal',
		cta: 'Open the journal'
	};
}

/** Which nudge an hour of the day calls for. Outside these windows nothing goes out, so a restart at 3 pm stays quiet. */
export function slotAt(hour: number): 'morning' | 'evening' | null {
	if (hour >= 8 && hour < 11) return 'morning';
	if (hour >= 20 && hour < 22) return 'evening';
	return null;
}
