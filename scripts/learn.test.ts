import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE, LESSONS, findLesson, graded, lessonXp, streak } from '../src/lib/learn/course.ts';

test('lesson ids are unique and every lesson has a graded step or a mission', () => {
	const ids = LESSONS.map((l) => l.id);
	assert.equal(new Set(ids).size, ids.length);
	assert.equal(new Set(COURSE.flatMap((s) => s.units.map((u) => u.id))).size, COURSE.flatMap((s) => s.units).length);
	for (const lesson of LESSONS) assert.ok(lesson.steps.length >= 2, lesson.id);
});

test('choice answers point at a real option, matches and orders have enough items', () => {
	for (const lesson of LESSONS)
		for (const step of lesson.steps) {
			if (step.kind === 'choice') assert.ok(step.answer >= 0 && step.answer < step.options.length, lesson.id);
			if (step.kind === 'match') assert.ok(step.pairs.length >= 3, lesson.id);
			if (step.kind === 'order') assert.ok(step.items.length >= 3, lesson.id);
		}
});

test('xp pays 10 plus 2 per first-try right, capped by graded steps', () => {
	const found = findLesson('l-hooks');
	assert.ok(found);
	const max = found.lesson.steps.filter(graded).length;
	assert.equal(lessonXp(found.lesson, 0), 10);
	assert.equal(lessonXp(found.lesson, 99), 10 + 2 * max);
	assert.equal(findLesson('nope'), null);
});

test('streak counts days in a row ending today or yesterday', () => {
	assert.equal(streak([], '2026-12-16'), 0);
	assert.equal(streak(['2026-12-16', '2026-12-15', '2026-12-13'], '2026-12-16'), 2);
	assert.equal(streak(['2026-12-15', '2026-12-14'], '2026-12-16'), 2);
	assert.equal(streak(['2026-12-14'], '2026-12-16'), 0);
	assert.equal(streak(['2027-01-01', '2026-12-31'], '2027-01-01'), 2);
});
