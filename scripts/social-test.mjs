/**
 * Runs the built app against stand-ins for X, Instagram and YouTube: sign in, post, break in the middle, carry on, count replies.
 * Needs `npm run build` first. Nothing here reaches the real platforms.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import { generateVAPIDKeys } from 'web-push';
import { planFor } from '../src/lib/social.ts';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const port = 3457;
const origin = `http://127.0.0.1:${port}`;
const token = crypto.randomBytes(24).toString('hex');
const sessionSecret = crypto.randomBytes(24).toString('hex');
const dbPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pokedex-social-')), 'pokedex.db');
const vapid = generateVAPIDKeys();

/* The stand-ins */

const seen = [];
/** One second of a quiet hum, as a song. */
const tone = Buffer.alloc(44 + 16000);
tone.write('RIFF', 0), tone.writeUInt32LE(36 + 16000, 4), tone.write('WAVEfmt ', 8), tone.writeUInt32LE(16, 16), tone.writeUInt16LE(1, 20), tone.writeUInt16LE(1, 22);
tone.writeUInt32LE(8000, 24), tone.writeUInt32LE(16000, 28), tone.writeUInt16LE(2, 32), tone.writeUInt16LE(16, 34), tone.write('data', 36), tone.writeUInt32LE(16000, 40);
for (let i = 0; i < 8000; i++) tone.writeInt16LE(Math.round(3000 * Math.sin(i / 3)), 44 + i * 2);
const figma = { slides: ['1:1', '1:2', '1:3'], limit: false };
const x = { posts: [], uploads: new Map(), breakAt: null, tokens: 0 };
const ig = { containers: new Map(), posts: [], breakPublish: null };
const pic = await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#c33' } }).png().toBuffer();
const yt = { comments: '4' };
const tt = { tokens: 0 };

