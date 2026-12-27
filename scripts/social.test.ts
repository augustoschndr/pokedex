import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasLink, planPost, readPostLink, samePost, sameText, threadReplies, xCost, xLength } from '../src/lib/social.ts';

test('X length: links are 23, emoji 2, plain letters 1', () => {
	assert.equal(xLength('hello'), 5);
	assert.equal(xLength('see https://example.com/a/very/long/path?x=1'), 27);
	assert.equal(xLength('at untitledfolderr.co now'), 3 + 23 + 4);
	assert.equal(xLength('🐉👩‍💻🇧🇷'), 6);
	assert.equal(xLength('ação “x” 1'), 10);
	assert.equal(xLength('日本'), 4);
});

test('a bare domain costs as a link, a sentence end does not', () => {
	assert.ok(hasLink('Go to pokedex.folderr.co.'));
	assert.ok(!hasLink('It works.Commit it'));
	assert.ok(!hasLink('version 2.0 of it'));
	assert.ok(!hasLink('mail me at a@b.com'));
	assert.equal(xCost(['a', 'b', 'reate.app']).toFixed(3), '0.230');
});

test('the plan says what goes out and what blocks it', () => {
	const long = planPost('X', [{ text: 'a'.repeat(281), media: [] }]);
	assert.equal(long?.problems.length, 1);
	assert.equal(planPost('X', [{ text: 'a'.repeat(281), media: [] }], true)?.problems.length, 0);
	assert.equal(planPost('X', [{ text: 'a', media: ['a.mp4', 'b.png'] }])?.problems.length, 1);
	const reel = [{ label: 'Script', text: 'Say it', media: [] }, { label: 'Caption', text: 'The caption', media: ['own.mov'] }];
	assert.deepEqual(planPost('Instagram', reel)?.parts, [{ text: 'The caption', media: ['own.mov'] }]);
	assert.equal(planPost('Instagram', [{ label: 'Caption', text: 'c', media: [] }])?.needsMedia, true);
	assert.equal(planPost('Instagram', [{ label: 'Script', text: 's', media: [] }, { label: 'Slides', text: 's', media: [] }]), null);
	assert.equal(planPost('YouTube', reel), null);
	assert.equal(planPost(null, reel), null);
});

test('a published post finds its logged text', () => {
	const log = 'I sold my things & left, with one bag. See untitledfolderr.co\n\nSecond post';
	assert.ok(sameText(log, 'I sold my things &amp; left, with one bag. See https://t.co/abc https://t.co/pic'));
	assert.ok(!sameText(log, 'Something else entirely, on another day'));
	assert.ok(!sameText(log, 'I sold my'));
	assert.ok(!sameText(log, 'https://t.co/abc'));
});

test('links read into ids', () => {
	assert.deepEqual(readPostLink('https://x.com/a/status/123?s=20'), { platform: 'x', key: '123' });
	assert.deepEqual(readPostLink('https://www.instagram.com/reel/DAb_1-x/?igsh=1'), { platform: 'instagram', key: 'DAb_1-x' });
	assert.deepEqual(readPostLink('https://youtube.com/shorts/abcdefghijk'), { platform: 'youtube', key: 'abcdefghijk' });
	assert.deepEqual(readPostLink('https://www.youtube.com/watch?v=abcdefghijk&t=1'), { platform: 'youtube', key: 'abcdefghijk' });
	assert.equal(readPostLink('https://example.com/status/1'), null);
	assert.equal(readPostLink('nope'), null);
});

test('your own thread does not count as replies', () => {
	const post = (id: string, metrics: number, replyToMe: boolean, conversation = '1') => ({ id, text: '', metrics, conversation, replyToMe, isReply: id !== '1' });
	// 1 <- 2 <- 3 is the thread; two people answered 1, one answered 3, and 9 is my answer to one of them.
	assert.equal(threadReplies('1', [post('1', 3, false), post('2', 1, true), post('3', 1, true), post('9', 0, false), post('50', 7, false, '50')]), 3);
	assert.equal(threadReplies('1', []), 0);
});

test('the post being sent is recognised word for word, however short', () => {
	assert.ok(samePost('New: untitledfolderr.co', 'New: https://t.co/abc'));
	assert.ok(samePost('New: untitledfolderr.co', 'New: https://t.co/abc https://t.co/pic'));
	assert.ok(samePost('You & me', 'You &amp; me'));
	assert.ok(samePost('One\n\ntwo 🐉', 'One\n\ntwo 🐉 https://t.co/pic'));
	assert.ok(!samePost('You & me', 'You &amp; me too'));
	assert.ok(!samePost('Day 1 of the trip', 'Day 2 of the trip'));
});

test('help pictures on a script never go out, and your own files win', () => {
	const posts = [{ label: 'Script', text: 's', media: ['ref.png'] }, { label: 'Caption', text: 'c', media: ['cover.png'] }];
	assert.deepEqual(planPost('Instagram', posts)?.parts[0].media, ['cover.png']);
	assert.deepEqual(planPost('Instagram', [posts[0], { ...posts[1], media: ['cover.png', 'own-1.mov'] }])?.parts[0].media, ['own-1.mov']);
	assert.equal(planPost('Instagram', [posts[0], { ...posts[1], media: [] }])?.needsMedia, true);
});
