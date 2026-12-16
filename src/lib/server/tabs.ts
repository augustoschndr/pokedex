import { phaseOn } from '$lib/learn/course';
import { coachNote } from './coach';
import { currentDecisions, currentTodos } from './content';
import { db } from './db';
import { learnProgress } from './learn';
import { morePage, todayPage, weekPage } from './screens';

function count(table: 'journal' | 'post_log', userId: string): number {
	return (db().prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE user_id = ?`).get(userId) as { c: number }).c;
}

/** What the five tabs show. The layout loads it once so a swipe never waits, and each tab's own route reads the same shape. */
export function tabsData(userId: string) {
	const progress = learnProgress(userId);
	const { section, daysLeft } = phaseOn(progress.today);
	const phase = section ? { title: section.title, daysLeft } : null;
	const pending = currentDecisions(userId).filter((item) => item.status === 'pending');
	return {
		today: { screen: todayPage(userId), coach: coachNote(userId), rhythm: progress.week, streak: progress.streak, ready: progress.ready },
		learn: { progress },
		week: { ...weekPage(userId), rhythm: progress.week, phase },
		you: { ...currentTodos(userId), decisions: pending },
		more: {
			...morePage(userId),
			journalCount: count('journal', userId),
			ready: progress.ready,
			posted: count('post_log', userId)
		}
	};
}

export type TabsData = ReturnType<typeof tabsData>;