const server = http.createServer(async (req, res) => {
	const chunks = [];
	for await (const chunk of req) chunks.push(chunk);
	const raw = Buffer.concat(chunks);
	const url = new URL(req.url, 'http://stub');
	const [, host, ...rest] = url.pathname.split('/');
	const at = `${req.method} ${host}/${rest.join('/')}`;
	const type = req.headers['content-type'] ?? '';
	const body = type.includes('json') ? JSON.parse(raw) : type.includes('urlencoded') ? Object.fromEntries(new URLSearchParams(raw.toString())) : raw;
	seen.push({ at, body, auth: req.headers.authorization });
	const send = (data, status = 200) => {
		res.writeHead(status, { 'content-type': 'application/json' });
		res.end(JSON.stringify(data));
	};
	if (at === 'POST api.x.com/2/oauth2/token') {
		if (body.grant_type === 'authorization_code' && crypto.createHash('sha256').update(body.code_verifier).digest('base64url') !== x.challenge) return send({ error: 'invalid_grant' }, 400);
		if (body.grant_type === 'refresh_token' && body.refresh_token !== `r${x.tokens}`) return send({ error: 'invalid_request' }, 400);
		x.tokens++;
		return send({ access_token: `x${x.tokens}`, refresh_token: `r${x.tokens}`, expires_in: 7200 });
	}
	if (host === 'api.x.com' && req.headers.authorization !== `Bearer x${x.tokens}`) return send({ title: 'Unauthorized' }, 401);
	if (at === 'GET api.x.com/2/users/me') return send({ data: { id: '77', username: 'baltha', subscription_type: 'None' } });
	if (at === 'POST api.x.com/2/media/upload/initialize') {
		const id = `m${x.uploads.size + 1}`;
		x.uploads.set(id, { ...body, got: 0 });
		return send({ data: { id } });
	}
	const part = /^POST api\.x\.com\/2\/media\/upload\/(m\d+)\/(append|finalize)$/.exec(at);
	if (part) {
		const upload = x.uploads.get(part[1]);
		if (part[2] === 'append') return (upload.got += raw.length), send({});
		return send({ data: { id: part[1], ...(upload.media_category === 'tweet_video' ? { processing_info: { state: 'pending', check_after_secs: 1 } } : {}) } });
	}
	if (at === 'GET api.x.com/2/media/upload') return send({ data: { processing_info: { state: 'succeeded' } } });
	if (at === 'POST api.x.com/2/tweets') {
		const n = x.posts.length;
		const fault = x.breakAt?.[n];
		if (fault) delete x.breakAt[n];
		if (fault === 'refuse') return send({ detail: 'You are not allowed to do that.' }, 403);
		const id = String(100 + n);
		const parent = body.reply?.in_reply_to_tweet_id;
		if (fault !== 'drop-before') x.posts.push({ id, text: body.text, media: body.media?.media_ids, parent, root: parent ? x.posts.find((p) => p.id === parent).root : id, replies: 0 });
		if (x.slow) await new Promise((resolve) => setTimeout(resolve, x.slow));
		if (parent) x.posts.find((p) => p.id === parent).replies++;
		if (fault) return req.socket.destroy();
		return send({ data: { id } });
	}
	if (at === 'GET api.x.com/2/users/77/tweets')
		return send({
			data: x.posts.map((p) => ({ id: p.id, text: `${(p.shown ?? p.text).replace(/\S+\.(co|app)\b/, 'https://t.co/l').replace(/&(?!amp;)/g, '&amp;')} https://t.co/x`, created_at: new Date().toISOString(), conversation_id: p.root, public_metrics: { reply_count: p.replies, like_count: 3, impression_count: 100 }, ...(p.media ? { attachments: { media_keys: ['k1'] } } : {}), entities: { urls: [{ url: 'https://t.co/x', display_url: 'pic.x.com/a', media_key: 'k1' }, { url: 'https://t.co/l', display_url: 'reate.app' }] }, ...(p.parent ? { in_reply_to_user_id: '77' } : {}) })),
			includes: { media: [{ media_key: 'k1', type: 'photo', url: 'https://cdn.test/pic.png' }] }
		});

	if (at === 'GET graph.facebook.com/v26.0/oauth/access_token') {
		const { client_id, client_secret, code, redirect_uri } = Object.fromEntries(url.searchParams);
		return client_id === 'mid' && client_secret === 'ms' && code === 'k' && redirect_uri === `${origin}/api/v1/social/instagram/callback` ? send({ access_token: 'long' }) : send({ error: { message: 'Bad code' } }, 400);
	}
	if (host === 'graph.facebook.com' && (ig.ended || req.headers.authorization !== 'Bearer long')) return send({ error: { message: 'Session has expired', code: 190 } }, 400);
	if (at === 'GET graph.facebook.com/v26.0/me/assigned_instagram_accounts') return send({ data: ig.none ? [] : [{ id: '9', username: 'escape' }, { id: '10', username: 'reate' }] });
	if (at === 'POST api.figma.com/v1/oauth/token') return body.code === 'k' && body.code_verifier ? send({ user_id_string: 'f1', access_token: 'fig1', refresh_token: 'figr', expires_in: 7_776_000 }) : send({ err: 'Bad code' }, 400);
	if (at === 'POST api.figma.com/v1/oauth/refresh') return send(body.refresh_token === 'figr' ? { access_token: 'fig2', expires_in: 7_776_000 } : { err: 'no' }, body.refresh_token === 'figr' ? 200 : 400);
	if (host === 'api.figma.com' && (figma.ended || !/^Bearer fig[12]$/.test(req.headers.authorization))) return send({ err: 'Invalid token' }, 403);
	if (at === 'GET api.figma.com/v1/files/FILEFILEFILE') {
		if (figma.limit) return send({ err: 'Rate limit exceeded' }, 429);
		return send({ document: { id: '0:0', type: 'DOCUMENT', children: [{ id: '0:1', type: 'CANVAS', children: figma.slides.map((id, i) => ({ id, type: 'FRAME', absoluteBoundingBox: { x: i * 1124, y: 0, width: 1080, height: 1350 } })) }] } });
	}
	if (at === 'GET api.figma.com/v1/images/FILEFILEFILE') return send({ images: Object.fromEntries(url.searchParams.get('ids').split(',').map((id) => [id, 'https://cdn.test/pic.png'])) });
	if (at === 'GET graph.facebook.com/v26.0/ig_audio') {
		const { audio_type, user_id, search_query } = Object.fromEntries(url.searchParams);
		if (search_query === 'nope') return send({ error: { message: 'Not for this account', code: 10 } }, 400);
		return send({ audio: audio_type === 'music' && user_id === '9' ? [{ audio_id: '587', title: search_query ?? 'Popular', display_artist: 'Shuba', duration_in_ms: 153760, download_url: 'https://scontent.fbcdn.net/a.m4a' }] : [] });
	}
	if (at === 'GET graph.facebook.com/v26.0/10/media') return send({ data: [] });
	if (at === 'POST graph.facebook.com/v26.0/9/media') {
		const id = `c${ig.containers.size + 1}`;
		const link = body.video_url ?? body.image_url;
		let file = null;
		if (link) {
			const got = await fetch(link);
			file = { status: got.status, type: got.headers.get('content-type'), bytes: Buffer.from(await got.arrayBuffer()) };
		}
		ig.containers.set(id, { ...body, file, status: 'FINISHED' });
		return send({ id });
	}
	const container = /^GET graph\.facebook\.com\/v26\.0\/(c\d+)$/.exec(at);
	if (container) return send({ status_code: ig.containers.get(container[1]).status });
	if (at === 'POST graph.facebook.com/v26.0/9/media_publish') {
		const made = ig.containers.get(body.creation_id);
		made.status = 'PUBLISHED';
		ig.posts.push({ id: `p${ig.posts.length + 1}`, caption: made.caption, permalink: `https://www.instagram.com/reel/R${ig.posts.length + 1}/`, timestamp: new Date().toISOString(), comments_count: 2, like_count: 9, media_type: 'VIDEO', thumbnail_url: 'https://cdn.test/pic.png' });
		if (ig.breakPublish) return (ig.breakPublish = false), req.socket.destroy();
		if (ig.troublePublish) return (ig.troublePublish = false), send({ error: { message: 'Instagram server error', code: -1 } }, 400);
		return send({ id: ig.posts.at(-1).id });
	}
	if (at === 'GET graph.facebook.com/v26.0/9/media') return send({ data: [...ig.posts].reverse() });
	const views = /^GET graph\.facebook\.com\/v26\.0\/(p\d+)\/insights$/.exec(at);
	if (views) return ['p1', 'p70'].includes(views[1]) ? send({ data: [{ name: 'views', values: [{ value: 420 }] }] }) : send({ error: { message: 'No insights for this one' } }, 400);
	if (at === 'GET scontent.fbcdn.net/a.m4a') return res.writeHead(200).end(tone);
	if (at === 'GET scontent.fbcdn.net/moved') return res.writeHead(302, { location: `${origin}/login` }).end();
	if (at === 'GET cdn.test/pic.png') return res.writeHead(200, { 'content-type': 'image/png' }).end(pic);
	const post = /^GET graph\.facebook\.com\/v26\.0\/(p\d+)$/.exec(at);
	if (post) return send({ permalink: ig.posts.find((p) => p.id === post[1]).permalink });

	if (at === 'GET www.googleapis.com/youtube/v3/channels') return send({ items: url.searchParams.get('forHandle') === '@escape' ? [{ id: 'UCabc' }] : [] });
	if (at === 'GET www.googleapis.com/youtube/v3/playlistItems') return send({ items: url.searchParams.get('playlistId') === 'UUabc' ? [{ contentDetails: { videoId: 'vid12345678' } }] : [] });
	if (at === 'GET www.googleapis.com/youtube/v3/videos') return send({ items: [{ id: 'vid12345678', snippet: { title: 'A film with another name', publishedAt: new Date().toISOString() }, statistics: { commentCount: yt.comments } }] });
	// TikTok says no with a 200 too
	if (at === 'POST open.tiktokapis.com/v2/oauth/token/') {
		const ok = body.client_key === 'tk' && body.client_secret === 'ts' && (body.grant_type === 'refresh_token' ? body.refresh_token === `tr${tt.tokens}` : body.code === 'k' && body.redirect_uri === `${origin}/api/v1/social/tiktok/callback`);
		if (!ok) return send({ error: 'invalid_grant', error_description: 'It is expired' });
		tt.tokens++;
		return send({ open_id: 'open-id-tiktok', access_token: `t${tt.tokens}`, refresh_token: `tr${tt.tokens}`, expires_in: 86_400, scope: 'user.info.basic,video.list' });
	}
	if (host === 'open.tiktokapis.com' && req.headers.authorization !== `Bearer t${tt.tokens}`) return send({ data: {}, error: { code: 'access_token_invalid', message: 'No' } });
	if (at === 'GET open.tiktokapis.com/v2/user/info/') return send({ data: { user: { open_id: 'open-id-tiktok', username: 'baltha' } }, error: { code: 'ok', message: '' } });
	if (at === 'GET vm.tiktok.com/ZMabc') return res.writeHead(301, { location: 'https://www.tiktok.com/@baltha/video/7001?_r=1' }).end();
	if (at === 'POST open.tiktokapis.com/v2/video/list/') {
		const video = (id) => ({ id, title: '', video_description: `Clip ${id}`, create_time: Math.floor(Date.now() / 1000) - 3600, cover_image_url: 'https://cdn.test/pic.png', share_url: `https://www.tiktok.com/@baltha/video/${id}`, view_count: 700, like_count: 8, comment_count: 3 });
		// Four short pages of 16, and more behind them
		if (tt.many) return send({ data: { videos: Array.from({ length: 16 }, (_, i) => ({ ...video(String(7001 + (body.cursor ?? 0) + i)), create_time: Math.floor(Date.now() / 1000) - 3600 - (body.cursor ?? 0) - i })), cursor: (body.cursor ?? 0) + 16, has_more: true }, error: { code: 'ok' } });
		return send({ data: body.cursor ? { videos: [video('7002')], has_more: false } : { videos: [video('7001')], cursor: 5, has_more: true }, error: { code: 'ok', message: '' } });
	}
	send({ error: `no stand-in for ${at}` }, 404);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

/* The app */

let child;
let logs = '';
async function start() {
	child = spawn('node', ['build'], {
		cwd: root,
		env: {
			...process.env, NODE_ENV: 'production', PORT: String(port), HOST: '127.0.0.1', ORIGIN: origin, DATABASE_PATH: dbPath, INGEST_TOKEN: token, SESSION_SECRET: sessionSecret,
			VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_SUBJECT: 'mailto:test@example.com', WEBAUTHN_RP_ID: '127.0.0.1', TZ: 'America/Sao_Paulo', SEED_DEMO: '0', BODY_SIZE_LIMIT: '8388608',
			SOCIAL_STUB: `http://127.0.0.1:${server.address().port}`, X_CLIENT_ID: 'xid', X_CLIENT_SECRET: 'xs', META_APP_ID: 'mid', META_APP_SECRET: 'ms', META_CONFIG_ID: 'mc', YOUTUBE_API_KEY: 'yk', TIKTOK_CLIENT_KEY: 'tk', TIKTOK_CLIENT_SECRET: 'ts', FIGMA_CLIENT_ID: 'fid', FIGMA_CLIENT_SECRET: 'fs', YOUTUBE_CHANNEL: 'escape'
		},
		stdio: ['ignore', 'pipe', 'pipe']
	});
	for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => (logs += data));
	await until(async () => (await fetch(`${origin}/api/health`).catch(() => null))?.ok, 'the app starts');
}
async function stop() {
	child.kill('SIGKILL');
	await new Promise((resolve) => child.once('exit', resolve));
}
async function until(test, what) {
	for (let i = 0; i < 100; i++) {
		const value = await test();
		if (value) return value;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error(`never happened: ${what}\n${logs.slice(-2000)}`);
}

try {
	await start();
	const store = new Database(dbPath);
	const user = store.prepare('SELECT id FROM user').get().id;
	const now = new Date().toISOString();
	store.prepare('UPDATE user SET onboarding_done = 1').run();
	store.prepare('INSERT INTO session (id, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)').run('s1', user, now, new Date(Date.now() + 9e6).toISOString(), now);
	const cookie = `pokedex_session=s1.${crypto.createHmac('sha256', sessionSecret).update('s1').digest('base64url')}`;
	const get = (url, options = {}) => fetch(origin + url, { redirect: 'manual', headers: { cookie }, ...options });
	const act = async (url, fields) => {
		const response = await fetch(origin + url, { method: 'POST', headers: { cookie, origin, 'x-sveltekit-action': 'true' }, body: new URLSearchParams(fields) });
		return response.json();
	};
	const row = (id, platform = '%') => store.prepare('SELECT * FROM publish WHERE piece_id = ? AND platform LIKE ?').get(id, platform);
	const settled = (id, status, platform) => until(() => row(id, platform)?.status === status, `${id} is ${status}`);
	/** What the screen sends: `to` is [platform, account, your text]. */
	const order = (id, to, at = null) => {
		const { channel, posts_json } = store.prepare('SELECT channel, posts_json FROM piece WHERE id = ?').get(id);
		return act(`/roadmap/${id}?/publish`, { order: JSON.stringify({ at, to: to.map(([platform, account, text, song]) => ({ platform, account, text, song, hand: account === '' || undefined, shown: JSON.stringify(planFor(platform, channel, JSON.parse(posts_json), { text, song })?.parts ?? []) })) }) });
	};
	const publish = (id, account) => order(id, [[account === '9' ? 'instagram' : 'x', account]]);
	const failedWith = (result, words) => assert.ok(result.type === 'failure' && result.data.includes(words), `${JSON.stringify(result)} should say ${words}`);

	const png = await sharp({ create: { width: 40, height: 40, channels: 4, background: { r: 200, g: 30, b: 30, alpha: 0.5 } } }).png().toBuffer();
	for (const [name, bytes] of [['a.png', png], ['v.mp4', Buffer.alloc(5 * 1024 * 1024, 7)]]) {
		const put = await fetch(`${origin}/api/v1/media/${name}`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png' }, body: bytes });
		assert.equal(put.status, 200, await put.text());
	}
	const piece = (id, channel, posts) => ({ id, title: `Piece ${id}`, brand: 'Test', channel, posts });
	const thread = (id) => piece(id, 'X', [{ text: `The first post of ${id} & more`, media: ['a.png'] }, { text: `The second post of ${id}, longer`, media: ['v.mp4'] }, { text: `The third post of ${id}, the end` }]);
	const reel = (id) => piece(id, 'Instagram', [{ label: 'Script', text: 'Say this' }, { label: 'Caption', text: `The caption of ${id} for Instagram` }]);
	const ingest = (pieces) =>
		fetch(`${origin}/api/v1/ingest`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'b1', type: 'ad_hoc', pieces }) }).then(async (r) => (assert.equal(r.status, 200), r.json()));
	await ingest([thread('t1'), thread('t2'), thread('t3'), thread('t4'), thread('t5'), piece('long', 'X', [{ text: 'a'.repeat(281) }]), reel('r1'), reel('r2'), reel('r3'), piece('c1', 'Instagram', [{ text: 'A carousel caption', media: ['a.png', 'v.mp4'] }]), ...['X', 'Instagram'].map((channel) => piece(`twin-${channel}`, channel, [{ text: 'Exactly the same words went out in two places' }])), piece('short', 'X', [{ text: 'New: reate.app & more' }]), piece('taken', 'X', [{ text: 'One that gets taken over' }, { text: 'And its second' }]), piece('odd', 'X', [{ text: 'A text that X changes' }]), reel('s1'), piece('s2', 'X', [{ text: 'One that waits for its time' }]), piece('s3', 'X', [{ text: 'By hand first, with a picture', media: ['a.png'] }])]);

	// Signing in
	assert.equal((await fetch(`${origin}/api/v1/social/x/start`, { redirect: 'manual' })).headers.get('location'), '/login', 'signing in needs a session');
	const to = new URL((await get('/api/v1/social/x/start')).headers.get('location'));
	assert.equal(to.origin, 'https://x.com');
	x.challenge = to.searchParams.get('code_challenge');
	const callback = (platform, state) => fetch(`${origin}/api/v1/social/${platform}/callback?code=k&state=${state}`, { redirect: 'manual' }).then((r) => r.headers.get('location'));
	assert.match(await callback('x', crypto.randomUUID()), /problem=/, 'a made-up state is refused');
	const meta = async () => new URL((await get('/api/v1/social/instagram/start')).headers.get('location')).searchParams;
	ig.none = true;
	assert.match(await callback('instagram', (await meta()).get('state')), /problem=Meta\+shared\+no/, 'no profile ticked');
	ig.none = false;
	const toMeta = await meta();
	assert.deepEqual([toMeta.get('client_id'), toMeta.get('config_id')], ['mid', 'mc']);
	const igState = toMeta.get('state');
	assert.match((await fetch(`${origin}/api/v1/social/instagram/callback?error=server_error&state=${igState}`, { redirect: 'manual' })).headers.get('location'), /Instagram\+refused/);
	assert.match(await callback('x', igState), /problem=/, 'a state only works for its own platform');
	assert.match(await callback('x', to.searchParams.get('state')), /connected=%40baltha/);
	assert.match(await callback('x', to.searchParams.get('state')), /problem=/, 'a state works once');
	assert.match(await callback('instagram', igState), /connected=%40escape%2C\+%40reate/, 'one sign-in, every profile');
	assert.ok(!fs.readFileSync(dbPath).includes('"long"') && store.prepare('SELECT token FROM social_account').all().every((a) => !/^(x\d|long|short)$/.test(a.token)), 'tokens are stored encrypted');

	// A whole thread
	failedWith(await publish('t1', 'nobody'), 'Pick the account');
	failedWith(await publish('long', '77'), '1 over');
	assert.equal((await publish('t1', '77')).type, 'success');
	await settled('t1', 'sent');
	assert.deepEqual(x.posts.map((p) => [p.parent, p.media?.length]), [[undefined, 1], ['100', 1], ['101', undefined]]);
	assert.ok(x.uploads.get('m2').got > 5 * 1024 * 1024 && x.uploads.get('m2').media_category === 'tweet_video');
	assert.equal(row('t1').url, 'https://x.com/baltha/status/100');
	assert.equal(store.prepare("SELECT xp FROM post_log WHERE lesson_id = 'piece:t1'").all().length, 1, 'it lands in Posted once');
	failedWith(await publish('t1', '77'), 'already posted');
	assert.equal(x.posts.length, 3);

	// Refused in the middle: the rest goes on under what is out
	x.breakAt = { 4: 'refuse' };
	await publish('t2', '77');
	await settled('t2', 'failed');
	assert.match(row('t2').detail, /not allowed/);
	assert.deepEqual((await ingest([piece('t2', 'X', [{ text: 'Something new' }])])).kept.pieces, ['t2'], 'a brief leaves a half-sent thread alone');
	await publish('t2', '77');
	await settled('t2', 'sent');
	assert.deepEqual(x.posts.slice(3).map((p) => p.parent), [undefined, '103', '104']);

	// No answer, but it did go out: found on the profile, not posted twice
	x.breakAt = { 7: 'drop-after' };
	await publish('t3', '77');
	await settled('t3', 'unsure');
	failedWith(await act('/roadmap/t3?/save', { text: 'Other words' }), 'may be out');
	await publish('t3', '77');
	await settled('t3', 'sent');
	assert.deepEqual(x.posts.slice(6).map((p) => p.parent), [undefined, '106', '107']);

	// No answer, and it did not go out: sent again
	x.breakAt = { 9: 'drop-before' };
	await publish('t4', '77');
	await settled('t4', 'unsure');
	await publish('t4', '77');
	await settled('t4', 'sent');
	assert.equal(x.posts.length, 12);

	// However short, and whatever X does to its links and signs
	x.breakAt = { 12: 'drop-after' };
	await publish('short', '77');
	await settled('short', 'unsure');
	await publish('short', '77');
	await settled('short', 'sent');
	assert.equal(x.posts.length, 13);

	// On the profile but reading differently: shown to you first, sent only if you say so
	x.breakAt = { 13: 'drop-after' };
	await publish('odd', '77');
	await settled('odd', 'unsure');
	x.posts[13].shown = 'A text that X changed';
	await publish('odd', '77');
	await until(() => /reads a little differently: https:\/\/x\.com\/baltha\/status\/113/.test(row('odd').detail), 'it asks');
	assert.equal(x.posts.length, 14);
	assert.equal((await act('/roadmap/odd?/posted', {})).type, 'success');

	// Another server took this one over: the first stops before its next post
	failedWith(await act('/roadmap/taken?/publish', { order: JSON.stringify({ at: null, to: [{ platform: 'x', account: '77', shown: '[]' }] }) }), 'changed since');
	x.slow = 400;
	await publish('taken', '77');
	await until(() => x.posts.length === 15, 'the first post is out');
	store.prepare("UPDATE publish SET run = 'other' WHERE piece_id = 'taken'").run();
	await new Promise((resolve) => setTimeout(resolve, 1000));
	x.slow = 0;
	assert.equal(x.posts.length, 15);
	assert.equal(row('taken').status, 'sending');

	// An expired sign-in renews itself, once
	store.prepare("UPDATE social_account SET expires_epoch = 0 WHERE platform = 'x'").run();
	const renewed = x.tokens;
	await publish('t5', '77');
	await settled('t5', 'sent');
	assert.equal(x.tokens, renewed + 1);

	// Instagram: your own video arrives in pieces, then goes out by a link that works for an hour
	failedWith(await publish('r1', '9'), 'Add the finished video');
	const video = crypto.randomBytes(6 * 1024 * 1024);
	const attach = async (id) => {
		const upload = crypto.randomUUID();
		const put = (offset, bytes) => fetch(`${origin}/api/v1/me/media/${upload}?offset=${offset}`, { method: 'PUT', headers: { cookie, 'content-type': 'application/octet-stream' }, body: bytes }).then((r) => r.json());
		assert.equal((await put(0, video.subarray(0, 4 * 1024 * 1024))).size, 4 * 1024 * 1024);
		assert.equal((await put(0, video.subarray(0, 4 * 1024 * 1024))).size, 4 * 1024 * 1024, 'a chunk sent twice is kept once');
		failedWith(await act(`/roadmap/${id}?/attach`, { upload, ext: 'mov', size: video.length }), 'not added');
		await put(4 * 1024 * 1024, video.subarray(4 * 1024 * 1024));
		assert.equal((await act(`/roadmap/${id}?/attach`, { upload, ext: 'MOV', size: video.length })).type, 'success');
		return `own-${upload}.mov`;
	};
	assert.equal((await fetch(`${origin}/api/v1/me/media/${crypto.randomUUID()}?offset=0`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: 'x' })).status, 401);
	const wrong = await attach('r1');
	assert.equal((await act('/roadmap/r1?/detach', { name: wrong })).type, 'success');
	assert.equal((await get(`/api/v1/media/${wrong}`)).status, 404, 'a file you take off is deleted');
	const shot = crypto.randomUUID();
	await fetch(`${origin}/api/v1/me/media/${shot}?offset=0`, { method: 'PUT', headers: { cookie, 'content-type': 'application/octet-stream' }, body: pic });
	assert.equal((await act('/roadmap/r1?/attach', { upload: shot, ext: 'png', size: pic.length })).type, 'success');
	assert.ok((await (await get('/roadmap')).text()).includes(`thumb-own-${shot}.webp`), 'a picture you add shows on the Roadmap');
	await act('/roadmap/r1?/detach', { name: `own-${shot}.png` });
	for (const size of ['thumb', 'cover']) assert.equal((await get(`/api/v1/media/${size}-own-${shot}.webp`)).status, 404, 'and its small pictures go with it');
	await attach('r1');
	await publish('r1', '9');
	await settled('r1', 'sent');
	const made = ig.containers.get('c1');
	assert.equal(made.media_type, 'REELS');
	assert.equal(made.caption, 'The caption of r1 for Instagram');
	assert.ok(made.file.status === 200 && made.file.type === 'video/quicktime' && made.file.bytes.equals(video));
	assert.equal(row('r1').url, 'https://www.instagram.com/reel/R1/');
	assert.equal((await fetch(made.video_url.replace(/own-/, 'own-0'))).status, 401, 'a signed link opens only its own file');
	assert.equal((await fetch(made.video_url.replace(/until=\d+/, 'until=99999999999999'))).status, 401, 'and its hour can not be stretched');

	// Published, but the answer got lost: not published twice
	await attach('r2');
	ig.breakPublish = true;
	await publish('r2', '9');
	await settled('r2', 'unsure');
	await publish('r2', '9');
	await settled('r2', 'sent');
	assert.equal(ig.posts.length, 2);
	assert.equal(row('r2').url, 'https://www.instagram.com/reel/R2/');

	// Meta's own trouble comes as a 400, and the post can be out all the same: looked for, not published twice
	await attach('r3');
	ig.troublePublish = true;
	await publish('r3', '9');
	await settled('r3', 'unsure');
	await publish('r3', '9');
	await settled('r3', 'sent');
	assert.equal(ig.posts.length, 3);

	// A carousel, with the PNG turned into a JPEG
	await publish('c1', '9');
	await settled('c1', 'sent');
	const kids = [...ig.containers.values()].slice(-3);
	assert.deepEqual([kids[0].is_carousel_item, kids[1].media_type, kids[2].media_type], [true, 'VIDEO', 'CAROUSEL']);
	assert.equal((await sharp(kids[0].file.bytes).metadata()).format, 'jpeg');

	// With a time: approved now, sent then, on several platforms with their own words
	const soon = (ms) => {
		const clock = new Date(Date.now() + ms - 3 * 3600e3).toISOString();
		return { day: clock.slice(0, 10), time: clock.slice(11, 16) };
	};
	const comes = (id, ms = 1) => store.prepare("UPDATE publish SET at = ? WHERE piece_id = ? AND status = 'scheduled'").run(Date.now() - ms, id);
	const clip = await attach('s1');
	failedWith(await order('s1', [['instagram', '9']], soon(-3600e3)), 'time is over');
	failedWith(await order('s1', [['instagram', '9']], { day: '2027-02-31', time: '10:00' }), 'Pick a day');
	failedWith(await order('s1', [['instagram', '9'], ['x', '77', 'b'.repeat(281)]], soon(864e5)), 'X: The post is 1 over');
	assert.equal(row('s1'), undefined, 'one that can not go keeps all of them back');
	const [xBefore, igBefore] = [x.posts.length, ig.posts.length];
	const tomorrow = soon(864e5);
	assert.equal((await order('s1', [['instagram', '9', 'My own caption'], ['x', '77', 'Shorter for X'], ['youtube', ''], ['tiktok', '']], tomorrow)).type, 'success');
	const s1 = store.prepare("SELECT * FROM piece WHERE id = 's1'").get();
	assert.equal(s1.post_on, tomorrow.day, 'it moves to its day');
	assert.ok(s1.posts_json.includes('My own caption') && !s1.posts_json.includes('Shorter for X'));
	assert.equal(new Date(row('s1', 'x').at).toISOString().slice(0, 16), new Date(Date.parse(`${tomorrow.day}T${tomorrow.time}:00-03:00`)).toISOString().slice(0, 16));
	assert.ok((await (await get('/roadmap')).text()).includes(tomorrow.time));
	failedWith(await act('/roadmap/s1?/save', { text: 'Other words' }), 'has a time');
	const replace = (body) => fetch(`${origin}/api/v1/media/${clip}`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'video/mp4' }, body }).then((r) => r.status);
	assert.equal(await replace(Buffer.from('another file')), 409, 'the file you approved can not be swapped');
	assert.equal(await replace(Buffer.from(await (await get(`/api/v1/media/${clip}`)).arrayBuffer())), 200, 'the same file again is fine');
	failedWith(await act('/roadmap/s1?/detach', { name: clip }), 'has a time');
	failedWith(await act('/roadmap/s1?/posted', {}), 'has a time already');
	assert.deepEqual((await ingest([{ ...reel('s1'), archived: true, replace_edit: true }])).kept.pieces, ['s1'], 'a brief can not change what you approved');
	await new Promise((resolve) => setTimeout(resolve, 600));
	assert.deepEqual([x.posts.length, ig.posts.length], [xBefore, igBefore], 'nothing before its time');
	// Changed, then its time comes, also over a restart
	assert.equal((await order('s1', [['x', '77', 'Better for X']], tomorrow)).type, 'success');
	await stop();
	comes('s1');
	await start();
	await settled('s1', 'sent', 'x');
	await settled('s1', 'sent', 'instagram');
	await settled('s1', 'reminded', 'youtube');
	assert.deepEqual([x.posts.length, ig.posts.length], [xBefore + 1, igBefore + 1]);
	assert.deepEqual([x.posts.at(-1).text, x.posts.at(-1).media.length, ig.posts.at(-1).caption], ['Better for X', 1, 'My own caption']);
	const paid = () => store.prepare("SELECT xp FROM post_log WHERE lesson_id = 'piece:s1'").all().length;
	assert.equal(paid(), 1, 'four platforms, one post in the log');
	assert.equal(store.prepare("SELECT COUNT(DISTINCT post_id) AS n, COUNT(*) AS links FROM post_link WHERE post_id = (SELECT id FROM post_log WHERE lesson_id = 'piece:s1')").get().links, 2, 'both count for it');
	assert.equal((await act('/roadmap/s1?/posted', { platform: 'youtube' })).type, 'success');
	failedWith(await act('/roadmap/s1?/posted', { platform: 'youtube' }), 'nothing to mark');
	assert.equal((await act('/roadmap/s1?/unschedule', { platform: 'tiktok' })).type, 'success');
	assert.equal(row('s1', 'tiktok'), undefined);
	assert.equal(paid(), 1);
	failedWith(await order('s1', [['x', '77', 'Better for X']]), 'already posted');

	// Taken off again, too late, and an account that is gone
	await order('s2', [['x', '77']], tomorrow);
	assert.equal((await act('/roadmap/s2?/unschedule', { platform: 'x' })).type, 'success');
	assert.equal((await act('/roadmap/s2?/save', { text: 'New words, free again' })).type, 'success');
	await order('s2', [['x', '77']], tomorrow);
	comes('s2', 2 * 3600e3);
	await settled('s2', 'failed');
	assert.match(row('s2').detail, /was off at that time/);
	await order('s2', [['x', '77']], tomorrow);
	store.prepare("UPDATE publish SET account_id = 'gone' WHERE piece_id = 's2'").run();
	comes('s2');
	await settled('s2', 'failed');
	assert.match(row('s2').detail, /no longer connected/);
	assert.equal(x.posts.length, xBefore + 1);
	// Posted by hand, then on another platform: not offered on its own again
	assert.equal((await act('/roadmap/s3?/posted', {})).type, 'success');
	assert.equal((await order('s3', [['instagram', '9']])).type, 'success');
	await settled('s3', 'sent', 'instagram');
	failedWith(await order('s3', [['x', '77']]), 'already posted');

	// Out on one platform and unclear on the other: each has its own way out, and nothing goes out twice
	await ingest([piece('s4', 'Instagram', [{ text: 'Two places, one unclear', media: ['a.png'] }]), piece('s5', 'X', [{ text: 'Refused, then skipped' }])]);
	x.breakAt = { [x.posts.length]: 'drop-after' };
	await order('s4', [['instagram', '9'], ['x', '77']]);
	await settled('s4', 'sent', 'instagram');
	await settled('s4', 'unsure', 'x');
	const igNow = ig.posts.length;
	failedWith(await act('/roadmap/s4?/unpost', {}), 'another platform');
	failedWith(await act('/roadmap/s4?/unschedule', { platform: 'x' }), 'Too late');
	assert.equal((await act('/roadmap/s4?/posted', { platform: 'x' })).type, 'success');
	assert.deepEqual([row('s4', 'x').status, ig.posts.length], ['sent', igNow]);
	x.breakAt = { [x.posts.length]: 'refuse' };
	await order('s5', [['x', '77']]);
	await settled('s5', 'failed', 'x');
	assert.equal((await act('/roadmap/s5?/unschedule', { platform: 'x' })).type, 'success', 'one that never went out can be skipped');
	// A change that comes while it is leaving is not called saved
	x.slow = 400;
	await order('s5', [['x', '77']]);
	failedWith(await order('s5', [['x', '77', 'Changed too late']]), 'going out already');
	assert.equal((await order('s5', [['x', '77']])).type, 'success', 'a double tap is fine');
	await settled('s5', 'sent', 'x');
	x.slow = 0;
	x.breakAt = {};

	// A song under a Reel
	const look = async (q) => (await get(`/api/v1/social/instagram/songs?account=9&q=${q}`)).json();
	assert.deepEqual((await look('Birthday')).songs, [{ id: '587', title: 'Birthday', artist: 'Shuba', seconds: 154, preview: 'https://scontent.fbcdn.net/a.m4a' }]);
	assert.equal((await look('')).songs[0].title, 'Popular');
	assert.match((await look('nope')).error, /Instagram said: Not for this account/);
	assert.equal((await fetch(`${origin}/api/v1/social/instagram/songs?account=9`)).status, 401);
	const file = (address) => get(`/api/v1/social/instagram/songs?file=${encodeURIComponent(address)}`);
	assert.ok(Buffer.from(await (await file('https://scontent.fbcdn.net/a.m4a')).arrayBuffer()).equals(tone));
	for (const no of ['https://evil.test/a', 'https://evil.test/x.fbcdn.net/', 'http://a.fbcdn.net/a', 'https://a.fbcdn.net@evil.test/', 'https://a.fbcdn.net.evil.test/']) assert.equal((await file(no)).status, 400, no);
	assert.equal((await file('https://scontent.fbcdn.net/moved')).status, 502, 'and it does not follow it elsewhere');
	await ingest([reel('s6')]);
	await attach('s6');
	const song = { id: '587', title: 'Birthday', artist: 'Shuba', volume: 20, voice: 100 };
	failedWith(await order('s6', [['instagram', '9', 'With a song', { ...song, volume: 0 }]]), 'Pick where');
	assert.equal((await order('s6', [['instagram', '9', 'With a song', song]], tomorrow)).type, 'success');
	assert.ok((await (await get('/roadmap/s6')).text()).includes('With Birthday by Shuba'));
	comes('s6');
	await settled('s6', 'sent');
	assert.deepEqual(JSON.parse([...ig.containers.values()].at(-1).audio_configuration), { audio_id: '587', audio_volume: 20, video_volume: 100 });

	// Posted by you in Instagram, for its music: a reminder, and nothing goes out by itself
	const igCount = ig.posts.length;
	await ingest([piece('s7', 'Instagram', [{ text: 'With my own song', media: ['a.png', 'a.png'] }])]);
	assert.equal((await order('s7', [['instagram', '']], tomorrow)).type, 'success');
	assert.match(await (await get('/roadmap/s7')).text(), /<span class="chip[^>]*>Reminds you/);
	comes('s7');
	await settled('s7', 'reminded');
	assert.ok((await (await get('/roadmap/s7')).text()).includes('Your turn'));
	assert.equal((await act('/roadmap/s7?/posted', { platform: 'instagram' })).type, 'success');
	assert.deepEqual([row('s7').status, ig.posts.length], ['sent', igCount]);

	{
	// A video from HyperFrames: the Mac sends it with the link on the page, in chunks, in place of the old one
	await ingest([{ ...piece('film', 'Instagram', [{ label: 'Script', text: 'Say this', media: ['v.mp4'] }, { label: 'Caption', text: 'A film', media: ['v.mp4', 'a.png'] }]), hyperframes: 'how-far' }]);
	const filmPage = (await (await get('/roadmap/film')).text()).replaceAll('&amp;', '&');
	assert.ok(filmPage.includes('pokedex-video://open/how-far'));
	const key = new URL(/pokedex-video:\/\/send\/how-far\?[^"]+/.exec(filmPage)[0]).searchParams;
	const filmOf = () => JSON.parse(store.prepare("SELECT posts_json FROM piece WHERE id = 'film'").get().posts_json).map((p) => p.media);
	const sendFilm = (upload, offset, bytes, size, change = {}, id = 'film') =>
		fetch(`${origin}/api/v1/pieces/${id}/video?${new URLSearchParams({ user: key.get('user'), until: key.get('until'), sig: key.get('sig'), upload, offset, size, ...change })}`, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body: bytes }).then(async (r) => [r.status, await r.json()]);
	const half = Buffer.alloc(6 * 1024 * 1024, 5);
	const all = 2 * half.length;
	const cutA = crypto.randomUUID();
	assert.equal((await sendFilm(cutA, 0, half, all, { sig: 'x' }))[0], 401);
	assert.equal((await sendFilm(cutA, 0, half, all, { until: Number(key.get('until')) + 1 }))[0], 401, 'the time is signed');
	assert.equal((await sendFilm(cutA, 0, half, all, {}, 'r1'))[0], 401, 'good for one post only');
	assert.equal((await sendFilm('../x', 0, half, all))[0], 400);
	assert.equal((await sendFilm(cutA, 0, half, 301 * 1024 * 1024))[0], 413);
	assert.deepEqual(await sendFilm(cutA, 0, half, all), [200, { ok: true, size: half.length, done: false }]);
	assert.deepEqual(filmOf()[1], ['v.mp4', 'a.png'], 'half a video changes nothing');
	assert.equal((await sendFilm(cutA, half.length, half, all))[1].done, true);
	assert.deepEqual(filmOf(), [['v.mp4'], [`cut-${cutA}.mp4`, 'a.png']], 'the slides keep their order, the script its example');
	assert.equal((await sendFilm(cutA, half.length, half, all))[1].done, true, 'a lost answer can be asked again');
	const cutB = crypto.randomUUID();
	assert.equal((await sendFilm(cutB, 0, half, half.length))[1].done, true);
	assert.deepEqual(filmOf()[1], [`cut-${cutB}.mp4`, 'a.png']);
	assert.equal((await get(`/api/v1/media/cut-${cutA}.mp4`)).status, 404, 'the old one is gone');
	// One of your own: the footage counts as cut, so it does not go back to Claude, and your own video becomes footage
	const base = store.prepare("SELECT * FROM piece WHERE id = 'film'").get();
	const made = crypto.randomUUID();
	fs.writeFileSync(path.join(path.dirname(dbPath), 'media', `own-${made}.mp4`), half);
	const dish = { ...base, id: 'dish-film', edited_epoch: null, post_on: null, posts_json: JSON.stringify([{ label: 'Script', text: 'Say', media: [] }, { label: 'Caption', text: 'Mine', media: [`own-${made}.mp4`] }]), dish_json: JSON.stringify({ takes: ['raw-1.mov'] }) };
	store.prepare(`INSERT INTO piece (${Object.keys(dish)}) VALUES (${Object.keys(dish).map(() => '?')})`).run(Object.values(dish));
	const dishKey = new URL(/pokedex-video:\/\/send\/how-far\?[^"]+/.exec((await (await get('/roadmap/dish-film')).text()).replaceAll('&amp;', '&'))[0]).searchParams;
	assert.equal((await sendFilm(crypto.randomUUID(), 0, half, half.length, { sig: dishKey.get('sig'), until: dishKey.get('until') }, 'dish-film'))[1].done, true);
	const after = JSON.parse(store.prepare("SELECT dish_json FROM piece WHERE id = 'dish-film'").get().dish_json);
	assert.deepEqual([after.takes, after.done], [['raw-1.mov', `raw-${made}.mp4`], ['raw-1.mov', `raw-${made}.mp4`]]);
	assert.equal((await order('film', [['instagram', '9']], tomorrow)).type, 'success');
	assert.equal((await sendFilm(crypto.randomUUID(), 0, half, half.length))[0], 409, 'what waits for its time stays');
	assert.ok(!(await (await get('/roadmap/film')).text()).includes('Update from HyperFrames'));
	}

	// Slides from Figma: asked for again after a change, in place of the old ones, and never on a post that waits
	const link = 'https://www.figma.com/design/FILEFILEFILE/x?node-id=1-2';
	await ingest([{ ...piece('fig', 'Instagram', [{ label: 'Caption', text: 'Slides', media: ['a.png'] }, { label: 'Slide 2', text: 'x', media: ['a.png'] }]), figma: link }]);
	failedWith(await act('/roadmap/fig?/figma', { link }), 'Connect Figma');
	const door = new URL((await get('/api/v1/social/figma/start')).headers.get('location'));
	assert.deepEqual([door.host, door.searchParams.get('scope')], ['www.figma.com', 'file_content:read']);
	assert.match((await fetch(`${origin}/api/v1/social/figma/callback?state=${door.searchParams.get('state')}&code=k`, { redirect: 'manual' })).headers.get('location'), /connected=Figma/);
	assert.ok(!store.prepare("SELECT token FROM social_account WHERE platform = 'figma'").get().token.includes('fig1'), 'kept locked');
	assert.ok((await (await get('/roadmap/fig')).text()).includes('Update from Figma'), 'a brief can bring the link');
	const drawn = () => JSON.parse(store.prepare("SELECT posts_json FROM piece WHERE id = 'fig'").get().posts_json).map((p) => p.media);
	assert.equal((await act('/roadmap/fig?/figma', { link })).type, 'success');
	const slides = drawn();
	assert.deepEqual(slides.map((m) => m.length), [3, 0]);
	assert.equal((await sharp(Buffer.from(await (await get(`/api/v1/media/${slides[0][0]}`)).arrayBuffer())).metadata()).width, 1440);
	figma.slides.push('1:4');
	store.prepare("UPDATE social_account SET expires_epoch = 1 WHERE platform = 'figma'").run();
	assert.equal((await act('/roadmap/fig?/figma', { link })).type, 'success', 'also once the sign-in needs a new key');
	assert.equal(drawn()[0].length, 4);
	assert.equal((await get(`/api/v1/media/${slides[0][0]}`)).status, 404, 'the old slides are gone');
	figma.limit = true;
	failedWith(await act('/roadmap/fig?/figma', { link }), 'limit for this file');
	figma.limit = false;
	failedWith(await act('/roadmap/fig?/figma', { link: 'https://www.figma.com/design/FILEFILEFILE/x?node-id=9-9' }), 'can not find that slide');
	failedWith(await act('/roadmap/fig?/figma', { link: 'https://evil.test/' }), 'not a link');
	assert.equal(drawn()[0].length, 4, 'what fails changes nothing');
	// A brief sent again keeps the link you chose
	await ingest([{ ...piece('fig', 'Instagram', [{ text: 'Slides', media: ['a.png'] }]), figma: 'https://www.figma.com/design/OTHEROTHER/x?node-id=1-2' }]);
	assert.match(store.prepare("SELECT figma FROM piece WHERE id = 'fig'").get().figma, /FILEFILEFILE/);
	// A slide another piece shows is not deleted, and a video stays where it is, also in what goes out
	const [shared] = drawn()[0];
	await ingest([piece('borrows', 'Instagram', [{ text: 'Same slide', media: [shared] }]), { ...piece('mix', 'Instagram', [{ text: 'With a film', media: ['a.png', 'v.mp4', 'a.png'] }]) }]);
	assert.equal((await act('/roadmap/fig?/figma', { link })).type, 'success');
	assert.equal((await get(`/api/v1/media/${shared}`)).status, 200);
	assert.equal((await act('/roadmap/mix?/figma', { link })).type, 'success');
	const mixed = JSON.parse(store.prepare("SELECT posts_json FROM piece WHERE id = 'mix'").get().posts_json)[0].media;
	assert.deepEqual(mixed.map((m) => m.slice(0, 4)), ['fig-', 'v.mp', 'fig-', 'fig-', 'fig-']);
	assert.equal((await order('mix', [['instagram', '9']], tomorrow)).type, 'success');
	assert.deepEqual(JSON.parse(store.prepare("SELECT parts_json FROM publish WHERE piece_id = 'mix'").get().parts_json)[0].media, mixed);
	// A photo on X: the first post gets it, the rest of the thread keeps its own. A Reel does not ask for slides
	await ingest([{ ...piece('xfig', 'X', [{ text: 'One photo', media: ['a.png'] }, { text: 'And another', media: ['a.png'] }]), figma: link }, reel('filmed')]);
	assert.ok((await (await get('/roadmap/xfig')).text()).includes('Update from Figma'));
	assert.ok(!(await (await get('/roadmap/filmed')).text()).includes('from Figma'));
	assert.equal((await act('/roadmap/xfig?/figma', { link })).type, 'success');
	const onX = JSON.parse(store.prepare("SELECT posts_json FROM piece WHERE id = 'xfig'").get().posts_json).map((p) => p.media);
	assert.deepEqual([onX[0].length, onX[1]], [4, ['a.png']]);
	figma.slides.push('1:5');
	failedWith(await act('/roadmap/xfig?/figma', { link }), 'X takes 4');
	figma.slides.pop();
	figma.ended = true;
	failedWith(await act('/roadmap/fig?/figma', { link }), 'Connect Figma again');
	assert.equal(store.prepare("SELECT problem FROM social_account WHERE platform = 'figma'").get().problem, 'Sign in again');
	figma.ended = false;
	assert.equal((await order('fig', [['instagram', '9']], tomorrow)).type, 'success');
	failedWith(await act('/roadmap/fig?/figma', { link }), 'has a time');
	const waits = await (await get('/roadmap/fig')).text();
	assert.deepEqual([waits.includes('Open in Figma'), waits.includes('Update from Figma')], [true, false]);

	// Counting: other people's replies only, and never a logged post opened for you
	x.posts[0].replies += 5;
	x.posts[2].replies += 1;
	assert.equal((await act('/settings/accounts?/count', {})).type, 'success', logs.slice(-500));
	const posts = async () => (await (await fetch(`${origin}/api/v1/posts`, { headers: { authorization: `Bearer ${token}` } })).json()).posts;
	const t1 = (await posts()).find((p) => p.source === 'piece:t1');
	assert.equal(t1.counted.replies, 6);
	assert.equal(t1.brought, null);
	await act('/learn/bank?/result', { id: t1.id, replies: 6, convos: 1, clients: 0 });
	x.posts[0].replies += 3;
	await act('/settings/accounts?/count', {});
	assert.deepEqual((await posts()).find((p) => p.source === 'piece:t1').brought, { replies: 9, convos: 1, clients: 0 });
	await act('/learn/bank?/result', { id: t1.id, replies: 20, convos: 1, clients: 0 });
	await act('/settings/accounts?/count', {});
	assert.equal((await posts()).find((p) => p.source === 'piece:t1').brought.replies, 20, 'a higher number you typed stays');

	// The same words on two platforms: each piece keeps its own
	const twin = 'Exactly the same words went out in two places';
	x.posts.push({ id: '800', text: twin, root: '800', replies: 1 });
	ig.posts.push({ id: 'p800', caption: twin, permalink: 'https://www.instagram.com/p/TWIN/', timestamp: new Date().toISOString(), comments_count: 7 });
	for (const channel of ['X', 'Instagram']) assert.equal((await act(`/roadmap/twin-${channel}?/posted`, {})).type, 'success');
	await act('/settings/accounts?/count', {});
	const twins = (await posts()).filter((p) => p.source.startsWith('piece:twin-'));
	assert.deepEqual(Object.fromEntries(twins.map((p) => [p.source, p.counted?.replies])), { 'piece:twin-X': 1, 'piece:twin-Instagram': 7 });

	// Posted by hand: found by its text, or by the link you paste
	x.posts.push({ id: '900', text: 'By hand &amp; found by its words, see', root: '900', replies: 2 });
	const log = store.prepare("INSERT INTO post_log (user_id, lesson_id, text, xp, day, posted_at) VALUES (?, ?, ?, 50, ?, ?)");
	const day = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
	log.run(user, 'q-one', 'By hand & found by its words, see untitledfolderr.co', day, now);
	const film = log.run(user, 'q-two', 'My film', day, now).lastInsertRowid;
	await act('/settings/accounts?/count', {});
	assert.equal((await posts()).find((p) => p.source === 'q-one').counted.replies, 2);
	assert.equal((await posts()).find((p) => p.source === 'q-two').counted, null);
	failedWith(await act('/learn/review?/link', { id: film, link: 'https://youtu.be/notmine12345' }), 'not on an account');
	assert.equal((await act('/learn/review?/link', { id: film, link: 'https://www.youtube.com/watch?v=vid12345678' })).type, 'success');
	assert.equal((await posts()).find((p) => p.source === 'q-two').counted.replies, 4);

	// Views of an old post: asked for once, then kept
	ig.posts.unshift({ id: 'p70', caption: 'From long ago', permalink: 'https://www.instagram.com/p/OLD/', timestamp: new Date(Date.now() - 60 * 864e5).toISOString(), comments_count: 1 });
	for (let i = 0; i < 2; i++) await act('/settings/accounts?/count', {});
	assert.equal(seen.filter((s) => s.at.endsWith('/p70/insights')).length, 1);
	assert.equal(store.prepare("SELECT views FROM remote_post WHERE remote_id = 'p70'").get().views, 420);

	// The Posts page: the real posts, with their picture and numbers
	const published = (await (await fetch(`${origin}/api/v1/posts`, { headers: { authorization: `Bearer ${token}` } })).json()).published;
	const first = published.find((p) => p.platform === 'x' && p.id === '100');
	assert.deepEqual([first.text, first.kind, first.likes, first.views, first.post, first.times_usual], ['The first post of t1 & more', 'picture', 3, 100, t1.id, null]);
	assert.equal(published.find((p) => p.id === '112').text, 'New: reate.app & more', 'its links as X shows them');
	const reelSeen = published.find((p) => p.id === 'p1');
	assert.deepEqual([reelSeen.kind, reelSeen.likes, reelSeen.views], ['video', 9, 420]);
	assert.equal(published.find((p) => p.id === 'p2').views, null, 'no views is not zero views');
	assert.ok(published.some((p) => p.platform === 'youtube') && !published.some((p) => p.id === '101'), 'a thread is one post');
	const picture = store.prepare("SELECT picture FROM remote_post WHERE remote_id = 'p1'").get().picture;
	assert.equal((await sharp(Buffer.from(await (await get(`/api/v1/media/${picture}`)).arrayBuffer())).metadata()).width, 720);
	assert.equal((await fetch(`${origin}/api/v1/media/${picture}`)).status, 401);
	await fetch(`${origin}/api/v1/ingest`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'b2', type: 'ad_hoc', notes: [{ id: 'reading-1', text: 'The motorcycle posts carry the week.' }] }) });
	assert.ok((await (await get('/reach')).text()).includes('The motorcycle posts carry the week.'));
	assert.equal((await act('/published/x/100?/result', { id: t1.id, replies: 20, convos: 2, clients: 0 })).type, 'success');
	assert.equal((await get('/published/x/nope')).status, 404);
	// A read that began before a newer one saved a post must not take that post away
	store.prepare("INSERT INTO remote_post (user_id, platform, remote_id, account_id, url, text, kind, replies, at_epoch, epoch) VALUES (?, 'instagram', 'newer', '9', '', 'n', 'video', 0, ?, ?)").run(user, Date.now(), Date.now() + 60_000);
	ig.posts = ig.posts.filter((p) => p.id !== 'p2');
	await act('/settings/accounts?/count', {});
	assert.equal((await get('/published/instagram/p2')).status, 404, 'deleted there, gone here');
	assert.equal((await get('/published/instagram/newer')).status, 200);

	// TikTok: numbers only, both pages of them, and a key that renews itself
	const toTiktok = new URL((await get('/api/v1/social/tiktok/start')).headers.get('location'));
	assert.deepEqual([toTiktok.origin, toTiktok.searchParams.get('client_key'), toTiktok.searchParams.get('scope')], ['https://www.tiktok.com', 'tk', 'user.info.basic,user.info.profile,video.list']);
	assert.match(await callback('tiktok', toTiktok.searchParams.get('state')), /connected=%40baltha/);
	const clips = () => store.prepare("SELECT remote_id, text, url, replies, likes, views, picture IS NOT NULL AS pic FROM remote_post WHERE platform = 'tiktok' ORDER BY remote_id").all();
	await until(() => clips().length === 2 && clips().every((c) => c.pic), 'the first count');
	assert.deepEqual(clips()[0], { remote_id: '7001', text: 'Clip 7001', url: 'https://www.tiktok.com/@baltha/video/7001', replies: 3, likes: 8, views: 700, pic: 1 });
	store.prepare("UPDATE social_account SET expires_epoch = 1 WHERE platform = 'tiktok'").run();
	assert.equal((await act('/settings/accounts?/count', {})).type, 'success');
	assert.equal(tt.tokens, 2, 'renewed once');
	assert.ok(!(await (await get('/roadmap/s1')).text()).includes('open-id-tiktok'), 'nothing can be posted to it');
	const loggedClip = Number(store.prepare("INSERT INTO post_log (user_id, lesson_id, text, xp, day, posted_at) VALUES (?, 'clip', 'Clip', 0, date('now'), datetime('now')) RETURNING id").get(user).id);
	assert.equal((await act('/learn/review?/link', { id: loggedClip, link: 'https://vm.tiktok.com/ZMabc/' })).type, 'success', "the app's short link");
	store.prepare("INSERT INTO remote_post (user_id, platform, remote_id, account_id, url, text, kind, replies, at_epoch, epoch) VALUES (?, 'tiktok', 'old', 'open-id-tiktok', '', 'Old', 'video', 0, 1, 1)").run(user);
	tt.many = true;
	assert.equal((await act('/settings/accounts?/count', {})).type, 'success');
	assert.deepEqual([clips().length, clips().at(-1).remote_id], [65, 'old'], 'one older than this read stays');
	tt.many = false;
	tt.tokens = 9;
	assert.match(JSON.stringify(await act('/settings/accounts?/count', {})), /TikTok @baltha: sign in again/, 'an ended sign-in says so');

	// A restart in the middle of sending
	store.prepare("INSERT INTO publish (user_id, piece_id, platform, account_id, status, run, parts_json, state_json, epoch, started_epoch) VALUES (?, 'long', 'x', '77', 'sending', 'gone', '[]', '{\"ids\":[]}', 1, 1)").run(user);
	await stop();
	await start();
	await get('/roadmap/long');
	assert.equal(row('long').status, 'unsure');

	for (const page of ['/settings/accounts', '/roadmap/t1', '/roadmap/long', '/learn/bank', '/learn/review', '/published', '/published?on=x%3A%40baltha', '/published/x/100', '/published/instagram/p1', '/reach', '/reach?days=30&on=x%3A%40baltha', '/reach?days=365&by=likes&kind=video', '/reach?by=replies&on=x%3A%40baltha&on=tiktok%3A%40baltha', '/reach?days=nope&on=nope&by=nope&kind=nope', '/published/tiktok/7001']) assert.equal((await get(page)).status, 200, page);
	const exported = await (await get('/api/v1/me/export')).text();
	assert.ok(exported.includes('"@baltha"') && !/refresh"|"token"/.test(exported), 'the export has no sign-ins');
	ig.ended = true;
	assert.match(JSON.stringify(await act('/settings/accounts?/count', {})), /Instagram @escape: sign in again/, 'Meta ended the sign-in');
	assert.equal((await act('/settings/accounts?/forget', { platform: 'x', id: '77' })).type, 'success');
	assert.equal(store.prepare("SELECT COUNT(*) AS n FROM social_account WHERE platform = 'x'").get().n, 0);
	assert.equal(store.prepare("SELECT COUNT(*) AS n FROM remote_post WHERE platform = 'x'").get().n, 0);
	assert.ok(!/Bearer|x\d+ |access_token=|client_secret/.test(logs), 'nothing secret in the logs');
	console.log('social flow ok');
} catch (error) {
	console.error(error, '\n', logs.slice(-1500), '\n', seen.slice(-5));
	process.exitCode = 1;
} finally {
	child?.kill('SIGKILL');
	server.closeAllConnections();
	server.close();
}
