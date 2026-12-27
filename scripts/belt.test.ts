import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARTS, badgesFor, beltAsk, beltFor, beltOf, bestCount, cardId, DAY_GOAL, dragonsOf, longestStreak, treesOf } from '../src/lib/learn/belt.ts';
import { WEEK_GOAL } from '../src/lib/learn/course.ts';

test('a belt needs the XP and the posts, and each one is a step longer', () => {
	assert.equal(beltFor(5000, 8).now.name, 'White belt');
	assert.equal(beltAsk(beltFor(5000, 8)), '1 post to Yellow belt');
	assert.equal(beltAsk(beltFor(90, 1)), '450 XP and 8 posts to Yellow belt');
	assert.equal(beltFor(540, 9).now.name, 'Yellow belt');
	assert.deepEqual([beltFor(1080, 9).xpPart, beltFor(1080, 9).postsPart], [0.5, 0]);
	assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((rank) => beltOf(rank).posts), [9, 27, 54, 90, 135, 189, 252]);
});

test('every goal is a multiple of 9', () => {
	for (const goal of [DAY_GOAL, WEEK_GOAL, ...ARTS.map((a) => a.goal), ...Array.from({ length: 49 }, (_, i) => [beltOf(i).xp, beltOf(i).posts]).flat()]) assert.equal(goal % 9, 0, String(goal));
});

test('a belt already shown is never taken back', () => {
	const kept = beltFor(320, 3, 0, 1);
	assert.deepEqual([kept.now.name, kept.next.name, kept.xpPart], ['Yellow belt', 'Orange belt', 0]);
});

test('only black asks for followers, and then a new art starts', () => {
	assert.equal(beltFor(0, 0, 50000).now.name, 'White belt');
	assert.equal(beltFor(15120, 252, 8999).now.name, 'Brown belt');
	assert.equal(beltAsk(beltFor(15120, 252, 1240)), '7,760 followers to Black belt');
	assert.equal(beltAsk(beltFor(14120, 251, 0)), '1,000 XP, 1 post and 9,000 followers to Black belt');
	const black = beltFor(15120, 252, 9000);
	assert.deepEqual([black.now.black, black.now.art, black.next.art, beltAsk(black)], [true, 0, 1, '540 XP and 9 posts to Yellow belt in Tahtib']);
	assert.deepEqual([beltOf(8).name, beltOf(8).posts, beltOf(14).posts, beltOf(14).followers], ['Yellow belt', 261, 504, 18000]);
	assert.deepEqual([beltOf(49).art, beltOf(49).followers], [6, 999000]);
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

test('every belt has a card with its three pictures and a stage name', () => {
	const stages = JSON.parse(readFileSync('src/lib/learn/stages.json', 'utf8'));
	assert.deepEqual([cardId(beltOf(0)), cardId(beltOf(7)), cardId(beltOf(8)), cardId(beltOf(49))], ['11', '18', '22', '78']);
	for (let art = 0; art < ARTS.length; art++) for (let step = 0; step < 8; step++) {
		assert.equal(stages[art][step].length, 2);
		for (const part of ['bg', 'char', 'frame']) assert.ok(existsSync(`static/cards/${cardId({ art, step })}-${part}.webp`), `${art} ${step} ${part}`);
	}
});
