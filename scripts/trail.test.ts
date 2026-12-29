import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameFrom, markedTab, record } from '../src/lib/trail.ts';

const store = new Map<string, string>();
const at = (step: number) => Object.assign(globalThis, { history: { state: { 'sveltekit:history': step } } });
Object.assign(globalThis, { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } });
const visit = (step: number, path: string) => {
	at(step);
	record(path);
};

test('Back knows the page you came from, and the menu keeps its tab', () => {
	visit(1, '/today');
	assert.equal(cameFrom(), null);
	visit(2, '/plan/story');
	assert.equal(cameFrom(), '/today');
	assert.equal(markedTab('/plan/story'), '/today');
	visit(3, '/you/task');
	assert.equal(cameFrom(), '/plan/story');
	assert.equal(markedTab('/you/task'), '/today');
	// Going back and then somewhere new forgets the steps that were ahead.
	visit(2, '/roadmap');
	at(4);
	assert.equal(cameFrom(), null);
	visit(3, '/roadmap/one');
	assert.equal(markedTab('/roadmap/one'), '/roadmap');
	assert.equal(markedTab('/decisions'), '/you');
});

test('a finished form is not a place to go back to', () => {
	visit(4, '/you/new');
	visit(5, '/you/task');
	assert.equal(cameFrom(), null);
});
