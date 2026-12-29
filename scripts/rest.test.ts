import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dragonsOf, longestStreak } from '../src/lib/learn/belt.ts';
import { streak } from '../src/lib/learn/course.ts';
import { canRest, restLeft, weekAsk } from '../src/lib/learn/rest.ts';

// 2027-01-04 is a Monday.
test('one day off a week, and unused ones add up', () => {
	const first = '2026-12-29';
	assert.equal(restLeft(first, [], '2026-12-30'), 1);
	assert.equal(restLeft(first, [], '2027-01-19'), 4);
	assert.equal(restLeft(first, ['2026-12-31'], '2027-01-05'), 1);
	assert.equal(canRest(first, ['2026-12-31'], '2027-01-01'), false);
	assert.equal(canRest(first, [], '2027-01-05'), true);
	assert.equal(canRest(first, ['2027-01-05'], '2027-01-06'), true);
	assert.equal(canRest(first, ['2027-01-05', '2027-01-06'], '2027-01-07'), false);
	// Two planned next week use this week's day too.
	assert.equal(canRest(first, ['2027-01-05', '2027-01-06'], '2026-12-31'), false);
	assert.equal(canRest(first, ['2027-01-05'], '2027-01-05'), false);
	assert.equal(restLeft(first, ['2027-01-05', '2027-01-06'], '2026-12-31'), 0);
	// A week that went over once does not block the weeks after it.
	assert.equal(canRest('2027-01-04', ['2027-01-04', '2027-01-05'], '2027-01-18'), true);
});

test('a day off breaks no streak and adds nothing to it', () => {
	const days = ['2027-01-04', '2027-01-05', '2027-01-07'];
	assert.equal(streak(days, '2027-01-07'), 1);
	assert.equal(streak(days, '2027-01-07', ['2027-01-06']), 3);
	assert.equal(streak(days, '2027-01-08', ['2027-01-06', '2027-01-08']), 3);
	assert.deepEqual([longestStreak(days), longestStreak(days, ['2027-01-06'])], [2, 3]);
});

test('the dragon still wants every other day', () => {
	assert.deepEqual([[], ['2027-01-06'], ['2027-01-05', '2027-01-06', '2027-01-07']].map((off) => weekAsk({ trees: [], journal: [], off }, '2027-01-04').trees), [6, 6, 4]);
	const week = Array.from({ length: 7 }, (_, i) => `2027-01-${String(i + 4).padStart(2, '0')}`);
	const won = (trees: string[], off: string[]) => dragonsOf({ posts: week.slice(0, 3), letters: [week[0]], journal: trees, quests: week.slice(0, 3), trees, off }, '2027-01-04');
	assert.deepEqual([won(week.slice(0, 5), []), won(week.slice(0, 5), week.slice(5, 6)), won(week.slice(0, 6), week.slice(6)), won(week.slice(0, 5), week.slice(5))], [0, 0, 1, 1]);
	// A tree grown on a day off never costs a dragon, and counts when another day fails.
	const other = { posts: week.slice(0, 3), letters: [week[0]], quests: week.slice(0, 3) };
	assert.equal(dragonsOf({ ...other, journal: week.slice(0, 4), trees: [...week.slice(0, 4), week[6]], off: week.slice(4) }, '2027-01-04'), 1);
	assert.equal(dragonsOf({ ...other, journal: week, trees: week.filter((_, i) => i !== 5), off: [week[2]] }, '2027-01-04'), 1);
	// Trees on days off do not pay for the days that failed, and a whole week off is no dragon.
	assert.equal(dragonsOf({ ...other, journal: week, trees: [week[0], ...week.slice(4)], off: week.slice(4) }, '2027-01-04'), 0);
	assert.equal(dragonsOf({ ...other, journal: week, trees: [], off: week }, '2027-01-04'), 0);
});
