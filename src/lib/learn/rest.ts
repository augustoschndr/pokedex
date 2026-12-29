import { addDays, diffDays, endOfWeek, startOfWeek } from '../calendar.ts';
import { WEEKLY_JOURNAL, WEEKLY_TREES } from './course.ts';

/** Every week gives one day off. Nobody has to take it: what is not used adds up. `first` is the day the first list started. */
const givenBy = (first: string, day: string) => Math.max(0, diffDays(startOfWeek(first), startOfWeek(day)) / 7 + 1);
const usedBy = (off: readonly string[], day: string) => off.filter((d) => d <= endOfWeek(day)).length;

/** Days off still to take this week: what was given by now, less the ones used and the ones a planned week still needs. */
export const restLeft = (first: string, off: readonly string[], today: string) =>
	Math.max(0, Math.min(...[today, ...off.filter((d) => d > today)].map((d) => givenBy(first, d) - usedBy(off, d))));

/** A day can be taken when no week, its own or a later planned one, ends up with more days off than were given by then. */
export function canRest(first: string, off: readonly string[], day: string): boolean {
	const all = [...off, day];
	return !off.includes(day) && all.every((d) => d < startOfWeek(day) || usedBy(all, d) <= givenBy(first, d));
}

type Log = { trees: readonly string[]; journal: readonly string[]; off?: readonly string[] };
/** However many days are off, a dragon takes this many trees and journal days. */
const LEAST = 3;

/**
 * What a week with days off asks for, and whether its trees and journal days meet it. The first day off takes the place
 * of the day that could fail; more of them lower the ask. A tree grown on a day off either gives that day back or stays
 * out of the count, whichever helps, so growing one never costs a dragon.
 */
export function weekAsk(log: Log, week: string): { trees: number; journal: number; met: boolean } {
	const inWeek = (days: readonly string[]) => days.filter((d) => startOfWeek(d) === week);
	const [trees, journal, off] = [inWeek(log.trees), inWeek(log.journal), inWeek(log.off ?? [])];
	const ask = (daysOff: string[], grown: string[]) => {
		const days = Math.max(LEAST, 7 - daysOff.length);
		const want = { trees: Math.min(WEEKLY_TREES, days), journal: Math.min(WEEKLY_JOURNAL, days) };
		return { ...want, met: grown.length >= want.trees && journal.length >= want.journal };
	};
	const kept = ask(off, trees.filter((d) => !off.includes(d)));
	return kept.met ? kept : ask(off.filter((d) => !trees.includes(d)), trees);
}

/** Weeks shown for planning: this one and the next three. */
export const REST_WEEKS = 4;
export const restWeeks = (today: string) => Array.from({ length: REST_WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(startOfWeek(today), w * 7 + d)));
