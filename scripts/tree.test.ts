import assert from 'node:assert/strict';
import { test } from 'node:test';
import { treeShape } from '../src/lib/learn/tree.ts';

test('every point grows the tree, and 25 is the whole one', () => {
	const sizes = (n: number) => { const t = treeShape(n); return [t.sprout.on ? t.sprout.scale : 9, t.trunk.x, t.trunk.y, t.crown.scale, t.crown.middle]; };
	assert.deepEqual([treeShape(0).sprout.on, treeShape(0).trunk.on, treeShape(0).crown.on], [false, false, false]);
	for (let n = 1; n <= 25; n++) {
		assert.notDeepEqual(treeShape(n), treeShape(n - 1), String(n));
		assert.ok(treeShape(n).sprout.on || treeShape(n).trunk.on, `something stands at ${n}`);
		if (n > 1) sizes(n).forEach((size, i) => assert.ok(size >= sizes(n - 1)[i], `${n}: nothing shrinks`));
	}
	const whole = treeShape(25);
	assert.deepEqual([whole.trunk.x, whole.trunk.y, whole.crown.scale, whole.crown.middle, whole.crown.drop], [1, 1, 1, 1, 0]);
	assert.deepEqual([treeShape(27), treeShape(3, true)], [whole, whole]);
});
