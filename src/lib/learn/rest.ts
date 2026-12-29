import { addDays, diffDays, endOfWeek, startOfWeek } from '../calendar.ts';
import { WEEKLY_JOURNAL, WEEKLY_TREES } from './course.ts';

/** Every week gives one day off. Nobody has to take it: what is not used adds up. `first` is the day the first list started. */
const givenBy = (first: string, day: string) => Math.max(0, diffDays(startOfWeek(first), startOfWeek(day)) / 7 + 1);
const usedBy = (off: readonly string[], day: string) => off.filter((d) => d <= endOfWeek(day)).length;

/** Days off still to take this week. */
export const restLeft = (first: string, off: readonly string[], today: string) => givenBy(first, today) - usedBy(off, today);

/** A day can be taken when no week, this one or a later planned one, ends up with more days off than were given by then. */
export function canRest(first: string, off: readonly string[], day: string): boolean {
	const all = [...off, day];
	return !off.includes(day) && all.every((d) => usedBy(all, d) <= givenBy(first, d));
}

/** What a week with days off asks for. The first one takes the place of the day that could fail; more of them lower the ask. */
export function weekAsk(off: readonly string[], week: string): { trees: number; journal: number } {
	const days = 7 - off.filter((d) => startOfWeek(d) === week).length;
	return { trees: Math.min(WEEKLY_TREES, days), journal: Math.min(WEEKLY_JOURNAL, days) };
}

/** Weeks shown for planning: this one and the next three. */
export const REST_WEEKS = 4;
export const restWeeks = (today: string) => Array.from({ length: REST_WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(startOfWeek(today), w * 7 + d)));
