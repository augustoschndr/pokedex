import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardOn, boardProblem, DAY_TASKS, periodOf, ROUTINE_POINTS, scoreOf, TASK_POINTS, tasksDone, TREE_POINTS, type Auto, type BoardItem } from '../src/lib/learn/board.ts';

// Eleven lines like a real routine: 1 to 3 points each, 18 in all. Three tasks of 3 make the day's 27.
const weights = [1, 1, 2, 1, 1, 3, 1, 2, 2, 2, 2];
const autos: Record<number, Auto> = { 8: 'learn', 9: 'journal' };
const day: BoardItem[] = weights.map((points, i) => ({ id: `i${i}`, text: `Line ${i}`, at: null, points, auto: autos[i] ?? null }));
const all = new Set(day.map((i) => i.id));
const seen = new Set<Auto>(['task', 'post', 'learn', 'journal']);

test('a routine is saved only when it is worth 18, in lines of 1 to 3', () => {
	assert.equal(ROUTINE_POINTS + DAY_TASKS * TASK_POINTS, 27);
	assert.equal(boardProblem(day), null);
	assert.match(boardProblem(day.slice(1))!, /adds up to 17/);
	assert.match(boardProblem([{ ...day[0], points: 27 }])!, /1 to 3/);
	assert.match(boardProblem([{ ...day[0], points: 1.5 }])!, /1 to 3/);
	assert.match(boardProblem([...day.slice(1), { ...day[0], text: ' ' }])!, /name/);
	assert.match(boardProblem([...day.slice(1), { ...day[0], id: 'i5' }])!, /share an id/);
	assert.match(boardProblem(day.map((i) => (i.id === 'i5' ? { ...i, auto: 'learn' as const } : i)))!, /Only one line/);
	assert.match(boardProblem(day.map((i) => (i.id === 'i5' ? { ...i, auto: 'task' as const } : i)))!, /on their own/);
});

test('the tree has no cheap way in', () => {
	assert.equal(TREE_POINTS, 25);
	assert.equal(scoreOf(day, all, seen), 18);
	// Neither half grows a tree alone, and a perfect routine with two tasks does not either.
	assert.ok(18 + 2 * TASK_POINTS < TREE_POINTS);
	// Ticking every line without the quest and the journal, tasks done, does not do it: those two need the real thing.
	assert.ok(scoreOf(day, all, new Set()) + 9 < TREE_POINTS);
	// The shortest way in, with the three tasks done, out of all 2,048 sets of lines.
	let least = Infinity;
	for (let set = 0; set < 1 << day.length; set++) {
		const picked = day.filter((_, i) => set & (1 << i));
		if (picked.reduce((n, i) => n + i.points, 0) + 9 >= TREE_POINTS) least = Math.min(least, picked.length);
	}
	assert.equal(least, 9);
});

test('the three tasks count what was finished that day', () => {
	const did = (...keys: string[]) => new Set(keys);
	assert.equal(tasksDone(['todo:a', 'todo:b', 'piece:c'], did('todo:a', 'todo:x', 'todo:y')), 1);
	assert.equal(tasksDone(['todo:a', 'todo:b'], did('todo:a', 'todo:x', 'decision:y')), 2);
	assert.equal(tasksDone([], did('todo:a', 'todo:b', 'post:c', 'todo:d')), 3);
	assert.equal(tasksDone([], did()), 0);
});

test('each day keeps the list it was played with', () => {
	const boards = [{ since: '2027-01-08', items: [], by_you: true }, { since: '2027-01-04', items: day, by_you: false }];
	assert.equal(boardOn(boards, '2027-01-03'), null);
	assert.equal(boardOn(boards, '2027-01-07')?.since, '2027-01-04');
	assert.equal(boardOn(boards, '2027-01-08')?.since, '2027-01-08');
	assert.deepEqual([null, '05:30', '12:00', '17:00'].map(periodOf), ['All day', 'Morning', 'Afternoon', 'Evening']);
});
