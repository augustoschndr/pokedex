import { addDays, isoDateInZone, startOfWeek } from '$lib/calendar';
import { assemble, CRUMB_XP, DECISION_XP, findLesson, JOURNAL_XP, kindOf, LESSONS, LETTER_ID, POST_XP, slotsOf, streak, taskXp, JOURNAL_MAX } from '$lib/learn/course';
import { LIMITS, resultXp, type Brought } from '$lib/learn/results';
import { badgesFor, beltFor, dayResult, dragonsOf, fullFrom, longestStreak, type BeltView, type DayResult } from '$lib/learn/belt';
import { AUTOS, boardOn, canTick, isDone, periodOf, tasksDone, type Auto, type Period } from '$lib/learn/board';
import { boardsOf, ticksOf } from './board';
import { tasksOfToday, type DayTask } from './day-tasks';
import { daysOff } from './rest';
import { restLeft, weekAsk } from '$lib/learn/rest';
import { db } from './db';
import { timeZone } from './env';
import { checkpointXp } from './checkpoints';
import { addDish, duePiece, listDishes } from './pieces';
import { countedFor, linkByUrl } from './social';
import { nowIso, nowMs } from './time';
import { bestCount, BLACK } from '$lib/learn/belt';
import { getMeta, setMeta } from './db';

export type LearnProgress = {
	done: string[];
	/** Pieces written and not yet posted. */
	ready: number;
	xp: number;
	streak: number;
	todayXp: number;
	/** XP and tree of each of the last 14 days, oldest first, today last. */
	days: ({ day: string; xp: number } & DayResult)[];
	/** Today's list, or null until there is one. */
	board: BoardView | null;
	today: string;
	/** Work finished today, by name: `todo:<id>`, `piece:<id>`, `decision:<id>`. */
	worked: string[];
	/** Days off: is it today, how many are left to take, and the ones taken. */
	rest: { today: boolean; left: number; spent: string[] };
	week: { posts: number; letters: number; journal: number; quests: number; trees: number; /** The Monday the dragon starts to ask for trees and quests, or null without a board. */ fullFrom: string | null; /** What this week asks for, less after more than one day off. */ ask: { trees: number; journal: number } };
	/** Journal lines that record a decision, so the trail can tick them off. */
	decided: string[];
	next: string | null;
	belt: BeltView;
	/** The last count typed in, and its day. */
	followers: { count: number; day: string; best: number } | null;
	trees: number;
	dragons: number;
	badges: ReturnType<typeof badgesFor>;
};

export type BoardView = {
	day: string;
	points: number;
	/** The day's three tasks, or null on a list from before them. Fewer than three leaves places open. */
	tasks: DayTask[] | null;
	/** Open places filled by other work finished today. */
	others: number;
	/** The tree was already grown with XP when the first list came. */
	kept: boolean;
	/** A newer list is saved and starts tomorrow. */
	newer: boolean;
	/** The part of the day it is now. */
	now: Period;
	items: { id: string; text: string; at: string | null; period: Period; points: number; done: boolean; /** Seen by the app, so it can't be unticked. */ seen: boolean; /** Where to do it, when a tick is not enough. */ href: string | null }[];
};

const MAX_TEXT = 4000;

function today(): string {
	return isoDateInZone(nowMs(), timeZone());
}

export const MAX_FOLLOWERS = 100_000_000;

function followerDays(userId: string): Record<string, number> {
	return JSON.parse(getMeta(userId, 'followers') || '{}');
}

export function saveFollowers(userId: string, count: number): void {
	const days = followerDays(userId);
	setMeta(userId, 'followers', JSON.stringify({ ...days, [today()]: count }), '');
	if (count < (days[today()] ?? 0)) recountBlack(userId);
}

/** After a wrong count is fixed. Followers are only asked for from the first black belt on, so lower belts stay. */
function recountBlack(userId: string): void {
	if (Number(getMeta(userId, 'belt_seen') || 0) < BLACK) return;
	setMeta(userId, 'belt_seen', String(BLACK - 1), '');
	setMeta(userId, 'belt_seen', String(learnProgress(userId).belt.now.rank), '');
}

/** A slip found on a later day: drops every count above the newest one, so a wrong best does not stand forever. */
export function dropHigherCounts(userId: string): void {
	const days = Object.entries(followerDays(userId)).sort();
	const newest = days.at(-1)?.[1] ?? 0;
	setMeta(userId, 'followers', JSON.stringify(Object.fromEntries(days.filter(([, count]) => count <= newest))), '');
	recountBlack(userId);
}

