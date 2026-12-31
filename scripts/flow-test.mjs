/**
 * Proves ingest -> screens -> decision answer -> answers endpoint.
 * Builds must already exist (`npm run build`).
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import Database from 'better-sqlite3';
import { generateVAPIDKeys } from 'web-push';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const port = 3456;
const origin = `http://127.0.0.1:${port}`;
const token = crypto.randomBytes(24).toString('hex');
const sessionSecret = crypto.randomBytes(24).toString('hex');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pokedex-flow-'));
const dbPath = path.join(dir, 'pokedex.db');
const vapid = generateVAPIDKeys();
const sample = JSON.parse(fs.readFileSync(path.join(root, 'docs/example-payload.json'), 'utf8'));

const failures = [];
function check(cond, message) {
	if (!cond) {
		failures.push(message);
		console.error('FAIL', message);
	}
}

function addIso(iso, days) {
	const [y, m, d] = iso.split('-').map(Number);
	const date = new Date(Date.UTC(y, m - 1, d + days));
	const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
	const dd = String(date.getUTCDate()).padStart(2, '0');
	return `${date.getUTCFullYear()}-${mm}-${dd}`;
}

function seal(id) {
	const sig = crypto.createHmac('sha256', sessionSecret).update(id).digest('base64url');
	return `${id}.${sig}`;
}

async function api(pathname, { method = 'GET', body, bearer, cookie, sameOrigin } = {}) {
	const headers = {};
	if (sameOrigin) headers.origin = origin;
	if (body !== undefined) headers['content-type'] = 'application/json';
	if (bearer) headers.authorization = `Bearer ${bearer}`;
	if (cookie) headers.cookie = cookie;
	const response = await fetch(origin + pathname, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const text = await response.text();
	let json = null;
	try {
		json = JSON.parse(text);
	} catch {
		json = text;
	}
	return { status: response.status, json, text };
}

const hooks = [];
const wakes = [];
const webhook = http.createServer((req, res) => {
	const chunks = [];
	req.on('data', (chunk) => chunks.push(chunk));
	req.on('end', () => {
		const body = Buffer.concat(chunks).toString('utf8');
		if (req.url === '/wake') wakes.push({ body, auth: req.headers.authorization, version: req.headers['anthropic-version'] });
		else hooks.push({ body, sig: req.headers['x-pokedex-signature'] });
		res.writeHead(204);
		res.end();
	});
});
await new Promise((resolve) => webhook.listen(0, '127.0.0.1', resolve));
const hookPort = webhook.address().port;

const child = spawn('node', ['build'], {
	cwd: root,
	env: {
		...process.env,
		NODE_ENV: 'production',
		PORT: String(port),
		HOST: '127.0.0.1',
		ORIGIN: origin,
		DATABASE_PATH: dbPath,
		INGEST_TOKEN: token,
		SESSION_SECRET: sessionSecret,
		VAPID_PUBLIC_KEY: vapid.publicKey,
		VAPID_PRIVATE_KEY: vapid.privateKey,
		VAPID_SUBJECT: 'mailto:augusto@folderr.co',
		WEBAUTHN_RP_ID: '127.0.0.1',
		WEBAUTHN_RP_NAME: 'Pokedex',
		TZ: 'America/Sao_Paulo',
		DECISIONS_WEBHOOK_URL: `http://127.0.0.1:${hookPort}/hook`,
		CLAUDE_WAKE_URL: `http://127.0.0.1:${hookPort}/wake`,
		CLAUDE_WAKE_TOKEN: 'wake-token',
		CLAUDE_WAKE_QUIET_MS: '300',
		SEED_DEMO: '0'
	},
	stdio: ['ignore', 'pipe', 'pipe']
});
let logs = '';
child.stdout.on('data', (buf) => {
	logs += buf.toString();
});
child.stderr.on('data', (buf) => {
	logs += buf.toString();
});

async function waitHealth() {
	for (let i = 0; i < 50; i++) {
		try {
			const res = await fetch(`${origin}/api/health`);
			if (res.ok) return;
		} catch {
			/* starting */
		}
		await new Promise((r) => setTimeout(r, 100));
	}
	throw new Error('server did not become healthy\n' + logs);
}

