import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badgesFor, beltAsk, beltFor, beltOf, BELTS, bestCount, BIG_GOALS, bigGoalFor, DAY_GOAL, dragonsOf, longestStreak, treesOf } from '../src/lib/learn/belt.ts';
import { WEEK_GOAL } from '../src/lib/learn/course.ts';

test('a belt needs the XP and the posts, and each one is a step longer', () => {
	assert.equal(beltFor(0, 0).now.name, 'White belt');
	assert.equal(beltFor(5000, 8).now.name, 'White belt');
	assert.equal(beltAsk(beltFor(5000, 8)), '1 post');
	assert.equal(beltAsk(beltFor(90, 1)), '450 XP and 8 posts');
	assert.equal(beltFor(540, 9).now.name, 'Yellow belt');
	assert.deepEqual([beltFor(1080, 9).xpPart, beltFor(1080, 9).postsPart], [0.5, 0]);
	assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((rank) => beltOf(rank).posts), [9, 27, 54, 90, 135, 189, 252, 324]);
	assert.equal(beltFor(15120, 252, 9000).now.dan, 1);
	assert.equal(beltFor(19440, 324, 27000).now.name, 'Black belt, 2nd dan');
	assert.equal(beltOf(17).name, 'Black belt, 11th dan');
});

test('every goal is a multiple of 9 and every belt after white has its own badge', () => {
	for (const goal of [DAY_GOAL, WEEK_GOAL, ...BIG_GOALS, ...BELTS.flatMap((_, i) => [beltOf(i).xp, beltOf(i).posts])]) assert.equal(goal % 9, 0, String(goal));
	assert.equal(new Set(BELTS.map((b) => b.art?.name)).size, BELTS.length);
});

test('a belt already shown is never taken back', () => {
	const kept = beltFor(320, 3, 0, 1);
	assert.deepEqual([kept.now.name, kept.next.name, kept.xpPart], ['Yellow belt', 'Orange belt', 0]);
});

test('black and the dans also ask for the big goals, the coloured belts never do', () => {
	assert.equal(beltFor(11340, 189).now.name, 'Brown belt');
	assert.equal(beltFor(15120, 252, 8999).now.name, 'Brown belt');
	assert.equal(beltAsk(beltFor(15120, 252, 1240)), '7,760 followers');
	assert.equal(beltAsk(beltFor(14120, 251, 0)), '1,000 XP, 1 post and 9,000 followers');
	assert.equal(beltFor(0, 0, 50000).now.name, 'White belt');
	assert.deepEqual([bigGoalFor(0)?.goal, bigGoalFor(9000)?.goal, bigGoalFor(9000)?.belt, bigGoalFor(999_000)], [9000, 27000, 'Black belt, 2nd dan', null]);
	assert.deepEqual([bestCount({}), bestCount({ '2027-01-01': 1300, '2027-01-08': 1240 })], [0, 1300]);
});

test('trees count days that reach the goal, dragons count full weeks', () => {
	assert.equal(treesOf([{ day: '2027-01-04', xp: 20 }, { day: '2027-01-04', xp: 10 }, { day: '2027-01-05', xp: 26 }]), 1);
	const journal = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-10'];
	const posts = ['2027-01-04', '2027-01-04', '2027-01-08'];
	assert.equal(dragonsOf(posts, ['2027-01-10', '2027-01-10'], journal), 1);
	assert.equal(dragonsOf(posts, ['2027-01-11'], journal), 0);
	assert.equal(dragonsOf(posts, ['2027-01-10'], journal.slice(1)), 0);
});

test('achievements climb three levels and the best streak is kept', () => {
	assert.equal(longestStreak(['2027-01-01', '2026-12-31', '2026-12-30', '2026-12-20']), 3);
	const zero = { posts: 0, letters: 0, journal: 0, crumbs: 0, tasks: 0, decisions: 0, quests: 0, best: 0, checkpoints: 0 };
	const posts = (n: number) => badgesFor({ ...zero, posts: n }).find((b) => b.key === 'posts')!;
	assert.deepEqual([posts(0).level, posts(0).next, posts(25).level, posts(100).level, posts(100).next], [0, 1, 2, 3, null]);
});
