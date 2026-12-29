import { ARTS } from '$lib/learn/belt';
import { phaseOn } from '$lib/learn/course';
import { coachNote } from './coach';
import { nextCheckpoint } from './checkpoints';
import { awayTasks, currentDecisions, currentPlan, currentTodos } from './content';
import { db, getMeta } from './db';
import { learnProgress } from './learn';
import { unreadNotes } from './notes';
import { duePiece, listPieces, pieceDay, stillOf } from './pieces';
import { addDays, startOfWeek } from '$lib/calendar';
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
	const todos = currentTodos(userId);
	const openTodos = todos.items.filter((item) => !item.done);
	// Open and finished tasks per brand, most open first: the dashboard's bars and the sidebar's list.
	const brands = [...new Set(todos.items.flatMap((item) => (item.brand ? [item.brand] : [])))]
		.map((name) => ({
			name,
			open: openTodos.filter((item) => item.brand === name).length
		}))
		.sort((a, b) => b.open - a.open);
	// A waiting decision card is work to decide too, as on the Tasks page.
	const areas = (['decide', 'create', 'do'] as const).map((area) => ({
		area,
		open: openTodos.filter((item) => item.area === area).length + (area === 'decide' ? pending.length : 0)
	}));
	const unread = unreadNotes(userId);
	const pieces = listPieces(userId);
	const roadmap = { posted: pieces.filter((p) => p.posted_day).length, total: pieces.length };
	const { belt, trees, dragons } = progress;
	const due = duePiece(userId);
	const week = weekPage(userId);
	// Monday to Sunday: how far each day's tree has grown, the posts of the Roadmap and the tasks of the brief.
	const monday = startOfWeek(progress.today);
	const weekDays = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => ({
		day,
		tree: progress.days.find((d) => d.day === day)?.tree ?? false,
		part: progress.days.find((d) => d.day === day)?.part ?? 0,
		off: progress.rest.spent.includes(day),
		posts: pieces
			.filter((p) => pieceDay(p, due?.id, progress.today) === day)
			.map((p) => ({ id: p.id, title: p.title, channel: p.channel, posted: p.posted_day !== null, due: p.id === due?.id, thumb: stillOf(p, 'thumb') })),
		tasks: week.items.filter((item) => item.date === day)
	}));
	// Missions: the parts of the plan with a deadline or an open task, nearest deadline first.
	const missions = (currentPlan(userId)?.phases ?? [])
		.flatMap((p) => (p.milestones.length ? p.milestones.map((m) => ({ ...m, href: `/plan/${p.id}#plan-${m.id}` })) : [{ ...p, due: null, reached_on: null, href: `/plan/${p.id}` }]))
		.filter((m) => !m.reached_on && (m.due || (m.total > 0 && m.done < m.total)))
		.sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
		.map(({ id, title, done, total, due, href }) => ({ id, title, done, total, due, href }));
	const open = openTodos.length + pending.length;
	return {
		side: { open, decide: pending.length, brands, rhythm: progress.week, streak: progress.streak, belt, beltSeen: Number(getMeta(userId, 'belt_seen') || 0) },
		today: {
			screen: todayPage(userId),
			coach: coachNote(userId),
			rhythm: progress.week,
			streak: progress.streak,
			ready: progress.ready,
			xp: progress.xp,
			todayXp: progress.todayXp,
			date: progress.today,
			checkpoint: nextCheckpoint(userId),
			weekDays,
			due: due && { id: due.id, title: due.title, channel: due.channel, thumb: stillOf(due, 'thumb') },
			days: progress.days,
			board: progress.board,
			rest: progress.rest,
			belt,
			trees,
			dragons,
			unread,
			brands,
			areas,
			open
		},
		learn: { progress },
		week: { ...week, days: weekDays, rhythm: progress.week, phase },
		you: { ...todos, decisions: pending, missions, date: progress.today, away: awayTasks(userId) },
		more: {
			...morePage(userId),
			unread,
			roadmap,
			belt: `${belt.now.name}, ${ARTS[belt.now.art].name}`,
			journalCount: count('journal', userId),
			ready: progress.ready,
			posted: count('post_log', userId)
		}
	};
}

export type TabsData = ReturnType<typeof tabsData>;
