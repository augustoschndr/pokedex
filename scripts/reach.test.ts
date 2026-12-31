import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advice, ceiling, RANGES, reach, spans, type Seen } from '../src/lib/reach.ts';

const TODAY = '2026-12-31';
const NOW = Date.parse('2026-12-31T15:00:00Z');
let n = 0;
const post = (platform: Seen['platform'], day: string, views: number | null, kind: Seen['kind'] = 'video', account = '@me'): Seen => ({ platform, id: String(++n), account, kind, text: '', day, at: Date.parse(`${day}T12:00:00Z`), views, likes: 3, replies: 1 });
const many = (count: number, make: (i: number) => Seen) => Array.from({ length: count }, (_, i) => make(i));

test('columns end today, touch each other and never overlap', () => {
	for (const range of RANGES) {
		const list = spans(range, TODAY);
		assert.equal(list.length, { day: 30, week: 13, month: 12 }[range.unit]);
		assert.equal(list.at(-1)!.to, TODAY);
		for (let i = 1; i < list.length; i++) assert.equal(Date.parse(list[i].from) - Date.parse(list[i - 1].to), 86_400_000);
	}
	assert.deepEqual([spans(RANGES[2], '2026-03-31')[0].from, spans(RANGES[2], '2026-03-31')[0].name], ['2025-04-01', 'Apr 2025']);
});

test('views and posts add up across channels, and one account can stand alone', () => {
	const all = [post('instagram', '2026-12-10', 500), post('x', '2026-12-10', 20, 'text'), post('x', '2026-12-30', null, 'text'), post('x', '2026-01-02', 9)];
	const both = reach(all, RANGES[0], TODAY, NOW);
	assert.deepEqual([both.posts, both.count], [3, 520]);
	assert.equal(both.columns.reduce((sum, c) => sum + c.count, 0), 520);
	assert.deepEqual(both.channels.map((c) => [c.platform, c.posts, c.count]), [['instagram', 1, 500], ['x', 2, 20]]);
	const one = reach(all, RANGES[0], TODAY, NOW, { on: ['x:@me'] });
	assert.deepEqual([one.posts, one.count, one.channels.length], [2, 20, 2]);
	const two = reach([...all, post('youtube', '2026-12-10', 7)], RANGES[0], TODAY, NOW, { on: ['x:@me', 'instagram:@me'], by: 'likes' });
	assert.deepEqual([two.posts, two.count, two.totals.map((t) => t.count), two.channels.length], [3, 9, [520, 9, 3], 3]);
	const texts = reach(all, RANGES[0], TODAY, NOW, { kind: 'text' });
	assert.deepEqual([texts.posts, texts.count, texts.since.length], [2, 20, 1], 'a format does not change how far back is known');
	assert.deepEqual(reach([], RANGES[1], TODAY, NOW).top, []);
});

test('the time before is compared only when every channel was read back then', () => {
	const all = [post('x', '2026-12-10', 300), post('x', '2026-11-10', 100)];
	assert.equal(reach(all, RANGES[0], TODAY, NOW).countChange, null);
	assert.equal(reach([...all, post('x', '2026-09-10', 1)], RANGES[0], TODAY, NOW).countChange, 200);
	assert.equal(reach([...all, post('x', '2026-09-10', 1), post('instagram', '2026-12-01', 5)], RANGES[0], TODAY, NOW).countChange, null);
});

test('formats need three posts, and a post of today does not count as typical', () => {
	const all = [...many(3, (i) => post('instagram', `2026-12-1${i}`, 100 * (i + 1))), ...many(2, () => post('instagram', '2026-12-12', 9000, 'carousel')), post('instagram', TODAY, 0)];
	const [only, ...rest] = reach(all, RANGES[0], TODAY, NOW).formats;
	assert.deepEqual([only.kind, only.typical, only.posts, only.last, rest.length], ['video', 200, 4, TODAY, 0]);
});

test('advice points at the strongest channel and says where the posts go instead', () => {
	const x = many(6, (i) => post('x', `2026-12-1${i}`, 20, 'text'));
	const ig = many(5, (i) => post('instagram', `2026-10-1${i}`, 600));
	const gap = advice([...x, ...ig], TODAY, NOW)!;
	assert.deepEqual([gap.platform, gap.title, gap.body], ['instagram', 'One Instagram post gets the views of 30 on X', 'In the last 30 days you posted 6 times on X and not once on Instagram.']);
	assert.equal(advice(x, TODAY, NOW), null, 'one channel is nothing to compare');
	assert.match(advice([...many(5, (i) => post('x', `2026-10-1${i}`, 20)), ...ig], TODAY, NOW)!.body, /Nothing went out/);
	assert.equal(advice([...x, ...many(5, (i) => post('youtube', `2026-10-1${i}`, 20))], TODAY, NOW), null, 'a tie says nothing');
	assert.match(advice([...many(5, (i) => post('x', `2026-10-1${i}`, 0)), ...ig], TODAY, NOW)!.title, /more views a post than X/, 'nothing can be a number of times zero');
});

test('views a platform did not give are unknown, and so is the time before the first known post', () => {
	const got = reach(many(5, () => post('instagram', '2026-12-20', null)), RANGES[0], TODAY, NOW);
	assert.deepEqual([got.count, got.channels[0].count, got.typical], [null, null, null]);
	assert.deepEqual([got.columns[0].unknown, got.columns.at(-1)!.unknown, got.since], [true, false, [{ key: 'instagram:@me', day: '2026-12-20' }]]);
});

test('the axis ends on a round number', () => assert.deepEqual([0, 1, 3, 5, 100, 101, 4200, 9000, 11000].map(ceiling), [2, 2, 4, 6, 100, 120, 5000, 10000, 12000]));
