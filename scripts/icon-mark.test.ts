import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const shapes = [
	'<circle cx="64" cy="62" r="43" fill="url(#pk-ring)"/>',
	'<circle cx="64" cy="62" r="24" fill="url(#pk-glass)"/>',
	'<polygon class="pk-iris" points="66.7,51.85 74.14,59.26 71.44,69.41 61.3,72.15 53.86,64.74 56.56,54.59" fill="url(#pk-iris)"/>',
	'<circle cx="103" cy="24" r="5.5" fill="#fff"/>',
	'<stop offset="0" stop-color="#3a5cf0"/>'
];

test('the splash mark matches the icon source', () => {
	const svg = fs.readFileSync('src/lib/brand/icons/icon.svg', 'utf8');
	const dark = fs.readFileSync('src/lib/brand/icons/icon-dark.svg', 'utf8');
	const boot = fs.readFileSync('src/app.html', 'utf8');
	for (const shape of shapes) {
		assert.ok(svg.includes(shape), shape);
		assert.ok(dark.includes(shape), shape);
		assert.ok(boot.includes(shape), shape);
	}
});
