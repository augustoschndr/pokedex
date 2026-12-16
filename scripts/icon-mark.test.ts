import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const shapes = [
	'<rect x="27" y="18" width="74" height="86" rx="13" fill="url(#pk-cover)"/>',
	'<circle cx="62" cy="45" r="14" fill="url(#pk-glass)"/>',
	'<path d="M42 68 H72 V80 H101" fill="none" stroke="#c9d4ff" stroke-width="2.6" stroke-linejoin="round"/>',
	'<circle class="pk-led" cx="82" cy="33" r="2.8" fill="#2443c9"/>',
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
