import { phaseOn } from '$lib/learn/course';
import { coachNote } from './coach';
import { currentDecisions, currentTodos } from './content';
import { contentBank, journalEntries, learnProgress, postLog } from './learn';
import { morePage, todayPage, weekPage } from './screens';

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
			journalCount: journalEntries(userId, 100000).length,
			ready: contentBank(userId).length,
			posted: postLog(userId).length
		}
	};
}

export type TabsData = ReturnType<typeof tabsData>;