type JournalRow = { id: number; day: string; text: string; crumb_day: string | null };

export type NotebookEntry = JournalRow & { photos: string[]; /** Claude was asked to type the photo out and has not yet. */ waiting: boolean };

export function journalEntries(userId: string, limit = 200): JournalRow[] {
	return db()
		.prepare('SELECT id, day, text, crumb_day FROM journal WHERE user_id = ? ORDER BY id DESC LIMIT ?')
		.all(userId, limit) as JournalRow[];
}

export function learnProgress(userId: string): LearnProgress {
	const done = db()
		.prepare('SELECT lesson_id, xp, day FROM lesson_done WHERE user_id = ?')
		.all(userId) as { lesson_id: string; xp: number; day: string }[];
	const posts = db()
		.prepare('SELECT lesson_id, xp, day FROM post_log WHERE user_id = ?')
		.all(userId) as { lesson_id: string; xp: number; day: string }[];
	const journal = journalEntries(userId, 100000);
	// Finished tasks and answered decisions pay too, on the day they were settled. Archived ones keep what they earned.
	const dayOf = (epoch: number) => isoDateInZone(epoch, timeZone());
	const tasks = db()
		.prepare('SELECT id, area, xp, COALESCE(earned_epoch, status_epoch) AS status_epoch FROM todo WHERE user_id = ? AND done = 1 AND status_epoch IS NOT NULL')
		.all(userId) as { id: string; area: string | null; xp: number | null; status_epoch: number }[];
	const answers = db()
		.prepare("SELECT id, COALESCE(earned_epoch, answered_epoch) AS answered_epoch FROM decision WHERE user_id = ? AND status != 'pending' AND answered_epoch IS NOT NULL")
		.all(userId) as { id: string; answered_epoch: number }[];
	const results = (db().prepare('SELECT result_xp_json FROM post_log WHERE user_id = ? AND result_xp_json IS NOT NULL').all(userId) as { result_xp_json: string }[])
		.flatMap((r) => JSON.parse(r.result_xp_json) as { day: string; xp: number }[]);
	const reached = checkpointXp(userId);
	const now = today();
	const monday = startOfWeek(now);
	// One journal reward a day, however many entries. A Mindcrumb pays on the day it went out.
	const journalDays = [...new Set(journal.map((j) => j.day))];
	const rows = [
		...done,
		...posts,
		...reached,
		...results,
		...tasks.map((t) => ({ xp: taskXp(t.area, t.xp), day: dayOf(t.status_epoch) })),
		...answers.map((a) => ({ xp: DECISION_XP, day: dayOf(a.answered_epoch) })),
		...journalDays.map((day) => ({ xp: JOURNAL_XP, day })),
		...journal.flatMap((j) => (j.crumb_day ? [{ xp: CRUMB_XP, day: j.crumb_day }] : []))
	];
	// Only quests that still exist, so a renamed quest never leaves a count that can't reach zero.
	const ids = [...new Set(done.map((r) => r.lesson_id))].filter((id) => findLesson(id));
	const xp = rows.reduce((sum, r) => sum + r.xp, 0);
	const letters = posts.filter((r) => r.lesson_id === LETTER_ID).map((r) => r.day);
	const social = posts.filter((r) => r.lesson_id !== LETTER_ID).map((r) => r.day);
	// Three quests a week means three different ones: the same quest twice counts once.
	const quests = [...new Map(done.filter((r) => r.lesson_id !== LETTER_ID).map((r) => [`${startOfWeek(r.day)} ${r.lesson_id}`, r.day])).values()];
	const boards = boardsOf(userId);
	const ticks = ticksOf(userId);
	const settled = [...tasks.map((t) => dayOf(t.status_epoch)), ...answers.map((a) => dayOf(a.answered_epoch))];
	// The Letter is work too: it fills the day's quest and post lines, though the week counts it on its own.
	const seenBy: Record<Auto, Set<string>> = { task: new Set(settled), post: new Set(posts.map((r) => r.day)), learn: new Set(done.map((r) => r.day)), journal: new Set(journalDays) };
	const seenOn = (day: string) => new Set((Object.keys(seenBy) as Auto[]).filter((auto) => seenBy[auto].has(day)));
	const xpOn = new Map<string, number>();
	for (const r of rows) xpOn.set(r.day, (xpOn.get(r.day) ?? 0) + r.xp);
	// The work finished on each day, by name, for the day's three tasks.
	const workOn = new Map<string, Set<string>>();
	const worked = (day: string, key: string) => workOn.set(day, (workOn.get(day) ?? new Set()).add(key));
	for (const t of tasks) worked(dayOf(t.status_epoch), `todo:${t.id}`);
	for (const a of answers) worked(dayOf(a.answered_epoch), `decision:${a.id}`);
	for (const p of posts) worked(p.day, p.lesson_id.startsWith('piece:') ? p.lesson_id : `post:${p.lesson_id}`);
	const work = (day: string) => workOn.get(day) ?? new Set<string>();
	const list = boardOn(boards, now);
	const three = list?.tasks ? tasksOfToday(userId, work(now)) : null;
	const resultOn = (day: string) => dayResult(boards, day, xpOn.get(day) ?? 0, ticks.get(day) ?? new Set(), seenOn(day), tasksDone(work(day).size));
	// Once its day is over a tree is written down, so a task opened again later never takes it back.
	const grown = new Set(JSON.parse(getMeta(userId, 'tree_days') || '[]') as string[]);
	const treeDays = [...new Set([...xpOn.keys(), ...ticks.keys(), ...grown])].filter((day) => grown.has(day) || resultOn(day).tree);
	const over = treeDays.filter((day) => day < now);
	if (over.some((day) => !grown.has(day))) setMeta(userId, 'tree_days', JSON.stringify(over.sort()), '');
	const marked = daysOff(userId);
	// A tree grown on a day off gives that day back, once the day is over and the tree is written down.
	const off = marked.filter((day) => day >= now || !treeDays.includes(day));
	const { trees, journal: pages } = weekAsk({ trees: treeDays, journal: journalDays, off: marked }, monday);
	// A day won by ticks alone pays no XP and still keeps the streak.
	const activeDays = [...rows.map((r) => r.day), ...treeDays];
	const nowResult = resultOn(now);
	const counts = followerDays(userId);
	const lastCount = Object.keys(counts).sort().at(-1);
	return {
		done: ids,
		ready: readyIds(userId, ids).length + listDishes(userId).filter((d) => d.ready).length + (duePiece(userId) ? 1 : 0),
		xp,
		belt: beltFor(xp, posts.length, bestCount(counts), Number(getMeta(userId, 'belt_seen') || 0)),
		followers: lastCount ? { count: counts[lastCount], day: lastCount, best: bestCount(counts) } : null,
		trees: treeDays.length,
		dragons: dragonsOf({ posts: social, letters, journal: journalDays, quests, trees: treeDays, off: marked }, fullFrom(boards)),
		board: list && {
			day: now,
			points: nowResult.points ?? 0,
			kept: list.had_tree === true && list.since === now,
			tasks: three,
			others: three ? tasksDone(work(now).size) - three.filter((t) => t.done).length : 0,
			newer: boards.some((b) => b.since > now),
			now: periodOf(new Date(nowMs()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timeZone() })),
			items: list.items.map((item) => ({
				id: item.id,
				text: item.text,
				at: item.at,
				period: periodOf(item.at),
				points: item.points,
				done: isDone(item, ticks.get(now) ?? new Set(), seenOn(now)),
				seen: item.auto !== null && seenBy[item.auto].has(now),
				href: item.auto && !canTick(item) ? AUTOS[item.auto].href : null
			}))
		},
		badges: badgesFor({
			posts: posts.length,
			letters: letters.length,
			journal: journalDays.length,
			crumbs: journal.filter((j) => j.crumb_day).length,
			tasks: tasks.length,
			decisions: answers.length,
			quests: ids.length,
			checkpoints: reached.length,
			best: longestStreak(activeDays, off)
		}),
		streak: streak(activeDays, now, off),
		todayXp: xpOn.get(now) ?? 0,
		days: Array.from({ length: 14 }, (_, i) => addDays(now, i - 13)).map((d) => ({ day: d, xp: xpOn.get(d) ?? 0, ...resultOn(d), tree: treeDays.includes(d) })),
		today: now,
		worked: [...work(now)],
		rest: { today: off.includes(now), left: boards.length ? restLeft(boards[0].since, off, now) : 0, spent: off },
		week: {
			posts: posts.filter((r) => r.day >= monday && r.lesson_id !== LETTER_ID).length,
			letters: posts.filter((r) => r.day >= monday && r.lesson_id === LETTER_ID).length,
			journal: journalDays.filter((day) => day >= monday).length,
			quests: quests.filter((day) => day >= monday).length,
			trees: treeDays.filter((day) => day >= monday).length,
			fullFrom: fullFrom(boards),
			ask: { trees, journal: pages }
		},
		// A decision counts once something follows "I choose".
		decided: journal.filter((j) => /^Decision: .+\. I choose \S/.test(j.text)).map((j) => j.text),
		// The Letter is weekly and always open, so it never holds the trail up.
		next: LESSONS.find((l) => !ids.includes(l.id) && l.id !== LETTER_ID)?.id ?? null
	};
}

