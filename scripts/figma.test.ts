import assert from 'node:assert/strict';
import test from 'node:test';
import { figmaUrl, readFigmaLink, slidesAt, type FigmaNode } from '../src/lib/figma.ts';

const FILE = '7crCDHpULZ0nzYuPgkZzS2';
const frame = (id: string, x: number, y = -5693, height = 1350, more: Partial<FigmaNode> = {}): FigmaNode => ({ id, type: 'FRAME', absoluteBoundingBox: { x, y, width: 1080, height }, ...more });

test('a link to a slide is read, anything else is not', () => {
	assert.deepEqual(readFigmaLink(`https://www.figma.com/design/${FILE}/augustoschneider.com?node-id=1949-2&t=q`), { file: FILE, node: '1949:2' });
	assert.deepEqual(readFigmaLink(`https://www.figma.com/design/${FILE}/branch/abcdefghijkl/y?node-id=1-2`), { file: 'abcdefghijkl', node: '1:2' });
	for (const no of ['', 'x', `https://www.figma.com/design/${FILE}/x`, `https://figma.com.evil.test/design/${FILE}?node-id=1-2`, `http://www.figma.com/design/${FILE}?node-id=1-2`]) assert.equal(readFigmaLink(no), null);
	const spot = { file: FILE, node: '1949:2' };
	assert.deepEqual(readFigmaLink(figmaUrl(spot)), spot);
});

test('a slide brings the ones beside it, and not the carousel next door', () => {
	// As on the real page: an older carousel ends 718 to the left, with taller slides, and another row is far above.
	const page = (...more: FigmaNode[]): FigmaNode => ({ id: '0:0', type: 'DOCUMENT', children: [{ id: '28:2', type: 'CANVAS', children: [frame('4', -20452), frame('2', -22700), frame('old', -24498, -5693, 1440), frame('3', -21576), frame('same', -24498 + 100), frame('up', -22700, -12061), ...more] }] });
	assert.deepEqual(slidesAt(page(), '3'), ['2', '3', '4']);
	assert.deepEqual(slidesAt(page(frame('5', -19328)), '2'), ['2', '3', '4', '5'], 'a slide you add comes along');
	assert.deepEqual(slidesAt(page(frame('5', -19328, -5693, 1350, { visible: false })), '2'), ['2', '3', '4']);
	assert.equal(slidesAt(page(), 'gone'), null);
	assert.deepEqual(slidesAt(page({ id: 't', type: 'TEXT' }), 't'), []);
	const inner = (id: string, x: number, width = 900, height = 300): FigmaNode => ({ id, type: 'FRAME', absoluteBoundingBox: { x, y: -5600, width, height } });
	assert.deepEqual(slidesAt(page(frame('5', -19328, -5693, 1350, { children: [inner('in', -19300)] })), 'in'), ['2', '3', '4', '5'], 'a link to something inside a slide is that slide');
	const wide = (id: string, width: number, height: number, ...children: FigmaNode[]): FigmaNode => ({ id, type: 'FRAME', absoluteBoundingBox: { x: 9000, y: 0, width, height }, children });
	const kids = [inner('k2', 10124, 1080, 1350), inner('k1', 9000, 1080, 1350)];
	assert.deepEqual(slidesAt(page(wide('w', 2204, 1350, ...kids)), 'k2'), ['k1', 'k2'], 'one frame around all the slides');
	assert.deepEqual(slidesAt(page(wide('w', 1080, 1350, inner('l', 9000, 500, 1200), inner('r', 9520, 500, 1200))), 'l'), ['w'], 'two columns are one slide');
	assert.deepEqual(slidesAt(page({ id: 's', type: 'SECTION', children: [frame('b', 1124, 0), frame('c', 0, 1400), frame('a', 0, 0)] }), 's'), ['a', 'b', 'c']);
});