try {
	if (!fs.existsSync(path.join(root, 'build/index.js'))) {
		throw new Error('Missing build/. Run npm run build first.');
	}
	await waitHealth();
	check(/POKEDEX_SETUP_CODE=[A-Z0-9]{4}-[A-Z0-9]{4}/.test(logs), 'setup code printed once');
	const setupCode = logs.match(/POKEDEX_SETUP_CODE=([A-Z0-9]{4}-[A-Z0-9]{4})/)?.[1];

	const health = await api('/api/v1/health');
	check(health.status === 200 && health.json.ok === true, 'health');

	async function raw(pathname) {
		const response = await fetch(origin + pathname, { redirect: 'manual' });
		const buf = Buffer.from(await response.arrayBuffer());
		return { status: response.status, headers: response.headers, buf };
	}
	function pngSize(buf) {
		return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
	}
	const touch = await raw('/apple-touch-icon.png');
	const precomposed = await raw('/apple-touch-icon-precomposed.png');
	const versionedTouch = await raw('/icons/apple-touch-icon-v5.png');
	const oldTouch = await raw('/icons/apple-touch-icon.png');
	const pngSig = '89504e470d0a1a0a';
	check(touch.status === 200 && touch.headers.get('content-type')?.startsWith('image/png'), 'root touch icon is a png');
	check(touch.headers.get('location') == null, 'root touch icon is not a redirect');
	check(touch.buf.subarray(0, 8).toString('hex') === pngSig, 'root touch icon png signature');
	check(pngSize(touch.buf).width === 180 && pngSize(touch.buf).height === 180, 'root touch icon is 180');
	check(touch.headers.get('cache-control') === 'public, max-age=300, must-revalidate', 'root touch icon cache');
	check(precomposed.status === 200 && precomposed.buf.equals(touch.buf), 'precomposed touch icon matches');
	check(
		precomposed.headers.get('cache-control') === 'public, max-age=300, must-revalidate',
		'precomposed touch icon cache'
	);
	check(versionedTouch.status === 200 && versionedTouch.buf.equals(touch.buf), 'versioned touch icon matches');
	check(
		versionedTouch.headers.get('cache-control') === 'public, max-age=31536000, immutable',
		'versioned touch icon cache'
	);
	check(oldTouch.status === 404, 'old touch icon path is gone');
	check(!String(oldTouch.headers.get('location') || '').includes('login'), 'old touch icon does not redirect to login');
	const manifestRes = await raw('/manifest.webmanifest');
	check(manifestRes.status === 200, 'manifest is public');
	check(manifestRes.headers.get('cache-control') === 'no-cache, no-store, must-revalidate', 'manifest is not cached');
	check(manifestRes.headers.get('cdn-cache-control') === 'no-store', 'manifest cdn cache');
	check(manifestRes.headers.get('cloudflare-cdn-cache-control') === 'no-store', 'manifest cloudflare cache');
	const manifest = JSON.parse(manifestRes.buf.toString('utf8'));
	check(manifest.background_color === '#FBF7F3' && manifest.theme_color === '#FBF7F3', 'manifest background defaults to light');
	check(
		manifest.icons.every((icon) => icon.src.includes('-v5.')),
		'manifest icons are versioned'
	);
	check(!manifest.icons.some((icon) => icon.src === '/icons/icon-192.png'), 'manifest dropped the old icon url');
	const login = await raw('/login');
	const loginHtml = login.buf.toString('utf8');
	check(login.status === 200, 'login page');
	check(login.headers.get('cache-control') === 'no-cache, no-store, must-revalidate', 'html is not cached');
	check(login.headers.get('cdn-cache-control') === 'no-store', 'html cdn cache');
	check(login.headers.get('cloudflare-cdn-cache-control') === 'no-store', 'html cloudflare cache');
	const sw = await raw('/service-worker.js');
	check(sw.status === 200 && sw.buf.toString('utf8').includes("const CACHE = 'pokedex-v14'"), 'service worker is served');
	check(sw.headers.get('cache-control') === 'no-cache, no-store, must-revalidate', 'service worker is not cached');
	check(sw.headers.get('cdn-cache-control') === 'no-store', 'service worker cdn cache');
	check(sw.headers.get('cloudflare-cdn-cache-control') === 'no-store', 'service worker cloudflare cache');
	const immutableFile = (() => {
		const base = path.join(root, 'build/client/_app/immutable');
		const stack = [base];
		while (stack.length) {
			const dir = stack.pop();
			for (const name of fs.readdirSync(dir)) {
				const full = path.join(dir, name);
				if (fs.statSync(full).isDirectory()) stack.push(full);
				else if (!name.endsWith('.map')) return full;
			}
		}
		return null;
	})();
	check(immutableFile != null, 'build has an immutable asset');
	if (immutableFile) {
		const rel =
			'/' + path.relative(path.join(root, 'build/client'), immutableFile).split(path.sep).join('/');
		const hashed = await raw(rel);
		check(
			hashed.status === 200 && hashed.headers.get('cache-control') === 'public,max-age=31536000,immutable',
			`immutable asset stays cached (${hashed.headers.get('cache-control')})`
		);
	}
	check(loginHtml.includes('href="/icons/apple-touch-icon-v5.png"'), 'login head links the versioned touch icon');
	check(loginHtml.includes('sizes="180x180"'), 'touch icon declares 180');
	check(loginHtml.includes('href="/manifest.webmanifest?v=v5"'), 'manifest link is versioned');
	check(!loginHtml.includes('href="/icons/apple-touch-icon.png"'), 'login head dropped the old touch icon');
	check(!loginHtml.includes('apple-touch-startup-image'), 'a system theme has no launch image');
	const lightLogin = await fetch(origin + '/login', {
		headers: { cookie: 'pokedex-theme=light' },
		redirect: 'manual'
	});
	const lightHtml = await lightLogin.text();
	const startup = lightHtml.match(/<link rel="apple-touch-startup-image"[^>]*>/g) || [];
	check(lightLogin.status === 200 && startup.length === 1, 'light theme emits one startup image');
	check(startup[0]?.includes('/icons/startup-750x1334-v5.png') === true, 'light startup image');
	check(!startup[0]?.includes('prefers-color-scheme'), 'startup image ignores system dark mode');
	check(lightHtml.includes('content="#FBF7F3"'), 'light theme-color');
	const darkLogin = await fetch(origin + '/login', {
		headers: { cookie: 'pokedex-theme=dark' },
		redirect: 'manual'
	});
	const darkHtml = await darkLogin.text();
	check(darkHtml.includes('/icons/startup-750x1334-dark-v5.png'), 'dark startup image');
	check(darkHtml.includes('content="#1C1916"'), 'dark theme-color');
	const darkManifestRes = await fetch(origin + '/manifest.webmanifest', {
		headers: { cookie: 'pokedex-theme=dark' }
	});
	const darkManifest = await darkManifestRes.json();
	check(
		darkManifest.background_color === '#1C1916' && darkManifest.theme_color === '#1C1916',
		'manifest colors follow the cookie'
	);
	check((darkManifestRes.headers.get('vary') || '').toLowerCase().includes('cookie'), 'manifest varies on the cookie');
	const icon192 = await raw('/icons/icon-192-v5.png');
	check(icon192.status === 200 && pngSize(icon192.buf).width === 192, 'manifest 192 icon');
	const startupPng = await raw('/icons/startup-750x1334-v5.png');
	check(
		startupPng.status === 200 && pngSize(startupPng.buf).width === 750 && pngSize(startupPng.buf).height === 1334,
		'SE launch image'
	);

	const denied = await api('/api/v1/ingest', { method: 'POST', bearer: 'nope', body: {} });
	check(denied.status === 401, 'bad token is 401');

	const invalid = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: { id: 'x', type: 'nope' }
	});
	check(invalid.status === 400 && invalid.json.error === 'invalid_payload', 'invalid payload is 400');

	const created = await api('/api/v1/ingest', { method: 'POST', bearer: token, body: sample });
	check(created.status === 200 && created.json.brief_id === sample.id && created.json.pushed === 0, 'ingest ok');

	const pushDenied = await api('/api/v1/push/test', { method: 'POST' });
	check(pushDenied.status === 401, 'push test without a token is 401');
	const pushTest = await api('/api/v1/push/test', { method: 'POST', bearer: token });
	check(
		pushTest.status === 200 && pushTest.json.pushed === 0 && Array.isArray(pushTest.json.results) && pushTest.json.results.length === 0,
		'push test with no devices'
	);
	check(!pushTest.text.includes('p256dh') && !pushTest.text.includes(vapid.privateKey), 'push test leaks no keys');

	const alias = await api('/api/ingest', {
		method: 'POST',
		bearer: token,
		body: { ...sample, id: 'brief-alias', title: 'alias' }
	});
	check(alias.status === 200, 'unversioned ingest alias');

	const db = new Database(dbPath);
	const user = db.prepare('SELECT id FROM user LIMIT 1').get();
	const sessionId = crypto.randomUUID();
	const now = new Date().toISOString();
	const exp = new Date(Date.now() + 30 * 864e5).toISOString();
	db.prepare(
		'INSERT INTO session (id, user_id, created_at, expires_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)'
	).run(sessionId, user.id, now, exp, now, 'flow-test');
	db.prepare('UPDATE user SET onboarding_done = 1 WHERE id = ?').run(user.id);
	db.close();
	const cookie = `pokedex_session=${seal(sessionId)}`;

	const pushSession = await api('/api/v1/push/test', { method: 'POST', cookie });
	check(pushSession.status === 200 && pushSession.json.pushed === 0, 'signed-in push test');

	const today = await api('/api/v1/today', { cookie });
	check(today.json.today?.lesson?.includes('Origin-story'), 'today screen');
	const zoneToday = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'America/Sao_Paulo',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(new Date());
	const todayLabel = new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/Sao_Paulo',
		weekday: 'long',
		month: 'short',
		day: 'numeric'
	}).format(new Date());
	const todayPage = await api('/today', { cookie });
	check(todayPage.status === 200, 'today page');
	check(todayPage.text.includes(todayLabel), `today page shows ${todayLabel}`);
	check(todayPage.text.includes('Decide US website pricing'), 'a pending decision is on today');
	check(todayPage.text.includes('>Approve<'), 'the decision offers a choice');
	if (zoneToday < '2026-11-23') {
		check(todayPage.text.includes('Prep day'), 'prep day before the brief');
		check(todayPage.text.includes('— in ') || todayPage.text.includes('tomorrow'), 'prep countdown');
		check(!todayPage.text.includes('Monday, Nov 23, 2026'), 'brief date is not presented as today');
	} else if (zoneToday === '2026-11-23') {
		check(todayPage.text.includes('Origin-story'), 'lesson shows on its own day');
	}
	const weekPage = await api('/week', { cookie });
	check(weekPage.status === 200 && weekPage.text.includes('This week'), 'week page');
	check(!weekPage.text.includes('Nothing scheduled'), 'week is a list, not an empty calendar');
	const theme = await api('/api/v1/me/theme', { method: 'POST', cookie, body: { theme: 'dark' } });
	check(theme.status === 200 && theme.json.theme === 'dark', 'theme saved');
	const me = await api('/api/v1/me', { cookie });
	check(me.json.theme === 'dark', 'theme on profile');
	const badTheme = await api('/api/v1/me/theme', { method: 'POST', cookie, body: { theme: 'blue' } });
	check(badTheme.status === 400, 'bad theme rejected');
	await api('/api/v1/me/theme', { method: 'POST', cookie, body: { theme: 'system' } });
	const week = await api('/api/v1/week', { cookie });
	check(week.json.items?.length === 5, 'week screen has 5 shots');
	{
		const weekStart = (() => {
			const [y, m, d] = zoneToday.split('-').map(Number);
			const index = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
			const delta = index === 0 ? -6 : 1 - index;
			return addIso(zoneToday, delta);
		})();
		const weekEnd = addIso(weekStart, 6);
		const inWeek = week.json.items.filter((item) => item.date >= weekStart && item.date <= weekEnd);
		for (const item of week.json.items) {
			const link = weekPage.text.split(`href="/week/${item.id}"`)[1]?.split('</a>')[0];
			check(Boolean(link) === inWeek.includes(item), `${item.title} is on the week page only in its own week`);
			if (link) check(link.includes(', done') === item.done, `${item.title} shows if it is done`);
		}
	}
	const todos = await api('/api/v1/todos', { cookie });
	check(todos.json.items?.some((item) => item.id === 'cf-cal' && item.done === false), 'todo open');
	const study = await api('/api/v1/study', { cookie });
	check(study.json.study.blocks.length === 4, 'study blocks');
	check(study.json.reels_rules.blocks.length === 2, 'reels rules on study');
	const decisions = await api('/api/v1/decisions', { cookie });
	check(decisions.json.decisions?.[0]?.status === 'pending', 'decision pending');

	const toggled = await api('/api/v1/todos/cf-cal/toggle', { method: 'POST', cookie });
	check(toggled.status === 200 && toggled.json.item.done === true, 'toggle todo');

	const answered = await api('/api/v1/decisions/dec-us-pricing-2026-11/answer', {
		method: 'POST',
		cookie,
		body: {
			action: 'approved',
			comment: 'Keep US$5k–10k and sell Portal as founding-client early access.'
		}
	});
	check(answered.status === 200 && answered.json.answer.action === 'approved', 'decision answer');
	check(/-03:00$/.test(answered.json.answer.answered_at), 'answer timestamp in Sao Paulo');

	const needsComment = await api('/api/v1/decisions/dec-us-pricing-2026-11/answer', {
		method: 'POST',
		cookie,
		body: { action: 'commented', comment: '   ' }
	});
	check(needsComment.status === 400, 'empty comment rejected');

	for (let i = 0; i < 30 && hooks.length === 0; i++) {
		await new Promise((r) => setTimeout(r, 100));
	}
	check(hooks.length === 1, 'webhook delivered');
	if (hooks[0]) {
		const mac = crypto.createHmac('sha256', token).update(hooks[0].body).digest('hex');
		check(hooks[0].sig === `sha256=${mac}`, 'webhook HMAC');
		const payload = JSON.parse(hooks[0].body);
		check(payload.action === 'approved' && payload.id === 'dec-us-pricing-2026-11', 'webhook body');
	}

	const answers = await api('/api/v1/decisions/answers?since=2020-01-01T00:00:00Z', { bearer: token });
	check(answers.status === 200 && answers.json.answers.length === 1, 'answers endpoint');
	check(answers.json.answers[0].comment.includes('founding-client'), 'answer comment returned');
	check(answers.json.answers[0].option === 'Approve', 'answer exposes the chosen option');
	const future = await api('/api/v1/decisions/answers?since=2999-01-01T00:00:00Z', { bearer: token });
	check(future.json.answers.length === 0, 'since filter');
	const aliasAnswers = await api('/api/decisions/answers', { bearer: token });
	check(aliasAnswers.status === 200 && aliasAnswers.json.answers.length === 1, 'answers alias');

	const second = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: {
			id: sample.id,
			type: 'daily',
			for_date: '2026-11-23',
			today: { lesson: 'Updated lesson title' },
			todos: { items: [{ id: 'cf-cal', text: 'Updated cloudflare task', done: false }] },
			decisions: [{ id: 'dec-us-pricing-2026-11', title: 'This title must not stick', detail: 'nope' }]
		}
	});
	check(second.status === 200, 'second ingest');
	const today2 = await api('/api/v1/today', { cookie });
	check(today2.json.today.lesson === 'Updated lesson title', 'today replaced');
	const todos2 = await api('/api/v1/todos', { cookie });
	const cloud = todos2.json.items.find((item) => item.id === 'cf-cal');
	check(cloud?.done === true && cloud.text === 'Updated cloudflare task', 'tick survives ingest');

	const readback = await api('/api/v1/todos', { bearer: token });
	check(readback.status === 200 && Array.isArray(readback.json.items), 'todo readback');
	const cfTick = readback.json.items.find((item) => item.kind === 'todo' && item.id === 'cf-cal');
	check(cfTick?.done === true && typeof cfTick.done_at === 'string' && cfTick.done_at.includes('T'), 'readback has the todo tick');
	const record = readback.json.items.find((item) => item.kind === 'checklist' && item.id === 'record');
	check(record?.parent_id === 'cf-cal' && record.parent_kind === 'todo' && record.done === false && record.done_at === null, 'checklist readback');
	const shotTick = readback.json.items.find((item) => item.kind === 'week' && item.id === '2026-11-23-origin');
	check(shotTick?.done === false && shotTick.parent_id === null, 'week shot readback');
	const sessionList = await api('/api/v1/todos', { cookie });
	check(sessionList.json.items?.some((item) => item.id === 'cf-cal' && item.text), 'session todo list stays the phone shape');
	const badSince = await api('/api/v1/todos?since=not-a-date', { bearer: token });
	check(badSince.status === 400 && badSince.json.error === 'invalid_since', 'bad since');

	const sinceMark = new Date().toISOString();
	const flipped = await api('/api/v1/checklist/toggle', {
		method: 'POST',
		cookie,
		body: { parent_kind: 'todo', parent_id: 'cf-cal', id: 'record' }
	});
	check(flipped.status === 200 && flipped.json.item.done === true && typeof flipped.json.item.done_at === 'string', 'checklist tick');
	const since = await api(`/api/v1/todos?since=${encodeURIComponent(sinceMark)}`, { bearer: token });
	check(since.json.items.some((item) => item.id === 'record' && item.done === true), 'since returns the checklist change');
	check(!since.json.items.some((item) => item.id === 'esim'), 'since skips an untouched todo');

	const keepGuide = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: {
			id: 'brief-guide-keep',
			type: 'ad_hoc',
			todos: {
				items: [
					{
						id: 'cf-cal',
						text: 'Updated cloudflare task',
						guide: {
							summary: 'Point cal.folderr.co at the server, then stop. The first Cal.com visit is a separate task.',
							checklist: [
								{ id: 'record', text: 'A record saved, DNS only' },
								{ id: 'resolve', text: 'cal.folderr.co answers that address' }
							]
						}
					}
				]
			}
		}
	});
	check(keepGuide.status === 200, 'guide reingest');
	const keptTicks = await api('/api/v1/todos', { bearer: token });
	check(
		keptTicks.json.items.find((item) => item.id === 'record' && item.kind === 'checklist')?.done === true,
		'checklist tick survives reingest'
	);
	const stillDone = keptTicks.json.items.find((item) => item.id === 'cf-cal' && item.kind === 'todo');
	check(stillDone?.done === true, 'todo tick survives a guide reingest');

	const weekToggled = await api('/api/v1/week/2026-11-23-origin/toggle', { method: 'POST', cookie });
	check(weekToggled.status === 200 && weekToggled.json.item.done === true, 'week tick');
	const weekKept = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: {
			id: 'brief-week-keep',
			type: 'weekly',
			week: { items: [{ id: '2026-11-23-origin', title: 'Film the origin-story long-form' }] }
		}
	});
	check(weekKept.status === 200, 'week reingest');
	const weekTicks = await api('/api/v1/todos', { bearer: token });
	const originTick = weekTicks.json.items.find((item) => item.kind === 'week' && item.id === '2026-11-23-origin');
	check(originTick?.done === true && typeof originTick.done_at === 'string', 'week tick survives reingest');
	const film = await api('/week/2026-11-23-origin', { cookie });
	check(film.status === 200 && film.text.includes('Read the script'), 'week detail keeps the script');
	const planPage = await api('/week/plan', { cookie });
	check(planPage.status === 200 && planPage.text.includes('Logbook launch'), 'plan page');
	const todoDetail = await api('/you/cf-cal', { cookie });
	check(todoDetail.status === 200 && todoDetail.text.includes('Point cal.folderr.co'), 'todo detail');
	const decisions2 = await api('/api/v1/decisions', { cookie });
	check(
		decisions2.json.decisions[0].title === 'Decide US website pricing',
		'answered decision is not rewritten'
	);

	const weekOnly = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: {
			id: 'brief-week',
			type: 'weekly',
			week: { intro: 'Friday plan', items: [{ id: 'one', lead: 'Fri', title: 'Only shot' }] }
		}
	});
	check(weekOnly.status === 200, 'weekly kind');
	const week2 = await api('/api/v1/week', { cookie });
	check(week2.json.items.length === 1 && week2.json.intro === 'Friday plan', 'week replaced');

	const lostA = addIso(zoneToday, -2);
	const lostB = addIso(zoneToday, -1);
	const later = addIso(zoneToday, 1);
	const idA = `${addIso(zoneToday, 10)}-a`;
	const idB = `${addIso(zoneToday, 11)}-b`;
	const idC = `${addIso(zoneToday, 12)}-c`;
	const idTask = `${addIso(zoneToday, 10)}-task`;
	const doneAt = '2001-02-02T00:00:00.000Z';
	const holdAt = '2001-03-03T00:00:00.000Z';
	const slidePlan = {
		id: 'brief-slide',
		type: 'weekly',
		week: {
			items: [
				{
					id: idA,
					title: 'Keep the day',
					guide: { summary: 'One take after a lost day.', script: 'Say the line.', steps: [{ title: 'Stand here' }] }
				},
				{ id: idB, title: 'Already done' },
				{ id: idC, title: 'After that' }
			]
		},
		todos: {
			items: [
				{ id: idTask, text: 'Call them' },
				{ id: 'hold-tick', text: 'Leave this tick' }
			]
		}
	};
	{
		// These posts sit on top of the ingest budget. Clear it so the
		// later posts, and the 429 check at the end, still run.
		const scheduleDb = new Database(dbPath);
		scheduleDb.prepare(`DELETE FROM rate_limit WHERE bucket LIKE 'ingest:%'`).run();
		scheduleDb.close();
	}
	const slidePost = await api('/api/v1/ingest', { method: 'POST', bearer: token, body: slidePlan });
	check(slidePost.status === 200, `future plan ingest (${slidePost.status})`);
	{
		const scheduleDb = new Database(dbPath);
		scheduleDb.prepare('UPDATE week_item SET base_date = ?, scheduled_on = NULL WHERE ingest_id = ? AND is_current = 1').run(lostA, idA);
		scheduleDb.prepare('UPDATE week_item SET base_date = ?, scheduled_on = NULL, done = 1, done_at = ? WHERE ingest_id = ? AND is_current = 1').run(lostB, doneAt, idB);
		scheduleDb.prepare('UPDATE week_item SET base_date = ?, scheduled_on = NULL WHERE ingest_id = ? AND is_current = 1').run(later, idC);
		scheduleDb.prepare('UPDATE todo SET base_date = ?, scheduled_on = NULL WHERE id = ?').run(lostA, idTask);
		scheduleDb.prepare('UPDATE todo SET done = 1, done_at = ? WHERE id = ?').run(holdAt, 'hold-tick');
		scheduleDb.close();
	}
	const slideAgain = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: {
			id: 'brief-slide-2',
			type: 'weekly',
			week: {
				items: [
					{ id: idA, title: 'Keep the day' },
					{ id: idB, title: 'Already done' },
					{ id: idC, title: 'After that' }
				]
			},
			todos: {
				items: [
					{ id: idTask, text: 'Call them' },
					{ id: 'hold-tick', text: 'Leave this tick', done: false }
				]
			}
		}
	});
	check(slideAgain.status === 200, `reingest after a lost day (${slideAgain.status} ${typeof slideAgain.text === 'string' ? slideAgain.text.slice(0, 180) : ''})`);
	const readSchedule = () => {
		const scheduleDb = new Database(dbPath);
		const week = scheduleDb.prepare('SELECT ingest_id, base_date, scheduled_on, done, done_at, guide_json FROM week_item WHERE is_current = 1').all();
		const todos = scheduleDb.prepare('SELECT id, base_date, scheduled_on, done, done_at FROM todo WHERE id IN (?, ?)').all(idTask, 'hold-tick');
		scheduleDb.close();
		return { week, todos };
	};
	const slid = readSchedule();
	const shotOf = (rows, id) => rows.find((row) => row.ingest_id === id);
	const todoOf = (rows, id) => rows.find((row) => row.id === id);
	const shown = (row) => row.scheduled_on || row.base_date;
	check(shown(shotOf(slid.week, idA)) === zoneToday, 'lost shot moves to today');
	check(shown(shotOf(slid.week, idB)) === lostB && shotOf(slid.week, idB).done === 1 && shotOf(slid.week, idB).done_at === doneAt, 'done shot stays put');
	check(shown(shotOf(slid.week, idC)) === addIso(zoneToday, 2), 'later shot follows in order');
	check(shown(todoOf(slid.todos, idTask)) === addIso(zoneToday, 1), 'lost task takes the next free day');
	check(todoOf(slid.todos, 'hold-tick').done === 1 && todoOf(slid.todos, 'hold-tick').done_at === holdAt, 'ingest does not reset a done tick');
	check(String(shotOf(slid.week, idA).guide_json).includes('Say the line.'), 'omitted guide survives the reingest');
	check(slid.week.length === 3, 'nothing dropped from the shot list');

	const home = await api('/today', { cookie });
	check(home.status === 200 && home.text.includes('Keep the day') && home.text.includes('Stand here'), 'home leads with today and the guide');
	check(home.text.includes('Read the script'), 'home opens the script');
	const noted = await api('/api/v1/steps/comment', {
		method: 'POST',
		cookie,
		body: { parent_kind: 'week', parent_id: idA, index: 0, text: 'Light was flat' }
	});
	check(noted.status === 200 && noted.json.step?.comment === 'Light was flat', 'step comment saved');
	const withNotes = await api('/api/v1/todos', { bearer: token });
	const notedShot = withNotes.json.items.find((item) => item.kind === 'week' && item.id === idA);
	check(
		notedShot?.steps?.[0]?.index === 0 &&
			notedShot.steps[0].comment === 'Light was flat' &&
			typeof notedShot.steps[0].updated_at === 'string',
		'todos readback includes the step comment'
	);
	check(notedShot?.date === zoneToday, 'todos readback includes the scheduled date');

	const slideKept = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: {
			id: 'brief-slide-3',
			type: 'weekly',
			week: {
				items: [
					{ id: idA, title: 'Keep the day', date: addIso(zoneToday, 40) },
					{ id: idB, title: 'Already done' },
					{ id: idC, title: 'After that' }
				]
			},
			todos: {
				items: [
					{ id: idTask, text: 'Call them', date: lostA },
					{ id: 'hold-tick', text: 'Leave this tick' }
				]
			}
		}
	});
	check(
		slideKept.status === 200,
		`explicit date ingest (${slideKept.status} ${typeof slideKept.text === 'string' ? slideKept.text.slice(0, 180) : ''})`
	);
	const afterDate = readSchedule();
	const movedA = shotOf(afterDate.week, idA);
	check(movedA.base_date === addIso(zoneToday, 40) && movedA.scheduled_on === null, 'a new date clears the override');
	check(shotOf(afterDate.week, idB).done === 1 && shotOf(afterDate.week, idB).done_at === doneAt, 'done tick still untouched');
	check(shown(shotOf(afterDate.week, idC)) === addIso(zoneToday, 2), 'omitted date keeps the slid day');
	check(shown(todoOf(afterDate.todos, idTask)) === addIso(zoneToday, 1), 'repeating the plan date keeps the override');
	check(todoOf(afterDate.todos, 'hold-tick').done_at === holdAt, 'hold tick still untouched');

	const studyStill = await api('/api/v1/study', { cookie });
	check(studyStill.json.reels_rules.blocks.length === 2, 'weekly post left reels rules');

	const clearReels = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: { id: 'brief-reels-clear', type: 'ad_hoc', reels_rules: { blocks: [] } }
	});
	check(clearReels.status === 200, 'clear reels');
	const studyAfter = await api('/api/v1/study', { cookie });
	check(studyAfter.json.reels_rules.blocks.length === 0, 'reels cleared');
	check(studyAfter.json.study.blocks.length === 4, 'study kept');

	// Tasks carry an area, a brand, a channel and XP, and a finished one pays.
	const quest = (await api('/api/v1/todos', { cookie })).json.items.find((item) => item.id === 'film-week');
	check(quest?.area === 'create' && quest.channel === 'YouTube' && quest.xp === 20, 'task labels and default XP');
	const xpOn = async () => Number((await api('/learn', { cookie })).text.match(/<b[^>]*>(\d+)<\/b>\s*<span[^>]*>XP/)?.[1] ?? NaN);
	const xpBefore = await xpOn();
	const wasDone = quest.done;
	await api('/api/v1/todos/film-week/toggle', { method: 'POST', cookie });
	check((await xpOn()) - xpBefore === (wasDone ? -20 : 20), 'a finished task pays its XP, and unticking takes it back');
	await api('/api/v1/todos/film-week/toggle', { method: 'POST', cookie });
	check((await xpOn()) === xpBefore, 'XP follows the tick');

	// The signed-in way to load briefs: a list applied in order, all or nothing.
	const reset = { id: 'load-reset', type: 'ad_hoc', todos: { items: [] } };
	const noSession = await api('/api/v1/me/brief', { method: 'POST', sameOrigin: true, body: { id: 'x', type: 'ad_hoc' } });
	check((await api('/api/v1/me/brief', { method: 'POST', cookie, body: reset })).status === 403, 'brief load refuses another origin');
	check(noSession.status === 401, 'brief load needs a session');
	const badLoad = await api('/api/v1/me/brief', { method: 'POST', cookie, sameOrigin: true, body: [reset, { id: 'load-bad', type: 'nope' }] });
	check(badLoad.status === 400 && badLoad.json.issues[0].path.startsWith('1.'), 'bad brief file rejected');
	check((await api('/api/v1/todos', { cookie })).json.items.length > 0, 'bad brief file changed nothing');
	const loaded = await api('/api/v1/me/brief', {
		method: 'POST',
		cookie,
		sameOrigin: true,
		body: [reset, { id: 'load-new', type: 'ad_hoc', todos: { items: [{ id: 'load-one', text: 'Loaded from Settings' }] } }]
	});
	check(loaded.status === 200 && loaded.json.brief_ids.length === 2, 'brief file loaded');
	const loadedTodos = (await api('/api/v1/todos', { cookie })).json.items;
	check(loadedTodos.length === 1 && loadedTodos[0].text === 'Loaded from Settings', 'old tasks archived, new one in');

	// Pieces, media, edited tasks and notes, end to end.
	const form = (pathname, fields) =>
		fetch(origin + pathname, { method: 'POST', redirect: 'manual', headers: { cookie, origin, accept: 'application/json', 'x-sveltekit-action': 'true' }, body: new URLSearchParams(fields) }).then((r) => r.json());
	const media = (name, init = {}) => fetch(`${origin}/api/v1/media/${name}`, init);
	const png = Buffer.from('89504e470d0a1a0a0001020304', 'hex');
	const auth = { authorization: `Bearer ${token}`, 'content-type': 'image/png' };
	check((await media('cp-1.png', { method: 'PUT', body: png })).status === 401, 'media upload needs the token');
	check((await media('cp-1.svg', { method: 'PUT', body: png, headers: auth })).status === 400, 'media refuses other types');
	check((await media('..%2Fcp-1.png', { method: 'PUT', body: png, headers: auth })).status !== 200, 'media refuses a path');
	check((await media('cp-1.png', { method: 'PUT', body: png, headers: auth })).status === 200, 'media upload');
	check((await media('cp-1.png')).status === 401, 'media needs a session');
	const tag = (await media('cp-1.png', { headers: { cookie } })).headers.get('etag');
	check((await media('cp-1.png', { headers: { cookie, 'if-none-match': tag } })).status === 304, 'an unchanged file is not sent again');
	const part = await media('cp-1.png', { headers: { cookie, range: 'bytes=2-5' } });
	check(part.status === 206 && part.headers.get('content-range') === `bytes 2-5/${png.length}` && Buffer.from(await part.arrayBuffer()).equals(png.subarray(2, 6)), 'media answers a range');
	check(part.headers.get('content-encoding') === 'identity' && part.headers.get('content-length') === '4', 'media tells the proxy not to compress it');
	const pieces = (text, more = {}) => ({
		id: 'pieces-1',
		type: 'ad_hoc',
		pieces: [
			{ id: 'cp-1', title: 'First checkpoint', channel: 'X', format: 'x-story', part: 'Ground', post_on: addIso(zoneToday, -1), posts: [{ text, media: ['cp-1.png'] }, { text: 'Reply' }], ...more },
			{ id: 'cp-2', title: 'Second checkpoint', part: 'Ground', post_on: zoneToday, posts: [{ label: 'Script 1: Start', text: 'Two' }, { label: 'Caption', text: 'Three' }] }
		],
		notes: [{ id: 'note-1', text: 'Your first checkpoint is ready', about: { kind: 'piece', id: 'cp-1' } }]
	});
	const load = (body) => api('/api/v1/me/brief', { method: 'POST', cookie, sameOrigin: true, body });
	const rows = (sql, ...args) => {
		const read = new Database(dbPath, { readonly: true });
		const out = read.prepare(sql).all(...args);
		read.close();
		return out;
	};
	check((await load(pieces('Draft'))).status === 200, 'pieces load');
	check((await form('/roadmap/cp-1?/save', [['text', 'My words'], ['text', 'My reply']])).type === 'success', 'piece edit');
	await load(pieces('Draft again'));
	const pieceText = () => JSON.parse(rows("SELECT posts_json FROM piece WHERE id = 'cp-1'")[0].posts_json);
	check(pieceText()[0].text === 'My words' && pieceText()[0].media[0] === 'cp-1.png', 'a later brief keeps an edited piece');
	await load(pieces('Agreed text', { replace_edit: true }));
	check(pieceText()[0].text === 'Agreed text', 'replace_edit writes over an edited piece');
	check(rows("SELECT id FROM note WHERE ext_id = 'note-1'").length === 1, 'a note is loaded once');
	const html = async (page) => (await fetch(origin + page, { headers: { cookie } })).text();
	check(!(await html('/week')).includes('thumb-cp-1.webp'), 'a piece without a light picture shows its channel');
	await media('thumb-cp-1.webp', { method: 'PUT', body: png, headers: { ...auth, 'content-type': 'image/webp' } });
	const weekWithPiece = await html('/week');
	check(weekWithPiece.includes('/roadmap/cp-1') && weekWithPiece.includes('>Post it<') && weekWithPiece.includes('thumb-cp-1.webp'), 'the late piece shows under today in the week');
	check((await html('/roadmap')).includes('thumb-cp-1.webp'), 'the roadmap shows light pictures');
	const formats = await html('/learn/formats');
	const listed = formats.slice(formats.indexOf('class="jump')).split('</main>')[0];
	check((await html('/learn')).includes('href="/learn/formats"') && formats.includes('app-shell') && listed.includes('href="/roadmap/cp-1"') && !listed.includes('href="/roadmap/cp-2"'), 'Formats opens from Learn, inside the app, and lists the stories that name one');
	check((await html('/roadmap/cp-1')).includes('/learn/formats#x-story') && !(await html('/roadmap/cp-2')).includes('/learn/formats#'), 'a piece links to the structure it copies');
	const postedBefore = rows('SELECT COUNT(*) AS c FROM post_log')[0].c;
	check((await form('/roadmap/cp-1?/posted', {})).type === 'success' && (await form('/roadmap/cp-1?/posted', {})).type === 'failure', 'a piece posts once');
	check(rows('SELECT COUNT(*) AS c FROM post_log')[0].c === postedBefore + 1, 'a posted piece lands in the log once');
	check(!(await (await fetch(`${origin}/learn/bank`, { headers: { cookie } })).text()).includes('From the Roadmap, ready to post today'), 'one piece a day');
	await form('/roadmap/cp-1?/unpost', {});
	check(rows('SELECT COUNT(*) AS c FROM post_log')[0].c === postedBefore, 'taking a post back removes its XP');

	// The Bank: a post made right now, and the day that brings it to the Roadmap.
	const start = async (text, target) => (await form('/learn/bank?/start', { text, target })).location?.split('/').at(-1);
	const dish = (id) => rows('SELECT post_on, edited_epoch, posts_json FROM piece WHERE id = ?', id)[0];
	check((await form('/learn/bank?/start', { text: ' ', target: 'x' })).type === 'failure', 'a post in the Bank needs words');
	const reel = await start('Light sells the room\nI saw it today', 'instagram');
	check(JSON.parse(dish(reel).posts_json).map((p) => p.label).join() === 'Script,Caption' && dish(reel).post_on === null, 'a video starts with its script and no day');
	const line = await start('One true line', 'x');
	const seen = await (await fetch(`${origin}/api/v1/posts`, { headers: { authorization: `Bearer ${token}` } })).json();
	check(seen.bank.length === 2 && seen.bank.every((d) => d.stage === 'idea' && !d.ready) && seen.free_day >= zoneToday, 'Claude sees what waits in the Bank');
	check((await html('/roadmap')).includes('2 posts of yours wait') && !(await html('/roadmap')).includes(`href="/roadmap/${line}"`), 'the Roadmap says what waits and does not list it');
	check((await form(`/roadmap/${line}?/serve`, { day: addIso(zoneToday, -1) })).type === 'failure', 'a day that is over is refused');
	check((await form('/learn/bank?/serve', { id: 'cp-2', day: addIso(zoneToday, 9) })).type === 'failure', "Claude's pieces keep their day");
	const served = (await api('/api/v1/ingest', { method: 'POST', bearer: token, body: { id: 'serve-1', type: 'ad_hoc', serve: [{ id: line, post_on: addIso(zoneToday, 5) }, { id: 'cp-2', post_on: addIso(zoneToday, 5) }] } })).json;
	check(dish(line).post_on === addIso(zoneToday, 5) && served.kept.serve.join() === 'cp-2' && JSON.parse(dish(line).posts_json)[0].text === 'One true line', 'Claude gives it a day and nothing else');
	check((await html('/roadmap')).includes(`href="/roadmap/${line}"`), 'with a day it stands on the Roadmap');
	await load({ id: 'serve-2', type: 'ad_hoc', serve: [{ id: line, post_on: addIso(zoneToday, 7) }] });
	check(dish(line).post_on === addIso(zoneToday, 5), 'a day it has already stays');
	check((await form(`/roadmap/${line}?/bank`, {})).type === 'success' && dish(line).post_on === null, 'and it goes back to the Bank');
	await load({ id: 'serve-3', type: 'ad_hoc', serve: [{ id: line, post_on: addIso(zoneToday, 7) }, { id: reel, post_on: addIso(zoneToday, -3) }] });
	check(dish(line).post_on === null && dish(reel).post_on === null, 'what you took back stays, and a day that is over is refused');
	const long = `One idea. ${'And more words on it. '.repeat(400)}`;
	check((await form(`/roadmap/${reel}?/save`, [['text', long], ['text', 'Caption']])).type === 'success' && JSON.parse(dish(reel).posts_json)[0].text === long.trim(), 'a long script is saved whole');
	const told = await start('One idea. ' + 'And more words on it. '.repeat(90), 'instagram');
	check(JSON.parse(dish(told).posts_json)[1].text === 'One idea.', 'the caption starts as the first sentence, not the whole script');
	check((await form('/learn/bank?/serve', { id: told, day: addIso(zoneToday, 3) })).type === 'success' && (await form('/learn/bank?/serve', { id: told, day: addIso(zoneToday, 4) })).type === 'failure', 'an old Bank page does not move a day');
	const cut = await start('ON SCREEN: Go\n\nCAPTION:\nThe road home', 'instagram');
	check(JSON.parse(dish(cut).posts_json)[1].text === 'The road home' && !dish(cut).posts_json.includes('CAPTION:'), 'a caption the quest wrote is used');
	for (const id of [reel, line, told, cut]) check((await form(`/roadmap/${id}?/drop`, {})).type === 'redirect' && !dish(id), 'one of yours can be thrown away');

	{
		// From a raw idea to a finished video: you say it, Claude writes, you film, Claude edits.
		const chunk = async (bytes) => {
			const upload = crypto.randomUUID();
			await fetch(`${origin}/api/v1/me/media/${upload}?offset=0`, { method: 'PUT', headers: { cookie, 'content-type': 'application/octet-stream' }, body: bytes });
			return { upload, size: String(bytes.length) };
		};
		// Many small calls in a row: their limit is tested at the end.
		const calm = () => {
			const db = new Database(dbPath);
			db.prepare('DELETE FROM rate_limit').run();
			db.close();
		};
		const cook = async (item) => (calm(), await api('/api/v1/ingest', { method: 'POST', bearer: token, body: { id: 'cook', type: 'ad_hoc', cook: [item] } })).json.kept.cook;
		const waiting = async (id) => (calm(), await (await fetch(`${origin}/api/v1/posts`, { headers: { authorization: `Bearer ${token}` } })).json()).bank.find((d) => d.id === id);
		const words = (id) => JSON.parse(dish(id).posts_json);
		const files = () => fs.readdirSync(path.join(path.dirname(dbPath), 'media'));
		const said = { ...(await chunk(png)), ext: 'm4a' };
		check((await form('/learn/bank?/start', { text: '', target: 'instagram', voice: JSON.stringify([{ ...(await chunk(png)), ext: 'mp4' }]) })).type === 'failure', 'a video is not a spoken idea');
		const idea = (await form('/learn/bank?/start', { text: '', target: 'instagram', voice: JSON.stringify([said]) })).location.split('/').at(-1);
		const heard = await waiting(idea);
		check(heard.stage === 'idea' && (await fetch(heard.idea.audio[0])).headers.get('content-type') === 'audio/mp4', 'Claude can listen to a spoken idea');
		const script = [{ label: 'Script', text: 'Strong first line' }, { label: 'Caption', text: 'A caption' }];
		check((await cook({ id: idea, posts: [{ text: 'No place for the video' }] })).join() === idea, 'a video needs its caption part');
		check((await cook({ id: idea, title: 'Light first', posts: script, heard: 'What I said', film: { place: 'By the window', action: 'Open the curtain' } })).length === 0 && words(idea)[0].text === 'Strong first line' && (await waiting(idea)).stage === 'film' && (await waiting(idea)).heard === 'What I said', 'Claude turns it into a script with a place and an action');
		check((await html(`/roadmap/${idea}`)).includes('Open the curtain'), 'and the page shows them');
		check((await cook({ id: 'cp-2', posts: script })).join() === 'cp-2', 'only your own posts are cooked');
		await load({ id: 'over', type: 'ad_hoc', pieces: [{ id: idea, title: 'Other', posts: [{ text: 'Other' }] }] });
		check(words(idea)[0].text === 'Strong first line', 'a brief never replaces one of yours');
		await form(`/roadmap/${idea}?/save`, [['text', 'My own line'], ['text', 'A caption']]);
		check((await cook({ id: idea, posts: script, film: { place: 'On the stairs', action: 'Walk down' } })).join() === idea && words(idea)[0].text === 'My own line' && (await waiting(idea)).film.place === 'On the stairs', 'words you changed stay yours, the plan still lands');
		check((await form(`/roadmap/${idea}?/take`, { ...(await chunk(png)), ext: 'jpg' })).type === 'failure', 'footage is a video');
		await form(`/roadmap/${idea}?/take`, { ...(await chunk(png)), ext: 'mov' });
		await form(`/roadmap/${idea}?/serve`, { day: addIso(zoneToday, 6) });
		const filmed = await waiting(idea);
		check(filmed.stage === 'edit' && filmed.post_on && Buffer.from(await (await fetch(filmed.takes[0].url)).arrayBuffer()).equals(png) && words(idea).every((p) => !p.media.length), 'Claude gets the footage, also with a day, and it is not on the post yet');
		const half = (offset, bytes, name = 'cut-1.mp4') => media(`${name}?offset=${offset}&size=${png.length}`, { method: 'PUT', body: bytes, headers: auth });
		await half(0, Buffer.from('old'));
		check((await half(0, png.subarray(0, 5))).status === 200 && (await cook({ id: idea, video: 'cut-1.mp4' })).join() === idea, 'half a video does not land');
		await half(5, png.subarray(5));
		check((await half(0, png)).status === 409, 'a finished name is not written over');
		check((await cook({ id: idea, video: 'cut-1.mp4', from: [filmed.takes[0].name] })).length === 0 && words(idea)[1].media.join() === 'cut-1.mp4' && (await waiting(idea)).stage === 'ready' && (await waiting(idea)).takes.length === 1, 'the edited video is on the post, and Claude can still reach the footage');
		await media('cut-2.mp4', { method: 'PUT', body: png, headers: auth });
		check((await cook({ id: idea, video: 'cut-2.mp4', from: [filmed.takes[0].name] })).length === 0 && words(idea)[1].media.join() === 'cut-2.mp4' && !files().includes('cut-1.mp4'), 'a new cut takes the place of the old one');
		await form(`/roadmap/${idea}?/take`, { ...(await chunk(png)), ext: 'mov' });
		check((await waiting(idea)).stage === 'edit', 'a new take asks for a new cut');
		check((await cook({ id: idea, video: 'cut-2.mp4' })).join() === idea, 'a cut says which takes it came from');
		await form(`/roadmap/${idea}?/endTake`, { name: (await waiting(idea)).takes[1].name });
		check((await waiting(idea)).stage === 'ready', 'and without it the cut stands');
		check((await form(`/roadmap/${idea}?/endTake`, { name: filmed.takes[0].name, use: '1' })).type === 'success' && words(idea)[1].media.join() === filmed.takes[0].name.replace('raw-', 'own-') && (await cook({ id: idea, video: 'cut-2.mp4' })).join() === idea, 'your own video as it is wins over the cut');
		check((await cook({ id: idea, video: 'cut-2.mp4', from: [filmed.takes[0].name] })).join() === idea, 'and stays');
		await form(`/roadmap/${idea}?/detach`, { name: words(idea)[1].media[0] });
		check((await waiting(idea)).takes[0].name === filmed.takes[0].name && files().includes(filmed.takes[0].name), 'taken off, it is footage again and not lost');
		await form(`/roadmap/${idea}?/take`, { ...(await chunk(png)), ext: 'mov' });
		await form(`/roadmap/${idea}?/posted`, {});
		check((await form(`/roadmap/${idea}?/endTake`, { name: filmed.takes[0].name, use: '1' })).type === 'failure' && (await form(`/roadmap/${idea}?/endTake`, { name: filmed.takes[0].name })).type === 'success', 'old footage of a post that is out can go');
		await form(`/roadmap/${idea}?/unpost`, {});
		await form(`/roadmap/${idea}?/drop`, {});
		await load({ id: 'back', type: 'ad_hoc', pieces: [{ id: idea, title: 'Back', posts: [{ text: 'Back' }] }] });
		check(!dish(idea), 'one you threw away stays away');
		const typo = await start('Lihgt first', 'instagram');
		await form(`/roadmap/${typo}?/save`, [['text', 'Light first'], ['text', 'Light first']]);
		check((await waiting(typo)).stage === 'idea' && (await waiting(typo)).idea.text === 'Light first', 'a typo you fix leaves the idea with Claude');
		await form(`/roadmap/${typo}?/take`, { ...(await chunk(png)), ext: 'mov' });
		const early = await waiting(typo);
		check(early.stage === 'edit' && !early.written, 'you can film before the script');
		await media('cut-3.mp4', { method: 'PUT', body: png, headers: auth });
		await cook({ id: typo, video: 'cut-3.mp4', from: [early.takes[0].name] });
		check((await waiting(typo)).stage === 'idea', 'then it waits for its words');
		await cook({ id: typo, posts: script });
		check((await waiting(typo)).stage === 'ready' && words(typo)[1].media.join() === 'cut-3.mp4', 'and is ready with them');
		await form(`/roadmap/${typo}?/drop`, {});
		check(!files().some((name) => /^(raw|voice|cut|own)-/.test(name)), 'thrown away with every file');
	}
	check((await form('/roadmap/cp-2?/drop', {})).type === 'failure', "Claude's pieces can't");

	const task = (text, more = {}) => ({ id: 'tasks-1', type: 'ad_hoc', todos: { items: [{ id: 'sort', text, brand: 'Studio', guide: { steps: [{ title: 'Open the list', detail: 'All of it' }, { title: 'Sort it' }] }, ...more }] } });
	await load(task('Sort the old list'));
	for (const [index, text] of [[0, 'opened'], [1, 'too slow']]) await api('/api/v1/steps/comment', { method: 'POST', cookie, body: { parent_kind: 'todo', parent_id: 'sort', index, text } });
	const edit = { text: 'Add 15 contacts', meta: '', area: 'do', brand: 'Studio', channel: '', date: addIso(zoneToday, 2), steps: 'Save the number\r\nOpen the list' };
	check((await form('/you/sort?/save', edit)).type === 'success', 'task edit');
	check((await form('/you/sort?/save', { ...edit, text: ' ' })).type === 'failure', 'a task needs a name');
	await load(task('Sort the old list'));
	const mine = (await api('/api/v1/todos', { bearer: token })).json.items.find((item) => item.id === 'sort');
	check(mine.text === 'Add 15 contacts' && mine.edited_at && mine.date === edit.date, 'a later brief keeps an edited task, and the readback shows it');
	check(mine.steps.length === 1 && mine.steps[0].index === 1 && mine.steps[0].comment === 'opened', 'a comment moves with its step');
	check(rows("SELECT text FROM note WHERE about_id = 'sort'")[0]?.text.includes('too slow'), 'a comment on a removed step becomes a note');
	const partly = await api('/api/v1/ingest', { method: 'POST', bearer: token, body: task('Sort the old list', { done: true, force_status: true, date: zoneToday, guide: { why: 'New reason', steps: [{ title: 'Old step' }] } }) });
	const half = rows("SELECT text, done, guide_json FROM todo WHERE id = 'sort'")[0];
	check(partly.json.kept.todos.join() === 'sort', 'ingest says which edits it kept');
	check(half.text === 'Add 15 contacts' && half.done === 1 && half.guide_json.includes('New reason') && half.guide_json.includes('Save the number') && !half.guide_json.includes('Old step'), 'the rest of a brief still reaches an edited task');
	const dated = `${zoneToday}-shoot`;
	await load({ id: 'dated', type: 'ad_hoc', todos: { items: [{ id: dated, text: 'x'.repeat(600), guide: { steps: [{ title: ' A\nB ', detail: 'kept' }] } }] } });
	check((await form(`/you/${dated}?/save`, { ...edit, text: 'x'.repeat(600), date: '', steps: 'A B' })).type === 'success', 'a long title can be saved');
	check((await api('/api/v1/todos', { bearer: token })).json.items.find((item) => item.id === dated).date === null, 'a cleared day stays cleared');
	check(rows('SELECT guide_json FROM todo WHERE id = ?', dated)[0].guide_json.includes('kept'), 'a step keeps its detail');
	await load({ id: 'dated', type: 'ad_hoc', todos: { items: [{ id: dated, text: 'x', archived: true }] } });
	const made = await form('/you/new', { ...edit, text: 'My own task' });
	check(made.type === 'redirect' && made.location.startsWith('/you/own-'), 'new task');
	await form('/you/sort?/away', {});
	await load(task('Sort the old list'));
	check(!(await api('/api/v1/todos', { cookie })).json.items.some((item) => item.id === 'sort'), 'a task put away stays away');
	await load({ id: 'wipe', type: 'ad_hoc', todos: { items: [] } });
	check((await api('/api/v1/todos', { cookie })).json.items.map((item) => item.text).join() === 'My own task', 'an empty list keeps your own tasks');
	await form('/you/sort?/back', {});
	await load(task('Agreed task', { replace_edit: true }));
	check((await api('/api/v1/todos', { cookie })).json.items.some((item) => item.text === 'Agreed task'), 'replace_edit writes over an edited task');

	const plan = (due) => ({ id: 'plan-due', type: 'ad_hoc', plan: { phases: [{ id: 'ph', title: 'Year', order: 1, milestones: [{ id: 'ms-late', title: 'Later one', due: addIso(zoneToday, 30) }, { id: 'ms-first', title: 'First client', due }] }] } });
	await load(plan(addIso(zoneToday, 5)));
	const mark = () => rows("SELECT * FROM checkpoint WHERE id = 'ms-first'")[0];
	check((await form('/plan/ph?/due', { id: 'ms-first', due: '2027-02-31' })).type === 'failure', 'a deadline is a real day');
	await form('/plan/ph?/due', { id: 'ms-first', due: addIso(zoneToday, 9) });
	check((await form('/plan/ph?/reached', { id: 'ms-first', reached: '1' })).type === 'success' && (await form('/plan/ph?/reached', { id: 'ms-first', reached: '1' })).type === 'failure', 'a checkpoint pays once');
	await load(plan(addIso(zoneToday, 2)));
	check(mark().due === addIso(zoneToday, 9) && mark().reached_on === zoneToday, 'a new plan keeps your deadline and what you reached');
	const phasePage = await (await fetch(`${origin}/plan/ph`, { headers: { cookie } })).text();
	check(phasePage.includes('Not yet after all') && phasePage.includes('30 days left'), 'the mission page shows the reached one and the days left');
	await form('/plan/ph?/reached', { id: 'ms-first', reached: '0' });
	check(mark().reached_on === null, 'a checkpoint can be taken back');
	const early = new Database(dbPath);
	early.prepare("UPDATE checkpoint SET paid_on = ? WHERE id = 'ms-first'").run(addIso(zoneToday, -3));
	early.close();
	await form('/plan/ph?/reached', { id: 'ms-first', reached: '1' });
	check(mark().reached_on === addIso(zoneToday, -3), 'marking it again keeps the first day');
	await form('/plan/ph?/reached', { id: 'ms-first', reached: '0' });
	const kept = rows("SELECT due FROM plan_milestone WHERE id = 'ms-first'")[0].due;
	await load(plan(undefined));
	check(rows("SELECT due FROM plan_milestone WHERE id = 'ms-first'")[0].due === kept, 'a plan without dates keeps the ones it had');
	const script = await (await fetch(`${origin}/roadmap/cp-2`, { headers: { cookie } })).text();
	check(script.includes('Read the script') && script.includes('Caption') && !script.includes('Thread of'), 'a script opens in the Teleprompter and is not a thread');
	const away = (await api('/api/v1/todos?put_away=1', { bearer: token })).json.put_away;
	check(Array.isArray(away) && away.every((item) => item.text), 'put away items keep their words');
	check(new Set(away.map((item) => item.kind + item.id)).size === away.length, 'each put away item is listed once');
	const missions = await (await fetch(`${origin}/plan`, { headers: { cookie } })).text();
	check(missions.indexOf('First client') < missions.indexOf('Later one') && missions.includes('9 days left'), 'nearest deadline first, and yours wins');

	await new Promise((r) => setTimeout(r, 600));
	wakes.length = 0;
	check((await api('/api/v1/notes', { method: 'POST', cookie, body: { text: 'The list changed', about: { kind: 'todo', id: 'sort' } } })).status === 200, 'note saved');
	check((await api('/api/v1/notes', { method: 'POST', cookie, body: { text: 'x', about: { kind: 'todo', id: 'nope' } } })).status === 404, 'a note needs a real task');
	check((await api('/api/v1/notes', { cookie })).status === 401, 'reading notes needs the token');
	check((await api('/api/v1/notes', { method: 'POST', cookie, body: { text: 'And one thing more' } })).status === 200, 'second note saved');
	await new Promise((r) => setTimeout(r, 900));
	check(wakes.length === 1 && wakes[0].auth === 'Bearer wake-token' && !!wakes[0].version, 'two notes in a row call Claude once');
	check(!wakes[0]?.body.includes('list changed'), 'the call does not carry what was written');
	const open = await api('/talk/notes?kind=todo&id=sort', { cookie });
	check(open.json.notes.at(-1).text === 'The list changed' && open.json.notes.every((n) => n.about.id === 'sort') && open.json.notes.at(-1).read === false, 'an open page sees its own thread, and looking does not mark it read');
	check((await api('/talk/notes?kind=nope&id=sort', { cookie })).status === 400, 'an unknown thread is refused');
	check((await fetch(`${origin}/talk/notes`, { redirect: 'manual' })).status === 303, 'the thread needs a session');
	const heard = (await api('/api/v1/notes', { bearer: token })).json.notes.at(-2);
	check(heard.text === 'The list changed' && heard.about.title === 'Agreed task' && heard.read === false, 'Claude reads the note with its task');
	check((await api('/api/v1/notes', { bearer: token })).json.notes.at(-1).read === true, 'a fetched note is marked read');
	check((await api('/api/v1/notes', { method: 'DELETE', cookie, body: { id: heard.id } })).status === 409, 'a read note cannot be taken back');
	const card = (await api('/api/v1/notes', { bearer: token })).json.belt;
	check(card.rank === 0 && card.avatars >= 1 && card.posts_left <= 9 && card.next === 'Yellow belt', 'Claude sees the card Baltha has and how far the next one is');
	check((await api('/api/v1/me/belt', { method: 'POST', cookie, body: { rank: 9 } })).status === 200 && (await api('/api/v1/notes', { bearer: token })).json.belt.rank === 0, 'a card that was not won cannot be marked as shown');
	check((await api('/api/v1/me/belt', { method: 'POST', cookie, body: {} })).status === 400, 'the card shown needs its rank');
	check((await form('/belt?/reward', { at: '9', text: 'A good dinner' })).type === 'success', 'reward saved');
	check((await form('/belt?/followers', { count: '1.240' })).type === 'success', 'followers saved');
	check((await form('/belt?/followers', { count: 'many' })).type === 'failure', 'followers need a number');
	check((await form('/belt?/followers', { count: '9.0000' })).type === 'failure', 'followers refuse a half-written number');
	check((await (await fetch(origin + '/belt', { headers: { cookie } })).text()).includes('value="1240"'), 'followers show on the belt page');
	{
		const db = new Database(dbPath);
		db.prepare("UPDATE screen_meta SET value = ? WHERE key = 'followers'").run(JSON.stringify({ '2020-01-01': 12400, '2020-01-02': 900, [zoneToday]: 1240 }));
		check((await form('/belt?/slip', {})).type === 'success', 'a slip in an older count is dropped');
		const left = JSON.parse(db.prepare("SELECT value FROM screen_meta WHERE key = 'followers'").get().value);
		const seen = db.prepare("SELECT user_id FROM screen_meta WHERE key = 'followers'").get().user_id;
		db.prepare("INSERT OR REPLACE INTO screen_meta (user_id, key, value, brief_id, updated_at) VALUES (?, 'belt_seen', '7', '', 'x')").run(seen);
		await form('/belt?/followers', { count: '1239' });
		check(Number(db.prepare("SELECT value FROM screen_meta WHERE key = 'belt_seen'").get().value) < 7, 'fixing a count the same day also takes back the black belt it gave');
		check(!left['2020-01-01'] && left['2020-01-02'] === 900 && left[zoneToday] === 1240, 'the other counts stay');
		db.close();
	}
	{
		const lines = (names) => names.map((name, i) => ({ id: `b-${i}`, text: name, points: 3, at: i ? '09:00' : null, auto: { 5: 'learn' }[i] ?? null }));
		const six = lines(['One', 'Two', 'Three', 'Four', 'Five', 'Quest']);
		const boards = () => JSON.parse(rows("SELECT value FROM screen_meta WHERE key = 'boards'")[0].value);
		const board = (items, more = {}) => api('/api/v1/ingest', { method: 'POST', bearer: token, body: { id: 'board', type: 'ad_hoc', board: { items, ...more } } });
		check((await (await fetch(`${origin}/today`, { headers: { cookie } })).text()).includes('Set your day'), 'without a list Today asks for one');
		check((await board(six.slice(1))).status === 400, 'a list that is not 18 points is refused');
		check((await board(six.map((i) => ({ ...i, auto: 'learn' })))).status === 400 && (await board(six.map((i, n) => (n ? i : { ...i, auto: 'task' })))).status === 400, 'one quest can not fill a whole list, and tasks have their own place');
		check((await board(six)).json.kept.board === false && boards()[0].since === zoneToday, 'the first list starts today');
		const tick = (id, done = '1', day = zoneToday) => form('/today?/tick', { id, day, done });
		check((await tick('b-0')).type === 'success' && (await tick('b-1')).type === 'success' && (await tick('b-1', '')).type === 'success', 'a line is ticked and unticked');
		check(rows('SELECT item_id FROM board_tick').map((r) => r.item_id).join() === 'b-0', 'the tick is kept');
		check((await tick('b-5')).type === 'failure', 'a quest can not be ticked by hand');
		check((await form('/learn/q-models?/complete', { right: '0' })).type === 'failure', 'a quest with nothing written does not count');
		check((await tick('b-2', '1', addIso(zoneToday, -1))).type === 'failure' && (await tick('nope')).type === 'failure', 'only today and only real lines');
		const save = (items) => {
			const body = new URLSearchParams();
			for (const item of items) for (const key of ['id', 'text', 'at', 'points', 'auto']) body.append(key, item[key] ?? '');
			return fetch(`${origin}/today/board`, { method: 'POST', redirect: 'manual', headers: { cookie, origin, accept: 'application/json', 'x-sveltekit-action': 'true' }, body }).then((r) => r.json());
		};
		check((await save(six.slice(1))).type === 'failure', 'the page refuses a list that is not 18 points');
		check((await save(six.map((i) => ({ ...i, text: `${i.text} mine` })))).type === 'redirect', 'you can write your own list');
		check(boards().length === 2 && boards()[1].since === addIso(zoneToday, 1) && boards()[1].by_you && boards()[0].items[0].text === 'One', 'your list starts tomorrow and today keeps its own');
		check((await board(six)).json.kept.board === true && boards()[1].items[0].text === 'One mine', 'a brief leaves your list alone');
		check((await board(six, { replace_edit: true })).json.kept.board === false && boards()[1].items[0].text === 'One', 'unless you asked for it');
		check((await api('/api/v1/todos', { bearer: token })).json.board.items.length === 6, 'Claude can read the list');
		check((await (await fetch(`${origin}/today`, { headers: { cookie } })).text()).includes('of 27 points'), 'Today shows the points');
		// The day's three tasks.
		const task = (id, day, more = {}) => ({ id, text: `Task ${id}`, area: 'do', done: false, ...(day && { date: day }), ...more });
		const three = async () => (await api('/api/v1/todos', { bearer: token })).json.day_tasks;
		const send = (items) => api('/api/v1/ingest', { method: 'POST', bearer: token, body: { id: 'three', type: 'ad_hoc', todos: { items } } });
		const points = () => fetch(`${origin}/today`, { headers: { cookie } }).then((r) => r.text()).then((t) => Number(t.match(/<b[^>]*>(\d+)<\/b> of 27 points/)?.[1]));
		// The checks above finished work today: move it to yesterday and pick again.
		const old = new Database(dbPath);
		old.exec("UPDATE todo SET status_epoch = status_epoch - 86400000, earned_epoch = earned_epoch - 86400000 WHERE done = 1; DELETE FROM screen_meta WHERE key = 'day_tasks'");
		old.close();
		const first = await three();
		check(first.length <= 3 && first.every((t) => !t.date || t.date <= zoneToday), 'the app picks at most three, none from a later day');
		check((await send([task('th-1', zoneToday), task('th-2', zoneToday), task('th-3', addIso(zoneToday, 9)), task('th-4', zoneToday)])).status === 200 && !(await three()).some((t) => t.key === 'todo:th-3'), 'work of a later day stays there');
		const choose = (keys, day = zoneToday) => {
			const body = new URLSearchParams({ day });
			for (const key of keys) body.append('key', key);
			return fetch(`${origin}/today/tasks`, { method: 'POST', redirect: 'manual', headers: { cookie, origin, accept: 'application/json', 'x-sveltekit-action': 'true' }, body }).then((r) => r.json());
		};
		const did = (await three()).filter((t) => t.done).map((t) => t.key);
		check((await choose(did, addIso(zoneToday, -1))).type === 'failure', 'your three are for today only');
		const mine = [...did, 'todo:th-3', 'todo:th-1'].slice(0, 3);
		check((await choose(['todo:nope', ...mine])).type === 'redirect' && (await three()).map((t) => t.key).sort().join() === [...mine].sort().join(), 'you can choose your own three');
		await send([task('th-5', zoneToday)]);
		check((await three()).map((t) => t.key).sort().join() === [...mine].sort().join(), 'a brief leaves your three alone');
		const pick = mine.find((k) => !did.includes(k)).slice(5);
		const was = await points();
		const did3 = (done) => form('/today?/task', { id: pick, done, day: zoneToday });
		check((await did3('1')).type === 'success' && (await did3('1')).type === 'success' && (await points()) === was + 3, 'a finished task is 3 points, and a second tap does not take it back');
		await choose([]);
		check((await three()).some((t) => t.key === `todo:${pick}`), 'a finished one stays in');
		check((await form('/today?/task', { id: 'th-4', done: '1', day: zoneToday })).type === 'success' && (await points()) === was + 6, 'any other finished task counts too');
		await send([task('th-6', zoneToday), task('th-7', zoneToday)]);
		check((await points()) === was + 6, 'a brief takes no points away');
		await form('/today?/task', { id: 'th-4', done: '', day: zoneToday });
		check((await form('/today?/task', { id: pick, done: '', day: addIso(zoneToday, -1) })).type === 'failure', 'a page from yesterday opens nothing again');
		check((await did3('')).type === 'success' && (await points()) === was, 'unticked, the points go');
		check((await fetch(`${origin}/today/tasks`, { headers: { cookie } })).status === 200, 'the choosing page renders');
		// Yesterday's tree, never seen since: opening its task again from an old page can't take it back.
		const treeDay = addIso(zoneToday, -9);
		const past = new Database(dbPath);
		past.prepare("UPDATE todo SET done = 1, xp = 30, status_epoch = ?, earned_epoch = ? WHERE id = 'th-5'").run(...Array(2).fill(Date.parse(`${treeDay}T15:00:00Z`)));
		past.prepare("UPDATE screen_meta SET value = '[]' WHERE key = 'tree_days'").run();
		past.close();
		await api('/api/v1/todos/th-5/toggle', { method: 'POST', cookie });
		check(JSON.parse(rows("SELECT value FROM screen_meta WHERE key = 'tree_days'")[0].value).includes(treeDay), 'a tree is kept when its task is opened again later');
		// Days off.
		const off = (day, on = '1') => form('/today/off', { day, off: on });
		check((await off(addIso(zoneToday, -1))).type === 'failure', 'a day that is over can not be off');
		check((await off(zoneToday)).type === 'success' && (await fetch(`${origin}/today/off`, { headers: { cookie } })).status === 200, 'today can be a day off');
		check((await off(zoneToday)).type === 'success' && rows("SELECT value FROM screen_meta WHERE key = 'days_off'")[0].value === JSON.stringify([zoneToday]), 'a second tap takes no second day');
		check((await off(zoneToday, '')).type === 'success' && rows("SELECT value FROM screen_meta WHERE key = 'days_off'")[0].value === '[]', 'and it can be given back');
		check((await api('/api/v1/me/export', { cookie })).json.board_ticks.length === 1, 'the export has the ticks');
	}
	{
		const db = new Database(dbPath);
		const sharp = (await import('sharp')).default;
		const picture = await sharp({ create: { width: 2600, height: 1200, channels: 3, background: '#fff' } }).withExif({ IFD0: { Artist: 'me' } }).jpeg().toBuffer();
		const journal = () => db.prepare('SELECT id, text, photos_json, typing FROM journal ORDER BY id DESC').all();
		const act = (name, body) => fetch(`${origin}/learn/journal?/${name}`, { method: 'POST', headers: { cookie, origin, accept: 'application/json', 'x-sveltekit-action': 'true' }, body }).then((r) => r.json());
		const photo = (bytes, ask) => { const body = new FormData(); body.append('photo', new Blob([bytes], { type: 'image/jpeg' }), 'a.jpg'); if (ask) body.append('type', '1'); return act('photo', body); };
		const words = (id, text, was = '') => new URLSearchParams({ id: String(id), text, was });
		const before = journal().length;
		check((await photo('not a picture', true)).type === 'failure' && journal().length === before, 'a file that is not a picture is refused');
		check((await photo(picture, false)).type === 'success' && (await photo(picture, true)).type === 'success', 'a photographed page is an entry');
		const [asked, quiet] = journal();
		const name = JSON.parse(asked.photos_json)[0];
		const saved = await sharp(Buffer.from(await (await fetch(`${origin}/api/v1/media/${name}`, { headers: { cookie } })).arrayBuffer())).metadata();
		check(saved.width === 2000 && !saved.exif, 'the photo is made smaller and loses its camera data');
		check((await fetch(`${origin}/api/v1/media/${name}`)).status === 401, 'nobody else can open it');
		check((await api('/api/v1/journal')).status === 401, 'the pages to type need the token');
		const pages = (await api('/api/v1/journal', { bearer: token })).json.pages;
		check(pages.length === 1 && pages[0].id === asked.id && (await fetch(pages[0].photos[0])).status === 200, 'Claude sees only the page it was asked to type');
		const type = (id, text) => api('/api/v1/journal', { method: 'POST', bearer: token, body: { id, text } });
		check((await type(quiet.id, 'x')).status === 409 && (await type(asked.id, 'What the page says')).status === 200, 'Claude types that page and no other');
		check((await type(asked.id, 'again')).status === 409 && journal()[0].text === 'What the page says', 'and only once');
		check((await act('edit', words(asked.id, ''))).type === 'failure' && journal()[0].text === 'What the page says', 'an empty save from an old screen does not wipe them');
		check((await act('edit', words(asked.id, 'x'.repeat(20001), 'What the page says'))).type === 'failure', 'too long is refused, never cut');
		check((await act('edit', words(asked.id, 'My words'))).type === 'success' && journal()[0].text === 'My words', 'you can fix what it typed');
		check((await act('type', words(quiet.id, ''))).type === 'success' && (await act('edit', words(quiet.id, ''))).type === 'failure' && (await act('edit', words(quiet.id, 'Mine first'))).type === 'success' && (await type(quiet.id, 'late')).status === 409, 'your own words win');
		check((await act('remove', words(asked.id, ''))).type === 'success' && (await fetch(`${origin}/api/v1/media/${name}`, { headers: { cookie } })).status === 404 && journal().length === before + 1, 'a page torn out takes its photo along');
		db.close();
	}
	for (const page of ['/learn/journal', '/today/board', '/week', '/learn', '/roadmap', '/roadmap/cp-1', '/talk', '/belt', '/you/new', '/you/sort']) check((await fetch(origin + page, { headers: { cookie } })).status === 200, `${page} renders`);

	const exported = await api('/api/v1/me/export', { cookie });
	check(exported.status === 200 && exported.json.app === 'pokedex', 'export');
	check(!exported.text.includes(token) && !exported.text.includes(vapid.privateKey), 'export has no secrets');
	check(!exported.text.includes('public_key'), 'export has no credential key material');

	const badCode = await api('/api/v1/auth/setup/verify', { method: 'POST', body: { code: 'ZZZZ-ZZZZ' } });
	check(badCode.status === 401, 'bad setup code');
	const goodCode = await api('/api/v1/auth/setup/verify', { method: 'POST', body: { code: setupCode } });
	check(goodCode.status === 200, 'printed setup code works');

	// A signed-in owner can make a one-time code to add a passkey on another device.
	check((await api('/api/v1/me/device-code', { method: 'POST', sameOrigin: true })).status === 401, 'device code needs a session');
	check((await api('/api/v1/me/device-code', { method: 'POST', cookie })).status === 403, 'device code refuses another origin');
	const device = await api('/api/v1/me/device-code', { method: 'POST', cookie, sameOrigin: true });
	check(device.status === 200 && /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(device.json.code), 'device code issued');
	const device2 = await api('/api/v1/me/device-code', { method: 'POST', cookie, sameOrigin: true });
	const stale = await api('/api/v1/auth/setup/verify', { method: 'POST', body: { code: device.json.code } });
	const fresh = await api('/api/v1/auth/setup/verify', { method: 'POST', body: { code: device2.json.code } });
	check(stale.status === 401 && fresh.status === 200, 'a new device code retires the old one');

	const removed = await api('/api/v1/me/delete', {
		method: 'POST',
		cookie,
		body: { confirm: 'DELETE MY POKEDEX DATA', keep_passkey: true }
	});
	check(removed.status === 200, 'delete data');
	check(!fs.existsSync(path.join(dir, 'media')), 'delete removes the media');
	const after = await api('/api/v1/today', { cookie });
	check(after.status === 401, 'session cleared after delete');
	const again = await api('/api/v1/ingest', {
		method: 'POST',
		bearer: token,
		body: { id: 'after-delete', type: 'ad_hoc', today: { lesson: 'Back' } }
	});
	check(again.status === 200, 'ingest still works after delete');

	let saw429 = false;
	for (let i = 0; i < 62; i++) {
		const limited = await api('/api/v1/ingest', { method: 'POST', bearer: 'nope', body: {} });
		if (limited.status === 429) saw429 = true;
	}
	check(saw429, 'ingest rate limit');
	check(!logs.includes(vapid.privateKey) && !logs.includes(token), 'logs have no secrets');
} catch (error) {
	console.error(error);
	failures.push(error instanceof Error ? error.message : 'threw');
} finally {
	child.kill('SIGTERM');
	webhook.close();
	await new Promise((resolve) => setTimeout(resolve, 200));
}

if (failures.length) {
	console.error(`\n${failures.length} failure(s)`);
	if (logs) console.error(logs.slice(-2000));
	process.exit(1);
}
console.log('flow ok');
