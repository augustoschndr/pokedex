import assert from 'node:assert/strict';
import { test } from 'node:test';
import { badgesFor, beltAsk, beltFor, beltOf, bestCount, bigGoalFor, dragonsOf, longestStreak, treesOf } from '../src/lib/learn/belt.ts';

test('a belt needs the XP and the posts, and the ladder never ends', () => {
	assert.equal(beltFor(0, 0).now.name, 'White belt');
	assert.equal(beltFor(5000, 2).now.name, 'White belt');
	assert.equal(beltAsk(beltFor(5000, 2)), '1 post');
	assert.equal(beltAsk(beltFor(90, 1)), '210 XP and 2 posts');
	assert.equal(beltFor(300, 3).now.name, 'Yellow belt');
	assert.deepEqual([beltFor(600, 3).xpPart, beltFor(600, 3).postsPart], [0.5, 0]);
	assert.equal(beltFor(12000, 150, 9000).now.dan, 1);
	assert.equal(beltFor(16000, 200, 45000).now.name, 'Black belt, 2nd dan');
	assert.equal(beltOf(17).name, 'Black belt, 11th dan');
});

test('black and the dans also ask for the big goals, the coloured belts never do', () => {
	assert.equal(beltFor(8600, 100).now.name, 'Brown belt');
	assert.equal(beltFor(12000, 150, 8999).now.name, 'Brown belt');
	assert.equal(beltAsk(beltFor(12000, 150, 1240)), '7,760 followers');
	assert.equal(beltAsk(beltFor(11000, 149, 0)), '1,000 XP, 1 post and 9,000 followers');
	assert.equal(beltFor(0, 0, 50000).now.name, 'White belt');
	assert.deepEqual([bigGoalFor(0)?.goal, bigGoalFor(9000)?.goal, bigGoalFor(9000)?.belt, bigGoalFor(1_000_000)], [9000, 45000, 'Black belt, 2nd dan', null]);
	assert.deepEqual([bestCount({}), bestCount({ '2027-01-01': 1300, '2027-01-08': 1240 })], [0, 1300]);
});

test('trees count days that reach the goal, dragons count full weeks', () => {
	assert.equal(treesOf([{ day: '2027-01-04', xp: 20 }, { day: '2027-01-04', xp: 10 }, { day: '2027-01-05', xp: 29 }]), 1);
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
