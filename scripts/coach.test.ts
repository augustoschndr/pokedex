import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eveningNote, morningNote, slotAt, type CoachInput } from '../src/lib/learn/coach.ts';
import { LESSONS } from '../src/lib/learn/course.ts';

const base: CoachInput = { today: '2027-01-06', focus: null, ready: [], next: LESSONS[0].id, week: { posts: 1 }, journaledToday: false, streak: 3 };

test('the morning note picks the brief, then a waiting piece, then the next quest', () => {
	const focus = { title: 'Film the desk tour', prep: 'First: clear the desk.', href: '/week/a' };
	const ready = [{ id: LESSONS[0].id, title: 'Origin reel', where: 'English · Instagram' }];
	assert.equal(morningNote({ ...base, focus, ready }).url, '/week/a');
	assert.deepEqual([morningNote({ ...base, ready }).lead, morningNote({ ...base, ready }).title], ['Post today', 'Origin reel']);
	const quest = morningNote(base);
	assert.equal(quest.url, `/learn/${LESSONS[0].id}`);
	assert.match(quest.body, /1 of \d posts this week/);
	assert.equal(morningNote({ ...base, next: null }).url, '/learn');
});

test('the evening note stays quiet once the journal is written', () => {
	assert.equal(eveningNote({ ...base, journaledToday: true }), null);
	assert.match(eveningNote(base)!.body, /3-day streak/);
});

test('nudges only go out in their windows', () => {
	assert.deepEqual([7, 8, 10, 11, 15, 20, 21, 22].map(slotAt), [null, 'morning', 'morning', null, null, 'evening', 'evening', null]);
});