/** When a quest's piece moved on to its own post page. It is no longer waiting here. */
const movedLessons = (userId: string) => JSON.parse(getMeta(userId, 'lesson_moved') || '{}') as Record<string, string>;

/** A video written in a quest becomes a post of yours: film it, then give it a day. The quest opens for the next one. */
export function moveLesson(userId: string, lessonId: string): string | null {
	const found = findLesson(lessonId);
	const kind = found && kindOf(found.lesson);
	if ((kind !== 'reel' && kind !== 'film') || !readyIds(userId, [lessonId]).length) return null;
	return db().transaction(() => {
		const id = addDish(userId, assemble(found!.lesson, lessonDrafts(userId, lessonId)), kind === 'film' ? 'youtube' : 'instagram', { title: found!.lesson.title });
		db().prepare('DELETE FROM lesson_draft WHERE user_id = ? AND lesson_id = ?').run(userId, lessonId);
		setMeta(userId, 'lesson_moved', JSON.stringify({ ...movedLessons(userId), [lessonId]: nowIso() }), '');
		return id;
	})();
}

/** A quest holds a piece once it was finished after its last post. A replay left halfway is not a piece yet. */
function readyIds(userId: string, doneIds: string[]): string[] {
	const rows = db()
		.prepare(
			`SELECT d.lesson_id, MAX(d.done_at) AS at FROM lesson_done d
			 WHERE d.user_id = ?
			 GROUP BY d.lesson_id
			 HAVING MAX(d.done_at) > COALESCE((SELECT MAX(p.posted_at) FROM post_log p WHERE p.user_id = d.user_id AND p.lesson_id = d.lesson_id), '')`
		)
		.all(userId) as { lesson_id: string; at: string }[];
	const moved = movedLessons(userId);
	const open = new Set(rows.filter((r) => r.at > (moved[r.lesson_id] ?? '')).map((r) => r.lesson_id));
	return doneIds.filter((id) => open.has(id));
}

