import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARTS, badgesFor, beltAsk, beltFor, beltOf, bestCount, cardId, dayResult, dragonsOf, fullFrom, longestStreak } from '../src/lib/learn/belt.ts';
import { BOARD_POINTS } from '../src/lib/learn/board.ts';

test('a belt needs the XP and the posts, and each one is a step longer', () => {
	assert.equal(beltFor(5000, 8).now.name, 'White belt');
	assert.equal(beltAsk(beltFor(5000, 8)), '1 post to Yellow belt');
	assert.equal(beltAsk(beltFor(90, 1)), '450 XP and 8 posts to Yellow belt');
	assert.equal(beltFor(540, 9).now.name, 'Yellow belt');
	assert.deepEqual([beltFor(1080, 9).xpPart, beltFor(1080, 9).postsPart], [0.5, 0]);
	assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((rank) => beltOf(rank).posts), [9, 27, 54, 90, 135, 189, 252]);
});

test('every goal is a multiple of 9', () => {
	for (const goal of [BOARD_POINTS, ...ARTS.map((a) => a.goal), ...Array.from({ length: 49 }, (_, i) => [beltOf(i).xp, beltOf(i).posts]).flat()]) assert.equal(goal % 9, 0, String(goal));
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

test('a tree takes the board, and one from before the board stays', () => {
	const none = new Set<string>();
	const items = Array.from({ length: 9 }, (_, i) => ({ id: `i${i}`, text: 'x', at: null, points: 3, auto: null }));
	const boards = [{ since: '2027-01-06', by_you: false, items }];
	const ticks = (n: number) => new Set(items.slice(0, n).map((i) => i.id));
	assert.equal(dayResult(boards, '2027-01-05', 27, none, new Set()).tree, true);
	assert.equal(dayResult(boards, '2027-01-05', 26, none, new Set()).tree, false);
	// XP earned on the first day no longer grows a tree, but one already grown when the list came stays.
	assert.equal(dayResult(boards, '2027-01-06', 27, none, new Set()).tree, false);
	const late = [{ ...boards[0], had_tree: true }];
	assert.deepEqual(['2027-01-06', '2027-01-07'].map((d) => dayResult(late, d, 27, none, new Set()).tree), [true, false]);
	assert.equal(dayResult(boards, '2027-01-07', 500, none, new Set()).tree, false);
	assert.deepEqual(dayResult(boards, '2027-01-07', 0, ticks(8), new Set()), { points: 24, tree: false, part: 24 / 27 });
	assert.equal(dayResult(boards, '2027-01-07', 0, ticks(9), new Set()).tree, true);
	// A list from before the three tasks never counts them. A new one does.
	const three = [{ ...boards[0], items: items.slice(0, 6), tasks: true as const }];
	assert.equal(dayResult(boards, '2027-01-07', 0, ticks(8), new Set(), 3).points, 24);
	assert.deepEqual([2, 3].map((n) => dayResult(three, '2027-01-07', 0, ticks(6), new Set(), n).points), [24, 27]);
});

test('a dragon asks for the whole week', () => {
	const from = (since: string) => fullFrom([{ since, items: [], by_you: false }]);
	assert.deepEqual([fullFrom([]), from('2027-01-04'), from('2027-01-05'), from('2027-01-10')], [null, '2027-01-04', '2027-01-11', '2027-01-11']);
	const days = (...n: number[]) => n.map((d) => `2027-01-${String(d).padStart(2, '0')}`);
	const full = { posts: days(4, 4, 8), letters: days(10, 10), journal: days(4, 5, 6, 7, 10), quests: days(4, 5, 5), trees: days(4, 5, 6, 7, 8, 9) };
	assert.equal(dragonsOf(full, '2027-01-04'), 1);
	for (const key of ['posts', 'journal', 'quests', 'trees'] as const) assert.equal(dragonsOf({ ...full, [key]: full[key].slice(1) }, '2027-01-04'), 0, key);
	assert.equal(dragonsOf({ ...full, letters: days(11) }, '2027-01-04'), 0);
	// A week before the board never asked for trees or quests.
	assert.equal(dragonsOf({ ...full, trees: [], quests: [] }, '2027-01-11'), 1);
	assert.equal(dragonsOf({ ...full, trees: [], quests: [] }, null), 1);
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
