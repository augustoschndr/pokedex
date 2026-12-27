import assert from 'node:assert/strict';
import { test } from 'node:test';
import { broughtLine, resultXp, weekReview } from '../src/lib/learn/results.ts';

const post = (id: number, clients: number, convos: number, replies: number) => ({ id, brought: { clients, convos, replies } });

test('XP pays for value: an honest zero still pays, replies pay nothing', () => {
	assert.equal(resultXp({ replies: 0, convos: 0, clients: 0 }), 10);
	assert.equal(resultXp({ replies: 40, convos: 0, clients: 0 }), 10);
	assert.equal(resultXp({ replies: 0, convos: 2, clients: 1 }), 80);
});

test('a client beats any number of conversations, and the bottom never repeats the top', () => {
	const r = weekReview([post(1, 0, 9, 50), post(2, 1, 0, 0), post(3, 0, 0, 0), post(4, 0, 1, 0), { id: 5, brought: null }]);
	assert.deepEqual(r.top.map((p) => p.id), [2, 1, 4]);
	assert.deepEqual(r.bottom.map((p) => p.id), [3]);
	assert.deepEqual(r.open.map((p) => p.id), [5]);
	assert.deepEqual(r.totals, { replies: 50, convos: 10, clients: 1 });
});

test('replies alone never make the top, a post that brought a client is never in the bottom', () => {
	const r = weekReview([post(1, 0, 0, 0), post(2, 0, 0, 3)]);
	assert.deepEqual(r.top, []);
	assert.deepEqual(r.bottom, []);
	const all = weekReview([post(1, 1, 0, 0), post(2, 1, 0, 0), post(3, 1, 0, 0), post(4, 1, 0, 0)]);
	assert.equal(all.top.length, 3);
	assert.deepEqual(all.bottom, []);
	assert.equal(broughtLine({ replies: 0, convos: 0, clients: 0 }), 'Nothing yet');
	assert.equal(broughtLine({ replies: 3, convos: 2, clients: 1 }), '1 client · 2 chats');
});
