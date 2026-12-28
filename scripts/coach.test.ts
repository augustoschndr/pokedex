import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eveningNote, morningNote, noteAt, openQuestion, slotAt, tail, type CoachInput } from '../src/lib/learn/coach.ts';
import { LESSONS } from '../src/lib/learn/course.ts';

const base: CoachInput = { today: '2027-01-06', focus: null, due: null, ready: [], next: LESSONS[0].id, week: { posts: 1, letters: 0 }, decided: [], hour: 9, journaledToday: false, streak: 3 };

test('the morning note picks the brief, then a waiting piece, then the next quest', () => {
	const focus = { title: 'Film the desk tour', prep: 'First: clear the desk.', href: '/week/a', waited: 0 };
	const ready = [{ id: LESSONS[0].id, title: 'Origin reel', where: 'English · Instagram' }];
	assert.equal(morningNote({ ...base, focus, ready }).url, '/week/a');
	assert.deepEqual([morningNote({ ...base, ready }).lead, morningNote({ ...base, ready }).title], ['Post today', 'Origin reel']);
	const due = { title: 'Checkpoint 1', where: 'Studio · X', href: '/roadmap/cp-1' };
	assert.equal(morningNote({ ...base, focus, due }).url, '/roadmap/cp-1');
	assert.match(morningNote({ ...base, focus, due }).body, /Then: Film the desk tour\./);
	const quest = morningNote(base);
	assert.equal(quest.url, `/learn/${LESSONS[0].id}`);
	assert.match(quest.body, /1 of \d posts this week/);
	assert.equal(morningNote({ ...base, next: null }).url, '/learn');
});

test('the part of the note Today leaves out is a whole piece of it', () => {
	const input = { ...base, today: '2026-12-30' };
	const note = morningNote(input).body;
	assert.ok(note.endsWith(tail(input)));
	assert.ok(note.replace(tail(input), '').trim());
	const question = openQuestion(input);
	assert.ok(question && note.includes(question));
	assert.equal(openQuestion({ ...input, decided: [`Decision: ${question}. I choose Monday`] }) === question, false);
});

test('the evening note stays quiet once the journal is written', () => {
	assert.equal(eveningNote({ ...base, journaledToday: true }), null);
	assert.match(eveningNote(base)!.body, /3-day streak/);
});

test('nudges only go out in their windows', () => {
	assert.deepEqual([7, 8, 10, 11, 15, 20, 21, 22].map(slotAt), [null, 'morning', 'morning', null, null, 'evening', 'evening', null]);
});

test('the note reads the week, the phase and the hour', () => {
	// Saturday with two posts missing and two days left.
	assert.match(morningNote({ ...base, today: '2027-01-09', week: { posts: 1, letters: 1 } }).body, /2 posts to go and 2 days left this week/);
	assert.match(morningNote({ ...base, week: { posts: 3, letters: 1 } }).body, /3 of 3 posts done this week/);
	// Thursday without a Letter: the Letter comes before a new quest, but never before a waiting piece.
	assert.equal(morningNote({ ...base, today: '2027-01-07' }).lead, "This week's Letter");
	assert.equal(morningNote({ ...base, today: '2027-01-07', week: { posts: 1, letters: 1 } }).lead, "Today's quest");
	// Last week of a phase: the first open decision is named, a settled one is not.
	const late = { ...base, today: '2027-01-02' };
	const body = morningNote(late).body;
	assert.match(body, /2 days left in this phase\. Still to decide: Which two days/);
	assert.match(morningNote({ ...late, decided: ['Decision: Which two days you shoot the origin film and the Abrasom reveal. I choose Jan 2'] }).body, /Still to decide: What Abrasom/);
	assert.match(morningNote({ ...base, today: '2027-01-04' }).body, /Last day of this phase/);
	// Before the 12 weeks start, the first quest leads even on a Saturday.
	assert.equal(morningNote({ ...base, today: '2026-12-19' }).lead, "Today's quest");
	const stale = { title: 'Film the desk tour', prep: 'First: clear the desk.', href: '/week/a', waited: 26 };
	assert.match(morningNote({ ...base, focus: stale }).body, /^It has waited 26 days\. First:/);
	assert.equal(noteAt({ ...base, hour: 21 }).lead, 'Journal');
	assert.equal(noteAt({ ...base, hour: 21, journaledToday: true }).lead, "Today's quest");
});

test('a deadline speaks up in its last week and when it is late', () => {
	const body = (due: string) => morningNote({ ...base, checkpoint: { title: 'First client', due } }).body;
	assert.doesNotMatch(body('2027-01-20'), /First client/);
	assert.match(body('2027-01-08'), /First client: 2 days left\./);
	assert.match(body('2027-01-05'), /First client: 1 day late\./);
});
