import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NEXT_STEPS, kindOf, phaseOn, COURSE, LESSONS, assemble, findLesson, graded, lessonXp, slotsOf, streak } from '../src/lib/learn/course.ts';

test('ids are unique and every quest ships a piece', () => {
	const ids = LESSONS.map((l) => l.id);
	assert.equal(new Set(ids).size, ids.length);
	const units = COURSE.flatMap((s) => s.units);
	assert.equal(new Set(units.map((u) => u.id)).size, units.length);
	for (const lesson of LESSONS) {
		const ships = lesson.steps.filter((s) => s.kind === 'ship');
		assert.equal(ships.length, 1, `${lesson.id} ships once`);
		const slots = slotsOf(lesson);
		assert.equal(new Set(slots).size, slots.length, `${lesson.id} slots unique`);
		const used = [...(ships[0] as { template: string }).template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
		assert.deepEqual([...new Set(used)].sort(), [...slots].sort(), `${lesson.id} template uses every slot`);
	}
});

test('choices point at real options, matches have unique sides, orders have enough items', () => {
	for (const lesson of LESSONS)
		for (const step of lesson.steps) {
			if (step.kind === 'choice') assert.ok(step.answer >= 0 && step.answer < step.options.length, lesson.id);
			if (step.kind === 'match') {
				assert.ok(step.pairs.length >= 3, lesson.id);
				assert.equal(new Set(step.pairs.map((p) => p[0])).size, step.pairs.length, lesson.id);
				assert.equal(new Set(step.pairs.map((p) => p[1])).size, step.pairs.length, lesson.id);
			}
			if (step.kind === 'order') assert.equal(new Set(step.items).size, step.items.length, lesson.id);
		}
});

test('assemble fills slots and falls back to the example', () => {
	const found = findLesson('q-dica');
	assert.ok(found);
	const text = assemble(found.lesson, { tip: 'Corretor, responda em 5 minutos.', why: '  ' });
	assert.ok(text.startsWith('Corretor, responda em 5 minutos.'));
	assert.ok(text.includes('Quem compra uma casa compra o bairro primeiro'));
	assert.ok(!text.includes('{'));
});

test('xp pays 10 plus 2 per first-try right, capped by graded steps', () => {
	const found = findLesson('q-origin');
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

test('every quest has something real to watch first', () => {
	for (const lesson of LESSONS) {
		assert.ok(lesson.watch.length > 0, lesson.id);
		for (const w of lesson.watch) {
			assert.match(w.url, /^https:\/\/(www\.youtube\.com\/watch\?v=[\w-]{11}|levels\.io\/)/, w.url);
			assert.ok(w.title && w.by && w.steal, lesson.id);
		}
	}
});

test('each format knows what comes after the draft', () => {
	const kinds = Object.fromEntries(LESSONS.map((l) => [l.id, kindOf(l)]));
	assert.equal(kinds['q-origin'], 'film');
	assert.equal(kinds['q-letter'], 'letter');
	assert.equal(kinds['q-checkpoint'], 'thread');
	for (const l of LESSONS) assert.ok(NEXT_STEPS[kindOf(l)].length > 0, l.id);
});

test('the calendar finds the phase, its deadline and the week', () => {
	assert.deepEqual([phaseOn('2026-12-21').week, phaseOn('2026-12-21').section?.id, phaseOn('2026-12-21').daysLeft], [0, 's1', 14]);
	assert.equal(phaseOn('2027-01-05').section?.id, 's2');
	assert.equal(phaseOn('2027-03-29').section?.id, 's5');
	assert.equal(phaseOn('2027-03-29').daysLeft, 0);
	assert.equal(phaseOn('2027-04-05').section, null);
	assert.equal(phaseOn('2027-04-05').week, 13);
	assert.deepEqual([phaseOn('2026-12-28').week, phaseOn('2027-01-05').week, phaseOn('2027-03-16').week, phaseOn('2027-03-29').week], [0, 1, 11, 12]);
});

test('every quest says which account and language it goes to', () => {
	for (const lesson of LESSONS) assert.ok(lesson.where.length > 5, lesson.id);
});