export function lessonDrafts(userId: string, lessonId: string): Record<string, string> {
	const rows = db()
		.prepare('SELECT slot, text FROM lesson_draft WHERE user_id = ? AND lesson_id = ?')
		.all(userId, lessonId) as { slot: string; text: string }[];
	return Object.fromEntries(rows.map((r) => [r.slot, r.text]));
}

/** Pieces waiting to be posted, in course order, with what you wrote filled in. */
export function contentBank(userId: string) {
	const ready = new Set(readyIds(userId, learnProgress(userId).done));
	return LESSONS.filter((l) => ready.has(l.id)).map((l) => ({
		id: l.id,
		title: l.title,
		format: l.format,
		where: l.where,
		model: l.model,
		kind: kindOf(l),
		text: assemble(l, lessonDrafts(userId, l.id))
	}));
}

type LogRow = { id: number; lesson_id: string; text: string; day: string; piece: string | null; result_note: string | null; result_day: string | null } & { [K in keyof Brought]: number | null };

const LOG_SELECT = `SELECT l.id, l.lesson_id, l.text, l.day, l.replies, l.convos, l.clients, l.result_note, l.result_day, p.title AS piece FROM post_log l
	LEFT JOIN piece p ON p.user_id = l.user_id AND l.lesson_id = 'piece:' || p.id`;

const logView = ({ piece, replies, convos, clients, ...r }: LogRow, counted: ReturnType<typeof countedFor>) => ({
	...r,
	/** Replies the app counted by itself, waiting in the form until you log the rest. */
	counted: counted.get(r.id) ?? null,
	title: piece ?? findLesson(r.lesson_id)?.lesson.title ?? 'Post',
	brought: r.result_day ? { replies: replies ?? 0, convos: convos ?? 0, clients: clients ?? 0 } : null
});

