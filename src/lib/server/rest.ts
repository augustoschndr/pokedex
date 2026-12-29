import { isoDateInZone } from '$lib/calendar';
import { canRest, restWeeks } from '$lib/learn/rest';
import { boardsOf } from './board';
import { getMeta, setMeta } from './db';
import { timeZone } from './env';
import { nowMs } from './time';

const today = () => isoDateInZone(nowMs(), timeZone());

/** Every day marked as off, also the ones a tree grew on anyway. */
export const daysOff = (userId: string): string[] => JSON.parse(getMeta(userId, 'days_off') || '[]') as string[];

/** Today or a day ahead, never one that is over. `spent` leaves out the days a tree gave back. */
export function setDayOff(userId: string, day: string, off: boolean, spent: string[]): boolean {
	const first = boardsOf(userId)[0]?.since;
	const all = daysOff(userId);
	if (!first || day < today() || !restWeeks(today()).flat().includes(day)) return false;
	if (off && !all.includes(day) && !canRest(first, spent, day)) return false;
	setMeta(userId, 'days_off', JSON.stringify(off ? [...new Set([...all, day])].sort() : all.filter((d) => d !== day)), '');
	return true;
}
