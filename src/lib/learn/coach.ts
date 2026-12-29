import { daysTo, diffDays, weekLeft } from '../calendar.ts';
import { findLesson, kindOf, LETTER_ID, phaseOn, START_DAY, WEEKLY_POSTS, type Kind } from './course.ts';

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
	focus: { title: string; prep: string | null; href: string; /** Days it has slid past its first date. */ waited: number } | null;
	/** The piece whose day has come. It is written and takes two minutes, so it goes before the task. */
	due: { title: string; where: string; href: string } | null;
	/** Pieces written and waiting to be posted, oldest first. */
	ready: { id: string; title: string; where: string }[];
	next: string | null;
	week: { posts: number; letters: number };
	/** The next real deadline of the plan. */
	checkpoint?: { title: string; due: string } | null;
	/** Journal lines that settle a phase decision. */
	decided: string[];
	/** Hour of the day, 0 to 23, in the app's time zone. */
	hour: number;
	journaledToday: boolean;
	streak: number;
	/** A day off: nothing is asked and no push goes out. */
	off?: boolean;
	/** Set on Sundays when the week had posts: how many, and how many still need their numbers. */
	review?: { posts: number; open: number } | null;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The phase's first decision you have not written down yet, in its last week. */
export function openQuestion(input: CoachInput): string | null {
	const { section, daysLeft } = phaseOn(input.today);
	if (!section || daysLeft > 7) return null;
	return (section.decisions ?? []).find((q) => !input.decided.some((line) => line.includes(q))) ?? null;
}

/** Where the week and the phase stand, said only as loudly as the situation needs. */
export function tail(input: CoachInput): string {
	const toGo = WEEKLY_POSTS - input.week.posts;
	const left = weekLeft(input.today);
	const near = input.checkpoint && diffDays(input.today, input.checkpoint.due) <= 7 ? ` ${input.checkpoint.title}: ${daysTo(input.today, input.checkpoint.due).toLowerCase()}.` : '';
	const posts =
		(toGo <= 0
			? `${WEEKLY_POSTS} of ${WEEKLY_POSTS} posts done this week.`
			: toGo >= left
				? `${plural(toGo, 'post')} to go and ${plural(left, 'day')} left this week.`
				: `${input.week.posts} of ${WEEKLY_POSTS} posts this week.`) + near;
	const { section, daysLeft } = phaseOn(input.today);
	if (!section || daysLeft > 7) return posts;
	const open = openQuestion(input);
	return `${posts} ${daysLeft === 0 ? 'Last day of this phase.' : `${plural(daysLeft, 'day')} left in this phase.`}${open ? ` Still to decide: ${open}.` : ''}`;
}

/** The one thing to do now and how to get ready for it. The morning push and the Today screen both read this. */
export function morningNote(input: CoachInput): CoachNote {
	if (input.due) {
		const after = input.focus ? `Then: ${input.focus.title}.` : null;
		return {
			lead: 'Post today',
			title: input.due.title,
			body: [`${input.due.where}. It is written and ready to go out.`, after, tail(input)].filter(Boolean).join(' '),
			url: input.due.href,
			cta: 'Open the post'
		};
	}
	if (input.review) {
		const { posts, open } = input.review;
		return {
			lead: 'Sunday review',
			title: open ? `Log what ${plural(open, 'post')} brought` : 'Pick next week from what worked',
			body: `${plural(posts, 'post')} went out this week. Count the replies, chats and clients, then tell Claude what to post next. ${tail(input)}`,
			url: '/learn/review',
			cta: 'Open the review'
		};
	}
	if (input.focus) {
		return {
			lead: 'Today',
			title: input.focus.title,
			body: [input.focus.waited >= 3 ? `It has waited ${input.focus.waited} days.` : null, input.focus.prep, tail(input)].filter(Boolean).join(' '),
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
	// From Thursday on, a week without its Letter comes before a new quest. Not before the 12 weeks start.
	const letter = input.today >= START_DAY && input.week.letters === 0 && weekLeft(input.today) <= 4 ? findLesson(LETTER_ID)?.lesson : null;
	if (letter) {
		return {
			lead: "This week's Letter",
			title: letter.title,
			body: `${PREP.letter} ${tail(input)}`,
			url: `/learn/${letter.id}`,
			cta: 'Write the Letter'
		};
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

/** What the Today screen leads with: the day's one thing, and the journal once the evening comes. */
export function noteAt(input: CoachInput): CoachNote {
	if (input.off) return { lead: 'Day off', title: 'Nothing is asked today', body: 'Your streak is safe, and tomorrow starts fresh.', url: '/today/off', cta: 'See your days off' };
	return (input.hour >= 20 ? eveningNote(input) : null) ?? morningNote(input);
}

/** Which nudge an hour of the day calls for. Outside these windows nothing goes out, so a restart at 3 pm stays quiet. */
export function slotAt(hour: number): 'morning' | 'evening' | null {
	if (hour >= 8 && hour < 11) return 'morning';
	if (hour >= 20 && hour < 22) return 'evening';
	return null;
}