export type LoggedPost = ReturnType<typeof logView>;

/** Everything you published, newest first, with what it brought once you logged it. */
export function postLog(userId: string, since?: string): LoggedPost[] {
	const rows = since
		? db().prepare(`${LOG_SELECT} WHERE l.user_id = ? AND l.day >= ? ORDER BY l.id DESC`).all(userId, since)
		: db().prepare(`${LOG_SELECT} WHERE l.user_id = ? ORDER BY l.id DESC LIMIT 200`).all(userId);
	const counted = countedFor(userId);
	return (rows as LogRow[]).map((row) => logView(row, counted));
}

/** Posts of the last 7 days for the Sunday review, and older ones from the month still waiting for their numbers. */
export function reviewPosts(userId: string) {
	const now = today();
	const week = postLog(userId, addDays(now, -6));
	const older = postLog(userId, addDays(now, -30)).filter((p) => p.day < addDays(now, -6) && !p.brought);
	return { week, older, today: now };
}

/** What a post brought. Editable later, as clients often come weeks after: only the difference is paid, on the day you log it. */
export function logResult(userId: string, id: number, brought: Brought, note: string): boolean {
	const valid = (Object.keys(LIMITS) as (keyof Brought)[]).every((k) => Number.isInteger(brought[k]) && brought[k] >= 0 && brought[k] <= LIMITS[k]);
	if (!valid) return false;
	return db().transaction(() => {
		const row = db().prepare('SELECT result_xp_json FROM post_log WHERE user_id = ? AND id = ?').get(userId, id) as { result_xp_json: string | null } | undefined;
		if (!row) return false;
		const paid = JSON.parse(row.result_xp_json ?? '[]') as { day: string; xp: number }[];
		const delta = resultXp(brought) - paid.reduce((sum, p) => sum + p.xp, 0);
		if (delta !== 0) paid.push({ day: today(), xp: delta });
		db()
			.prepare(
				`UPDATE post_log SET replies = ?, convos = ?, clients = ?, result_note = ?, result_day = COALESCE(result_day, ?), result_xp_json = ?
				 WHERE user_id = ? AND id = ?`
			)
			.run(brought.replies, brought.convos, brought.clients, note.trim().slice(0, MAX_TEXT) || null, today(), JSON.stringify(paid), userId, id);
		return true;
	})();
}

/** The "What it brought" form, shared by the Bank and the Sunday review. */
export function logResultForm(userId: string, form: FormData): boolean {
	const num = (key: string) => Number(form.get(key) || 0);
	const note = form.get('note');
	return logResult(userId, Number(form.get('id')), { replies: num('replies'), convos: num('convos'), clients: num('clients') }, typeof note === 'string' ? note : '');
}

/** "Paste its link", next to that form. Returns what went wrong, or null. */
export async function linkForm(userId: string, form: FormData): Promise<string | null> {
	return linkByUrl(userId, Number(form.get('id')), String(form.get('link') ?? ''));
}

/** Saves one written part as soon as you tap Save, so closing a quest midway keeps it. */
export function saveDraft(userId: string, lessonId: string, slot: string, text: string): boolean {
	const found = findLesson(lessonId);
	if (!found || !slotsOf(found.lesson).includes(slot) || !text.trim()) return false;
	db()
		.prepare(
			`INSERT INTO lesson_draft (user_id, lesson_id, slot, text, updated_at) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, lesson_id, slot) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`
		)
		.run(userId, lessonId, slot, text.trim().slice(0, MAX_TEXT), nowIso());
	return true;
}

/** One row per quest per day, so a replay on another day still counts toward the streak. */
export function recordLesson(userId: string, lessonId: string, xp: number, written: Record<string, string>): boolean {
	if (!findLesson(lessonId)) return false;
	db().transaction(() => {
		db()
			.prepare(
				`INSERT INTO lesson_done (user_id, lesson_id, xp, day, done_at) VALUES (?, ?, ?, ?, ?)
				 ON CONFLICT (user_id, lesson_id, day) DO UPDATE SET xp = MAX(xp, excluded.xp), done_at = excluded.done_at`
			)
			.run(userId, lessonId, xp, today(), nowIso());
		for (const [slot, text] of Object.entries(written)) saveDraft(userId, lessonId, slot, text);
	})();
	return true;
}

