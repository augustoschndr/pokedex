import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import {
	ICON_REV,
	MANIFEST_CACHE,
	NO_STORE,
	ROOT_TOUCH_CACHE,
	VERSIONED_CACHE,
	appleTouchHref,
	isPublicIconPath,
	manifestHref,
	uncachedDocument,
	versionedIcon
} from '../src/lib/icons.ts';

test('icon urls carry the revision and the root probes stay public', () => {
	assert.equal(ICON_REV, 'v5');
	assert.equal(appleTouchHref, '/icons/apple-touch-icon-v5.png');
	assert.equal(versionedIcon('icon-192.png'), '/icons/icon-192-v5.png');
	assert.equal(versionedIcon('favicon-32-dark.png'), '/icons/favicon-32-dark-v5.png');
	assert.equal(manifestHref, '/manifest.webmanifest?v=v5');
	assert.equal(isPublicIconPath('/apple-touch-icon.png'), true);
	assert.equal(isPublicIconPath('/apple-touch-icon-precomposed.png'), true);
	assert.equal(isPublicIconPath('/icons/icon-512-v5.png'), true);
	assert.equal(isPublicIconPath('/today'), false);
	assert.match(VERSIONED_CACHE, /immutable/);
	assert.match(ROOT_TOUCH_CACHE, /max-age=300/);
	assert.equal(MANIFEST_CACHE, NO_STORE);
	assert.equal(uncachedDocument('/service-worker.js', 'application/javascript'), true);
	assert.equal(uncachedDocument('/manifest.webmanifest', null), true);
	assert.equal(uncachedDocument('/today', 'text/html; charset=utf-8'), true);
	assert.equal(uncachedDocument('/_app/immutable/chunks/app.js', 'text/javascript'), false);
	assert.equal(uncachedDocument('/icons/icon-192-v5.png', 'image/png'), false);
});

test('committed touch icon is a 180px png outside the static directory', () => {
	const png = fs.readFileSync('src/lib/brand/icons/apple-touch-icon.png');
	assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
	assert.equal(png.readUInt32BE(16), 180);
	assert.equal(png.readUInt32BE(20), 180);
	assert.equal(fs.existsSync('static/icons/apple-touch-icon.png'), false);
	assert.equal(fs.existsSync('static/apple-touch-icon.png'), false);
});

test('the service worker does not cache-first icons and names the new artwork', () => {
	const worker = fs.readFileSync('src/lib/pwa/service-worker.js', 'utf8');
	assert.match(worker, /const CACHE = 'pokedex-v14'/);
	assert.match(worker, /const immutable = url\.pathname\.startsWith\('\/_app\/immutable\/'\);/);
	// A 404 the browser remembers from a deploy must not come back as a build file.
	assert.match(worker, /fetch\(event\.request, \{ cache: 'reload' \}\)/);
	assert.match(worker, /pathname\.startsWith\('\/icons\/'\)/);
	assert.match(worker, /pathname === '\/apple-touch-icon\.png'/);
	assert.match(worker, /pathname === '\/manifest\.webmanifest'/);
	assert.match(worker, new RegExp(`/icons/icon-192-${ICON_REV}\\.png`));
	assert.doesNotMatch(worker, /\/icons\/icon-192\.png/);
	assert.doesNotMatch(worker, /startsWith\('\/icons\/'\)[\s\S]{0,40}immutable/);
});

test('the shell head no longer points at the unversioned touch icon', () => {
	const html = fs.readFileSync('src/app.html', 'utf8');
	const layout = fs.readFileSync('src/routes/+layout.svelte', 'utf8');
	assert.doesNotMatch(html, /apple-touch-icon/);
	assert.doesNotMatch(html, /rel="manifest"/);
	assert.match(layout, /appleTouchHref/);
	assert.match(layout, /manifestHref/);
});
