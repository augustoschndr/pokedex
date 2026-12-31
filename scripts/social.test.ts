import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasLink, planFor, planPost, reading, readPostLink, samePost, sameText, threadReplies, timesUsual, xCost, xLength } from '../src/lib/social.ts';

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

test('one piece goes to other platforms with its caption and files', () => {
	const five = [{ label: 'Caption', text: 'Brasília', media: ['1.jpg', '2.jpg', '3.jpg', '4.jpg'] }, { label: 'Slide 5', text: 'The last', media: ['5.jpg'] }];
	assert.equal(planFor('instagram', 'Instagram', five)?.parts[0].media.length, 5);
	const x = planFor('x', 'Instagram', five);
	assert.deepEqual([x?.parts[0].media.length, x?.problems.length, x?.note?.includes('first 4')], [4, 0, true]);
	assert.equal(planFor('youtube', 'Instagram', five), null);
	const thread = [{ text: 'One', media: ['a.mp4'] }, { text: 'Two', media: [] }];
	assert.deepEqual(planFor('instagram', 'X', thread)?.parts, [{ text: 'One\n\nTwo', media: ['a.mp4'] }]);
	assert.equal(planFor('x', 'X', thread, { text: 'ignored' })?.parts.length, 2);
	assert.deepEqual(planFor('tiktok', 'X', thread, { text: 'Mine' })?.parts, [{ text: 'Mine', media: ['a.mp4'] }]);
	assert.equal(planFor('instagram', 'X', [{ text: 'Only words', media: [] }])?.needsMedia, true);
	assert.equal(planFor('x', 'Instagram', five, { text: ' ' })?.problems.length, 1);
	assert.equal(planFor('x', 'YouTube', [{ label: 'Script', text: 's', media: [] }, { label: 'Notes', text: 'n', media: [] }]), null);
	const filmed = [{ label: 'Script', text: 's', media: ['ref.png', 'own-1.mp4'] }, { label: 'Notes', text: 'n', media: [] }];
	assert.deepEqual(planFor('youtube', 'YouTube', filmed)?.parts, [{ text: '', media: ['own-1.mp4'] }], 'the script is not the text, your video goes along');
	assert.deepEqual(planFor('instagram', 'YouTube', filmed, { text: 'Hi' })?.problems, []);
	assert.deepEqual(planFor('instagram', 'YouTube', filmed)?.problems, ['Write the text first.']);
	assert.ok(planFor('youtube', 'YouTube', [{ label: 'Script', text: 's', media: [] }, { label: 'Notes', text: 'n', media: [] }]));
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
	assert.deepEqual(readPostLink('https://www.tiktok.com/@baltha/video/7001?is_from_webapp=1'), { platform: 'tiktok', key: '7001' });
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

test('a song goes under one video on Instagram, nowhere else', () => {
	const song = { id: '5', title: 'S', artist: 'A', volume: 20, voice: 100 };
	const reel = [{ label: 'Caption', text: 'c', media: ['own-1.mp4'] }];
	assert.deepEqual(planFor('instagram', 'Instagram', reel, { song })?.parts[0].song, song);
	assert.equal(planFor('x', 'Instagram', reel, { song })?.parts[0].song, undefined);
	assert.equal(planFor('instagram', 'Instagram', [{ text: 'c', media: ['a.png', 'v.mp4'] }], { song })?.parts[0].song, undefined);
});

test('help pictures on a script never go out, and your own files win', () => {
	const posts = [{ label: 'Script', text: 's', media: ['ref.png'] }, { label: 'Caption', text: 'c', media: ['cover.png'] }];
	assert.deepEqual(planPost('Instagram', posts)?.parts[0].media, ['cover.png']);
	assert.deepEqual(planPost('Instagram', [posts[0], { ...posts[1], media: ['cover.png', 'own-1.mov'] }])?.parts[0].media, ['own-1.mov']);
	assert.equal(planPost('Instagram', [posts[0], { ...posts[1], media: [] }])?.needsMedia, true);
});

test('a post is measured against its own account, and only once there is a usual', () => {
	const now = Date.UTC(2026, 11, 27);
	const post = (account: string, kind: 'video' | 'picture', views: number | null, days: number, text = 'A post') => ({ platform: 'instagram' as const, account, kind, text, views, at: now - days * 86_400_000 });
	const big = [post('@big', 'video', 900, 3, 'The road\nmore'), post('@big', 'video', 300, 3), post('@big', 'video', 320, 3), post('@big', 'picture', 100, 4), post('@big', 'picture', 100, 5), post('@big', 'picture', 200, 6), post('@big', 'picture', null, 6), post('@big', 'video', 12, 0)];
	const small = [post('@small', 'picture', 5000, 12)];
	const all = timesUsual([...big, ...small], now);
	assert.equal(all[0].times, 3.6);
	assert.equal(all[6].times, null);
	assert.equal(all[7].times, null, 'too new to call');
	assert.equal(all[8].times, null, 'one post has no usual');
	assert.deepEqual(reading(all, now), ['“The road” reached 3.6 times your usual on Instagram.', 'On @big (Instagram), videos reach 3.2 times what pictures do.', 'Nothing new on @small (Instagram) for 12 days.']);
	assert.equal(reading(all, now, ['instagram:@small']).length, 2, 'an account that can not be read is not called silent');
	assert.deepEqual(reading([], now), []);
});
