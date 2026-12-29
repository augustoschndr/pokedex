import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardOn, boardProblem, periodOf, scoreOf, TREE_POINTS, type Auto, type BoardItem } from '../src/lib/learn/board.ts';

// Fifteen lines like a real day: 1 to 3 points each, 27 in all.
const weights = [1, 1, 2, 2, 2, 1, 1, 2, 3, 3, 1, 2, 2, 2, 2];
const autos: Record<number, Auto> = { 4: 'task', 8: 'post', 12: 'learn', 13: 'journal' };
const day: BoardItem[] = weights.map((points, i) => ({ id: `i${i}`, text: `Line ${i}`, at: null, points, auto: autos[i] ?? null }));
const all = new Set(day.map((i) => i.id));
const seen = new Set<Auto>(['task', 'post', 'learn', 'journal']);

test('a list is saved only when it is worth 27, in lines of 1 to 3', () => {
	assert.equal(boardProblem(day), null);
	assert.match(boardProblem(day.slice(1))!, /adds up to 26/);
	assert.match(boardProblem([{ ...day[0], points: 27 }])!, /1 to 3/);
	assert.match(boardProblem([{ ...day[0], points: 1.5 }])!, /1 to 3/);
	assert.match(boardProblem([...day.slice(1), { ...day[0], text: ' ' }])!, /name/);
	assert.match(boardProblem([...day.slice(1), { ...day[0], id: 'i5' }])!, /share an id/);
	assert.match(boardProblem(day.map((i) => (i.id === 'i5' ? { ...i, auto: 'task' as const } : i)))!, /Only one line/);
});

test('the tree has no cheap way in', () => {
	assert.equal(TREE_POINTS, 25);
	assert.equal(scoreOf(day, all, seen), 27);
	// Everything the app can see by itself, however much XP it paid, is not a third of the way.
	assert.equal(scoreOf(day, new Set(), seen), 9);
	// Ticking every line without the quest or the journal does not do it: those two need the real thing.
	assert.equal(scoreOf(day, all, new Set()), 23);
	// The shortest way in: the least lines that reach the tree, out of all 32,768 sets.
	let least = Infinity;
	for (let set = 0; set < 1 << day.length; set++) {
		const picked = day.filter((_, i) => set & (1 << i));
		if (picked.reduce((n, i) => n + i.points, 0) >= TREE_POINTS) least = Math.min(least, picked.length);
	}
	assert.equal(least, 13);
	// One small miss is fine, one big one is not.
	assert.ok(day.filter((i) => i.points <= 2).every((i) => 27 - i.points >= TREE_POINTS));
	assert.ok(day.filter((i) => i.points === 3).every((i) => 27 - i.points < TREE_POINTS));
});

test('each day keeps the list it was played with', () => {
	const boards = [{ since: '2027-01-08', items: [], by_you: true }, { since: '2027-01-04', items: day, by_you: false }];
	assert.equal(boardOn(boards, '2027-01-03'), null);
	assert.equal(boardOn(boards, '2027-01-07')?.since, '2027-01-04');
	assert.equal(boardOn(boards, '2027-01-08')?.since, '2027-01-08');
	assert.deepEqual([null, '05:30', '12:00', '17:00'].map(periodOf), ['All day', 'Morning', 'Afternoon', 'Evening']);
});