/** The real-world win: you published it. The piece moves to the log and the format opens for the next one. */
export function markPosted(userId: string, lessonId: string): boolean {
	const found = findLesson(lessonId);
	if (!found || !readyIds(userId, [lessonId]).length) return false;
	db().transaction(() => {
		db()
			.prepare('INSERT INTO post_log (user_id, lesson_id, text, xp, day, posted_at) VALUES (?, ?, ?, ?, ?, ?)')
			.run(userId, lessonId, assemble(found.lesson, lessonDrafts(userId, lessonId)), POST_XP, today(), nowIso());
		db().prepare('DELETE FROM lesson_draft WHERE user_id = ? AND lesson_id = ?').run(userId, lessonId);
	})();
	return true;
}

/** Browsers may send a line break as two characters. */
const entryText = (text: string) => text.replace(/\r\n/g, '\n').trim();

export function addJournal(userId: string, text: string): boolean {
	const clean = entryText(text);
	if (!clean || clean.length > JOURNAL_MAX) return false;
	db()
		.prepare('INSERT INTO journal (user_id, day, text, created_at) VALUES (?, ?, ?, ?)')
		.run(userId, today(), clean, nowIso());
	return true;
}

/** The notebook, newest first, with the photos of your handwritten pages. */
export function notebook(userId: string): NotebookEntry[] {
	const rows = db().prepare('SELECT id, day, text, crumb_day, photos_json, typing FROM journal WHERE user_id = ? ORDER BY id DESC').all(userId) as (JournalRow & { photos_json: string | null; typing: string | null })[];
	return rows.map(({ photos_json, typing, ...row }) => ({ ...row, photos: JSON.parse(photos_json ?? '[]') as string[], waiting: typing === 'asked' }));
}

/** A page written by hand. The photo is the entry; the words can follow. */
export function addJournalPhotos(userId: string, photos: string[], ask: boolean): void {
	db().prepare("INSERT INTO journal (user_id, day, text, created_at, photos_json, typing) VALUES (?, ?, '', ?, ?, ?)").run(userId, today(), nowIso(), JSON.stringify(photos), ask ? 'asked' : null);
}

/** Your own words win: saving them ends the wait for Claude's. An empty save only clears words you were looking at (`was`), never ones that came in meanwhile. */
export function editJournal(userId: string, id: number, text: string, was: string): boolean {
	const clean = entryText(text);
	if (clean.length > JOURNAL_MAX) return false;
	const row = db().prepare('SELECT text, photos_json, typing FROM journal WHERE id = ? AND user_id = ?').get(id, userId) as { text: string; photos_json: string | null; typing: string | null } | undefined;
	if (!row || (!clean && (!row.photos_json || row.typing || entryText(row.text) !== entryText(was)))) return false;
	db().prepare('UPDATE journal SET text = ?, typing = NULL WHERE id = ?').run(clean, id);
	return true;
}

export function askTyping(userId: string, id: number): boolean {
	return db().prepare("UPDATE journal SET typing = 'asked' WHERE id = ? AND user_id = ? AND text = '' AND photos_json IS NOT NULL").run(id, userId).changes > 0;
}

/** Takes a page out for good. Returns its photos, so the files go too. */
export function removeJournal(userId: string, id: number): string[] | null {
	const row = db().prepare('DELETE FROM journal WHERE id = ? AND user_id = ? RETURNING photos_json').get(id, userId) as { photos_json: string | null } | undefined;
	return row ? (JSON.parse(row.photos_json ?? '[]') as string[]) : null;
}

/** Only the pages you asked Claude to type. Nothing else in the journal leaves the app. */
export function pagesToType(userId: string): { id: number; day: string; photos: string[] }[] {
	return notebook(userId).filter((e) => e.waiting).map(({ id, day, photos }) => ({ id, day, photos }));
}

/** Claude's typing lands only on a page that still waits for it. */
export function typePage(userId: string, id: number, text: string): boolean {
	return db().prepare("UPDATE journal SET text = ?, typing = NULL WHERE id = ? AND user_id = ? AND typing = 'asked'").run(entryText(text), id, userId).changes > 0;
}

/** A journal entry published as a Mindcrumb on augustoschneider.com. Pays once. */
export function markCrumb(userId: string, id: number): boolean {
	return (
		db()
			.prepare("UPDATE journal SET crumb_day = ? WHERE id = ? AND user_id = ? AND crumb_day IS NULL AND text <> ''")
			.run(today(), id, userId).changes > 0
	);
}
