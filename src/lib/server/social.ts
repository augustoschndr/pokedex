import crypto from 'node:crypto';
import { addDays, isoDateInZone } from '$lib/calendar';
import { PLATFORM_NAME, readPostLink, sameText, threadReplies, type OwnPost, type Platform, type PostKind } from '$lib/social';
import { randomId } from './crypto';
import { copyPictures, dropPosts, keepPosts, seenLinks, type SeenLink } from './published';
import { db } from './db';
import { origin, sessionSecret, timeZone } from './env';
import { pushToUser } from './push';
import { nowIso, nowMs } from './time';

const DAY = 86_400_000;

/** The platform answered and said no. Anything else that goes wrong (timeout, 5xx, no network) leaves the outcome open. */
export class Refused extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

type Answer = Record<string, any>;

function reason(body: Answer, status: number): string {
	const error = body.error;
	const text =
		(typeof error === 'object' && (error?.error_user_msg || error?.message)) ||
		body.errors?.[0]?.message ||
		body.detail ||
		body.error_message ||
		body.error_description ||
		(typeof error === 'string' && error) ||
		body.title ||
		body.err ||
		`error ${status}`;
	return String(text).slice(0, 300);
}

/** One request to a platform. Never logs or repeats the URL, as some of them carry a key. */
export async function call(url: string, init: RequestInit = {}, timeout = 30_000): Promise<Answer> {
	// Tests point every platform at one local server.
	const stub = process.env.SOCIAL_STUB;
	const response = await fetch(stub ? url.replace('https://', `${stub}/`) : url, { ...init, signal: AbortSignal.timeout(timeout) });
	const body = (await response.json().catch(() => ({}))) as Answer;
	if (response.ok) return body;
	if (response.status >= 500) throw new Error(`it is having trouble (${response.status})`);
	// Meta says 400 for everything. These codes are its own trouble or a timeout, so the post may still be out.
	const code = body.error?.code;
	if ([-2, -1, 1, 2].includes(code)) throw new Error(`it is having trouble (${code})`);
	// And these are a sign-in that ended.
	throw new Refused(reason(body, response.status), code === 190 || code === 102 ? 401 : response.status);
}

/** A picture a platform made for us. */
export async function download(url: string, redirect: RequestRedirect = 'follow'): Promise<Buffer> {
	if (!url.startsWith('https://')) throw new Error('not a safe address');
	const stub = process.env.SOCIAL_STUB;
	const response = await fetch(stub ? url.replace('https://', `${stub}/`) : url, { redirect, signal: AbortSignal.timeout(60_000) });
	if (!response.ok) throw new Error(`no picture (${response.status})`);
	return Buffer.from(await response.arrayBuffer());
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
export const jsonBody = (token: string, body: unknown): RequestInit => ({
	method: 'POST',
	headers: { ...bearer(token), 'content-type': 'application/json' },
	body: JSON.stringify(body)
});

// Sign-ins are stored encrypted, so a copy of the database file alone can't post for you.
const tokenKey = () => Buffer.from(crypto.hkdfSync('sha256', sessionSecret(), '', 'pokedex social tokens', 32));

function lock(value: string): string {
	const iv = crypto.randomBytes(12);
	const cipher = crypto.createCipheriv('aes-256-gcm', tokenKey(), iv);
	const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

function unlock(value: string): string {
	const raw = Buffer.from(value, 'base64');
	try {
		const decipher = crypto.createDecipheriv('aes-256-gcm', tokenKey(), raw.subarray(0, 12));
		decipher.setAuthTag(raw.subarray(12, 28));
		return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
	} catch {
		throw new Refused('Sign in again', 401);
	}
}

/** Instagram through Meta's Unified Login, the only one new apps can use. */
export const GRAPH = 'https://graph.facebook.com/v26.0';

const env = (key: string) => process.env[key]?.trim() || '';

/** What you sign in to: three platforms, and Figma for the slides. */
export type SignIn = 'x' | 'instagram' | 'tiktok' | 'figma';
export const SIGN_INS: Record<SignIn, string> = { x: 'X', instagram: 'Instagram', tiktok: 'TikTok', figma: 'Figma' };
export const isSignIn = (name: string): name is SignIn => name in SIGN_INS;

export const configured = (platform: Platform | 'figma'): boolean =>
	platform === 'figma'
		? Boolean(env('FIGMA_CLIENT_ID') && env('FIGMA_CLIENT_SECRET'))
		: 	platform === 'x'
		? Boolean(env('X_CLIENT_ID') && env('X_CLIENT_SECRET'))
		: platform === 'instagram'
			? Boolean(env('META_APP_ID') && env('META_APP_SECRET') && env('META_CONFIG_ID'))
			: platform === 'tiktok'
				? Boolean(env('TIKTOK_CLIENT_KEY') && env('TIKTOK_CLIENT_SECRET'))
				: Boolean(env('YOUTUBE_API_KEY') && env('YOUTUBE_CHANNEL'));

export type Account = {
	user_id: string;
	platform: Platform | 'figma';
	account_id: string;
	handle: string;
	token: string;
	refresh: string | null;
	expires_epoch: number | null;
	issued_epoch: number;
	long_posts: number;
	synced_epoch: number | null;
	problem: string | null;
};

/** Where you post. Figma's sign-in is kept in the same table, but nothing goes out there. */
export type PostAccount = Account & { platform: Platform };
export function accounts(userId: string): PostAccount[] {
	return db().prepare("SELECT * FROM social_account WHERE user_id = ? AND platform != 'figma' ORDER BY platform, handle").all(userId) as PostAccount[];
}

export const figmaAccount = (userId: string) => (db().prepare("SELECT * FROM social_account WHERE user_id = ? AND platform = 'figma'").get(userId) as Account | undefined) ?? null;

export function getAccount(userId: string, platform: string, accountId: string): Account | null {
	return (db().prepare('SELECT * FROM social_account WHERE user_id = ? AND platform = ? AND account_id = ?').get(userId, platform, accountId) as Account | undefined) ?? null;
}

/** What the screens may see. No keys. */
export const accountView = (a: PostAccount) => ({ platform: a.platform, id: a.account_id, handle: a.handle, longPosts: a.long_posts === 1, synced: a.synced_epoch, problem: a.problem });

type NewAccount = { id: string; handle: string; token: string; refresh?: string; expiresIn?: number; longPosts?: boolean };

function saveAccount(userId: string, platform: Account['platform'], a: NewAccount): void {
	db()
		.prepare(
			`INSERT INTO social_account (user_id, platform, account_id, handle, token, refresh, expires_epoch, issued_epoch, long_posts)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, platform, account_id) DO UPDATE SET handle = excluded.handle, token = excluded.token, refresh = excluded.refresh,
			   expires_epoch = excluded.expires_epoch, issued_epoch = excluded.issued_epoch, long_posts = excluded.long_posts, problem = NULL`
		)
		.run(userId, platform, a.id, a.handle, a.token && lock(a.token), a.refresh ? lock(a.refresh) : null, a.expiresIn ? nowMs() + a.expiresIn * 1000 : null, nowMs(), a.longPosts ? 1 : 0);
}

/** Counts right after a sign-in, so the first numbers are there when you look. */
function firstCount(userId: string, platform: Platform, ...ids: string[]): void {
	for (const id of ids) tried.delete(`${platform}:${id}`);
	void countReplies(userId).catch(() => undefined);
}

export function forgetAccount(userId: string, platform: string, accountId: string): boolean {
	dropPosts(userId, platform, accountId);
	return db().prepare('DELETE FROM social_account WHERE user_id = ? AND platform = ? AND account_id = ?').run(userId, platform, accountId).changes > 0;
}

/* Signing in */

const callbackUrl = (platform: SignIn) => `${origin()}/api/v1/social/${platform}/callback`;
const X_SCOPES = 'tweet.read tweet.write users.read media.write offline.access';
const basic = (app: 'X' | 'FIGMA') => ({ authorization: `Basic ${Buffer.from(`${encodeURIComponent(env(`${app}_CLIENT_ID`))}:${encodeURIComponent(env(`${app}_CLIENT_SECRET`))}`).toString('base64')}` });

/** The platform's own sign-in page. The state is kept here, not in a cookie: an iPhone may come back in Safari instead of the app. */
export function signInUrl(userId: string, platform: SignIn): string {
	const state = randomId();
	const verifier = crypto.randomBytes(48).toString('base64url');
	db()
		.prepare('INSERT INTO auth_challenge (id, user_id, type, challenge, expires_at) VALUES (?, ?, ?, ?, ?)')
		.run(state, userId, `social:${platform}`, verifier, new Date(nowMs() + 10 * 60_000).toISOString());
	const common = { response_type: 'code', redirect_uri: callbackUrl(platform), state };
	const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
	if (platform === 'figma') return `https://www.figma.com/oauth?${new URLSearchParams({ ...common, client_id: env('FIGMA_CLIENT_ID'), scope: 'file_content:read', code_challenge: challenge, code_challenge_method: 'S256' })}`;
	if (platform === 'x') {
		return `https://x.com/i/oauth2/authorize?${new URLSearchParams({ ...common, client_id: env('X_CLIENT_ID'), scope: X_SCOPES, code_challenge: challenge, code_challenge_method: 'S256' })}`;
	}
	if (platform === 'tiktok') return `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({ ...common, client_key: env('TIKTOK_CLIENT_KEY'), scope: 'user.info.basic,user.info.profile,video.list' })}`;
	// prompt=login offers the Instagram sign-in too, also when Facebook is open in this browser. What it may do is set in the configuration.
	return `https://www.facebook.com/dialog/oauth?${new URLSearchParams({ ...common, client_id: env('META_APP_ID'), config_id: env('META_CONFIG_ID'), prompt: 'login' })}`;
}

/** Trades the code for a sign-in and saves the account. Throws when the state is not one of ours. */
export async function finishSignIn(platform: SignIn, state: string, code: string): Promise<string> {
	const row = db()
		.prepare('SELECT user_id, challenge FROM auth_challenge WHERE id = ? AND type = ? AND consumed_at IS NULL AND expires_at > ?')
		.get(state, `social:${platform}`, nowIso()) as { user_id: string; challenge: string } | undefined;
	if (!row) throw new Refused('That sign-in took too long. Start again.', 400);
	db().prepare('UPDATE auth_challenge SET consumed_at = ? WHERE id = ?').run(nowIso(), state);
	const grant = { grant_type: 'authorization_code', code, redirect_uri: callbackUrl(platform) };
	if (platform === 'figma') {
		const t = await call('https://api.figma.com/v1/oauth/token', { method: 'POST', headers: basic('FIGMA'), body: new URLSearchParams({ ...grant, code_verifier: row.challenge }) });
		// One at a time: another person's takes this one's place.
		const old = figmaAccount(row.user_id);
		const id = String(t.user_id_string ?? t.user_id);
		if (old && old.account_id !== id) forgetAccount(row.user_id, 'figma', old.account_id);
		saveAccount(row.user_id, 'figma', { id, handle: 'Figma', token: t.access_token, refresh: t.refresh_token, expiresIn: t.expires_in ?? 90 * 86_400 });
		return 'Figma';
	}
	if (platform === 'x') {
		const t = await call('https://api.x.com/2/oauth2/token', { method: 'POST', headers: basic('X'), body: new URLSearchParams({ ...grant, code_verifier: row.challenge }) });
		const me = (await call('https://api.x.com/2/users/me?user.fields=subscription_type', { headers: bearer(t.access_token) })).data;
		saveAccount(row.user_id, 'x', {
			id: me.id,
			handle: `@${me.username}`,
			token: t.access_token,
			refresh: t.refresh_token,
			expiresIn: t.expires_in ?? 7200,
			longPosts: Boolean(me.subscription_type && me.subscription_type !== 'None')
		});
		firstCount(row.user_id, 'x', me.id);
		return `@${me.username}`;
	}
	if (platform === 'tiktok') {
		const t = await tiktokToken(grant);
		if (!String(t.scope).split(',').includes('video.list')) throw new Refused("Leave access to your videos on, on TikTok's screen.", 400);
		const me = tiktokData(await call('https://open.tiktokapis.com/v2/user/info/?fields=open_id,username', { headers: bearer(t.access_token) })).user;
		saveAccount(row.user_id, 'tiktok', { id: me.open_id, handle: `@${me.username}`, token: t.access_token, refresh: t.refresh_token, expiresIn: t.expires_in });
		firstCount(row.user_id, 'tiktok', me.open_id);
		return `@${me.username}`;
	}
	// One sign-in covers every profile you tick on Meta's screen, and they share its key.
	const t = await call(`${GRAPH}/oauth/access_token?${new URLSearchParams({ ...grant, client_id: env('META_APP_ID'), client_secret: env('META_APP_SECRET') })}`);
	const mine = ((await call(`${GRAPH}/me/assigned_instagram_accounts?fields=id,username&limit=100`, { headers: bearer(t.access_token) })).data ?? []) as Answer[];
	if (!mine.length) throw new Refused("Meta shared no Instagram profile. Tick your profiles on Meta's screen, and check that each one is a Business or Creator account.", 400);
	for (const { id, username } of mine) saveAccount(row.user_id, 'instagram', { id: String(id), handle: `@${username}`, token: t.access_token, expiresIn: t.expires_in });
	firstCount(row.user_id, 'instagram', ...mine.map((m) => String(m.id)));
	return mine.map((m) => `@${m.username}`).join(', ');
}

/** TikTok can say no with a 200, on both of its shapes of answer. */
async function tiktokToken(grant: Record<string, string>): Promise<Answer> {
	const t = await call('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', body: new URLSearchParams({ ...grant, client_key: env('TIKTOK_CLIENT_KEY'), client_secret: env('TIKTOK_CLIENT_SECRET') }) });
	if (!t.access_token) throw new Refused(reason(t, 400), grant.grant_type === 'refresh_token' ? 401 : 400);
	return t;
}
function tiktokData(body: Answer): Answer {
	if (body.error?.code && body.error.code !== 'ok') throw new Refused(reason(body, 400), body.error.code === 'access_token_invalid' ? 401 : 400);
	return body.data ?? {};
}

const tried = new Map<string, number>();
const renewing = new Map<string, Promise<string>>();

/** A token that works now. X's lasts 2 hours and its refresh key works once, so two calls must never renew at the same time. */
export function freshToken(account: Account): Promise<string> {
	const key = `${account.platform}:${account.account_id}`;
	const running = renewing.get(key);
	if (running) return running;
	const work = renew(account).finally(() => renewing.delete(key));
	renewing.set(key, work);
	return work;
}

async function renew({ user_id, platform, account_id }: Account): Promise<string> {
	const a = getAccount(user_id, platform, account_id);
	if (!a) throw new Refused('That account is no longer connected', 401);
	const left = (a.expires_epoch ?? 0) - nowMs();
	const store = (token: string, refresh: string | null, expiresIn: number) =>
		db()
			.prepare('UPDATE social_account SET token = ?, refresh = ?, expires_epoch = ?, issued_epoch = ? WHERE user_id = ? AND platform = ? AND account_id = ?')
			.run(lock(token), refresh && lock(refresh), nowMs() + expiresIn * 1000, nowMs(), user_id, platform, account_id);
	if (platform === 'x') {
		if (left > 5 * 60_000) return unlock(a.token);
		if (!a.refresh) throw new Refused('Sign in again', 401);
		const refresh = unlock(a.refresh);
		const t = await call('https://api.x.com/2/oauth2/token', { method: 'POST', headers: basic('X'), body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }) });
		store(t.access_token, t.refresh_token ?? refresh, t.expires_in ?? 7200);
		return t.access_token;
	}
	if (platform === 'figma') {
		if (left > 86_400_000) return unlock(a.token);
		if (!a.refresh) throw new Refused('Sign in again', 401);
		const refresh = unlock(a.refresh);
		const t = await call('https://api.figma.com/v1/oauth/refresh', { method: 'POST', headers: basic('FIGMA'), body: new URLSearchParams({ refresh_token: refresh }) });
		store(t.access_token, t.refresh_token ?? refresh, t.expires_in ?? 90 * 86_400);
		return t.access_token;
	}
	if (platform === 'tiktok') {
		if (left > 5 * 60_000) return unlock(a.token);
		if (!a.refresh) throw new Refused('Sign in again', 401);
		const refresh = unlock(a.refresh);
		const t = await tiktokToken({ grant_type: 'refresh_token', refresh_token: refresh });
		store(t.access_token, t.refresh_token ?? refresh, t.expires_in ?? 86_400);
		return t.access_token;
	}
	// Instagram's lasts as long as the Meta configuration says. When it ends, you sign in again.
	if (a.expires_epoch && left <= 0) throw new Refused('Sign in again', 401);
	return unlock(a.token);
}

/** Only what Instagram opens to apps, so fewer than in its own app. */
export async function songs(account: Account, words: string): Promise<{ id: string; title: string; artist: string; seconds: number; preview: string | null }[]> {
	const query = new URLSearchParams({ audio_type: 'music', user_id: account.account_id, ...(words && { search_query: words }) });
	const { audio } = await call(`${GRAPH}/ig_audio?${query}`, { headers: bearer(await freshToken(account)) });
	return ((audio ?? []) as Answer[])
		.filter((a) => a.audio_id && a.title)
		.map((a) => ({ id: String(a.audio_id), title: String(a.title).slice(0, 200), artist: String(a.display_artist ?? '').slice(0, 200), seconds: Math.round((Number(a.duration_in_ms) || 0) / 1000), preview: String(a.download_url ?? '').startsWith('https://') ? String(a.download_url) : null }));
}

/* Reading replies */

/** One of your published posts, as its platform shows it. `keys` are the ids a pasted link can hold. */
export type Remote = {
	id: string;
	keys: string[];
	url: string;
	text: string;
	/** The text as the platform shows it, when it hands out something else. */
	shown?: string;
	at: number;
	replies: number;
	/** Null when the platform does not say. */
	likes: number | null;
	views: number | null;
	kind: PostKind;
	/** Where its picture is now. These addresses expire, so the picture is copied. */
	picture: string | null;
};

/** X is paid per post read: the first read goes back far, later ones only as far as numbers still move. */
const X_DAYS = { first: 90, later: 8 };

/** `alone` leaves your replies out: they fill the page when you answer people a lot. */
export async function ownXPosts(account: Account, since: number, alone = false): Promise<(OwnPost & Pick<Remote, 'shown' | 'at' | 'likes' | 'views' | 'kind' | 'picture'>)[]> {
	const query = new URLSearchParams({
		// shortcut: one page of 100 posts (US$0.10, or US$0.50 on an account that does not own the app); follow next_token if a week ever holds more.
		max_results: '100',
		start_time: `${new Date(since).toISOString().slice(0, 19)}Z`,
		exclude: alone ? 'retweets,replies' : 'retweets',
		'tweet.fields': 'created_at,public_metrics,conversation_id,in_reply_to_user_id,note_tweet,entities',
		expansions: 'attachments.media_keys',
		'media.fields': 'type,url,preview_image_url'
	});
	const body = await call(`https://api.x.com/2/users/${account.account_id}/tweets?${query}`, { headers: bearer(await freshToken(account)) });
	const media = new Map(((body.includes?.media ?? []) as Answer[]).map((m) => [m.media_key, m]));
	return ((body.data ?? []) as Answer[]).map((t) => {
		const first = media.get(t.attachments?.media_keys?.[0]);
		return {
		id: t.id,
		text: t.note_tweet?.text ?? t.text,
		shown: xShown(t.note_tweet?.text ?? t.text, t.note_tweet?.entities?.urls ?? t.entities?.urls ?? []),
		metrics: t.public_metrics?.reply_count ?? 0,
		conversation: t.conversation_id ?? t.id,
		replyToMe: t.in_reply_to_user_id === account.account_id,
		isReply: Boolean(t.in_reply_to_user_id),
		at: Date.parse(t.created_at),
		likes: t.public_metrics?.like_count ?? null,
		views: t.public_metrics?.impression_count ?? null,
		kind: !first ? 'text' : first.type === 'photo' ? 'picture' : 'video',
		picture: first?.url ?? first?.preview_image_url ?? null
		};
	});
}

/** X hands out escaped text with its own short links, and one more link for a picture. */
const xShown = (text: string, urls: Answer[]) =>
	urls
		.reduce<string>((all, u) => all.replaceAll(u.url, u.media_key || /^pic\./.test(u.display_url ?? '') ? '' : (u.display_url ?? u.url)), text)
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&amp;', '&')
		.trim();

export const xUrl = (account: Account, id: string) => `https://x.com/${account.handle.slice(1)}/status/${id}`;

async function readPosts(account: Account, since: number): Promise<Remote[]> {
	if (account.platform === 'x') {
		const recent = nowMs() - X_DAYS.later * DAY;
		const posts = await ownXPosts(account, Math.max(since, recent));
		// Older ones come without your replies, so a thread's count there can include its own second post. They are only shown, never logged.
		if (since < recent) posts.push(...(await ownXPosts(account, since, true)).filter((p) => p.at < recent));
		return posts.filter((p) => !p.isReply).map((p) => ({ id: p.id, keys: [p.id], url: xUrl(account, p.id), text: p.text, shown: p.shown, at: p.at, replies: threadReplies(p.id, posts), likes: p.likes, views: p.views, kind: p.kind, picture: p.picture }));
	}
	if (account.platform === 'instagram') {
		const query = new URLSearchParams({ fields: 'id,caption,permalink,timestamp,comments_count,like_count,media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}', limit: '50' });
		const body = await call(`${GRAPH}/${account.account_id}/media?${query}`, { headers: bearer(await freshToken(account)) });
		return ((body.data ?? []) as Answer[])
			.map((m) => {
				const child = m.children?.data?.[0];
				return {
					id: m.id,
					keys: [readPostLink(m.permalink ?? '')?.key ?? m.id],
					url: m.permalink ?? '',
					text: m.caption ?? '',
					at: Date.parse(m.timestamp),
					replies: m.comments_count ?? 0,
					likes: m.like_count ?? null,
					views: null,
					kind: (m.media_type === 'VIDEO' ? 'video' : m.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'picture') as PostKind,
					picture: m.thumbnail_url ?? (m.media_type === 'IMAGE' ? m.media_url : (child?.thumbnail_url ?? (child?.media_type === 'IMAGE' ? child.media_url : null))) ?? null
				};
			})
			.filter((m) => m.at >= since);
	}
	if (account.platform === 'tiktok') {
		const headers = { ...bearer(await freshToken(account)), 'content-type': 'application/json' };
		const videos: Answer[] = [];
		// 20 a page is TikTok's most, and a page can hold less. Goes on to 50, as `keepPosts` takes fewer for all there is.
		for (let page = 0, cursor: number | undefined; videos.length < 50; page++) {
			if (page === 20) throw new Error('it sends almost empty pages');
			const data = tiktokData(await call('https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,create_time,cover_image_url,share_url,view_count,like_count,comment_count', { method: 'POST', headers, body: JSON.stringify({ max_count: 20, cursor }) }));
			videos.push(...(data.videos ?? []));
			if (!data.has_more) break;
			cursor = data.cursor;
		}
		return videos
			.map((v) => ({ id: String(v.id), keys: [String(v.id)], url: v.share_url ?? '', text: v.video_description || v.title || '', at: v.create_time * 1000, replies: v.comment_count ?? 0, likes: v.like_count ?? null, views: v.view_count ?? null, kind: 'video' as PostKind, picture: v.cover_image_url ?? null }))
			.filter((v) => v.at >= since);
	}
	const key = { 'x-goog-api-key': env('YOUTUBE_API_KEY') };
	// Every channel's uploads are a playlist named after it: UC… becomes UU….
	const list = await call(`https://www.googleapis.com/youtube/v3/playlistItems?${new URLSearchParams({ part: 'contentDetails', maxResults: '50', playlistId: account.account_id.replace(/^UC/, 'UU') })}`, { headers: key });
	const ids = ((list.items ?? []) as Answer[]).map((i) => i.contentDetails.videoId);
	if (!ids.length) return [];
	const videos = await call(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: 'snippet,statistics', id: ids.join(',') })}`, { headers: key });
	return ((videos.items ?? []) as Answer[])
		.map((v) => ({ id: v.id, keys: [v.id], url: `https://youtu.be/${v.id}`, text: v.snippet.title, at: Date.parse(v.snippet.publishedAt), replies: Number(v.statistics?.commentCount ?? 0), likes: v.statistics?.likeCount ? Number(v.statistics.likeCount) : null, views: v.statistics?.viewCount ? Number(v.statistics.viewCount) : null, kind: 'video' as PostKind, picture: (v.snippet.thumbnails?.maxres ?? v.snippet.thumbnails?.medium ?? v.snippet.thumbnails?.high)?.url ?? null }))
		.filter((v) => v.at >= since);
}

/** Instagram gives views one post at a time. A post it has no views for, or an account that did not allow it, just stays without. */
async function addInstagramViews(account: Account, posts: Remote[]): Promise<void> {
	const headers = bearer(await freshToken(account));
	// Views of older posts hardly move, so those are asked for only until there is a number.
	const known = new Set(
		db().prepare("SELECT remote_id FROM remote_post WHERE user_id = ? AND platform = 'instagram' AND account_id = ? AND views IS NOT NULL").pluck().all(account.user_id, account.account_id)
	);
	await Promise.all(
		posts
			.filter((p) => p.at > nowMs() - 35 * DAY || !known.has(p.id))
			.map(async (post) => {
				const body = await call(`${GRAPH}/${post.id}/insights?metric=views`, { headers }).catch(() => null);
				const views = body?.data?.[0]?.values?.[0]?.value ?? body?.data?.[0]?.total_value?.value;
				if (Number.isInteger(views)) post.views = views;
			})
	);
}

/** YouTube needs no sign-in: comment counts are public, so a key and the channel's name are enough. */
async function ensureYouTube(userId: string): Promise<void> {
	const saved = accounts(userId).filter((a) => a.platform === 'youtube');
	if (!configured('youtube')) return;
	const handle = `@${env('YOUTUBE_CHANNEL').replace(/^@/, '')}`;
	if (saved.some((a) => a.handle.toLowerCase() === handle.toLowerCase())) return;
	const body = await call(`https://www.googleapis.com/youtube/v3/channels?${new URLSearchParams({ part: 'id', forHandle: handle })}`, { headers: { 'x-goog-api-key': env('YOUTUBE_API_KEY') } });
	const id = body.items?.[0]?.id;
	if (!id) throw new Refused(`YouTube does not know ${handle}`, 404);
	for (const a of saved) forgetAccount(userId, 'youtube', a.account_id);
	saveAccount(userId, 'youtube', { id, handle, token: '' });
}

/** Ties a published post to its row in Posted, and brings the row's replies up. A higher number you typed stays. */
export function linkPost(userId: string, postId: number, account: Account, post: Pick<Remote, 'id' | 'url' | 'replies'>): void {
	db().transaction(() => {
		db()
			.prepare(
				`INSERT INTO post_link (user_id, platform, remote_id, post_id, account_id, url, replies, epoch) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT (user_id, platform, remote_id) DO UPDATE SET post_id = excluded.post_id, replies = excluded.replies, epoch = excluded.epoch`
			)
			.run(userId, account.platform, post.id, postId, account.account_id, post.url, post.replies, nowMs());
		// Only on a post you already logged: opening the log stays yours, as it pays XP.
		db()
			.prepare('UPDATE post_log SET replies = MAX(COALESCE(replies, 0), MIN(999, (SELECT SUM(replies) FROM post_link WHERE post_id = post_log.id))) WHERE id = ? AND user_id = ? AND result_day IS NOT NULL')
			.run(postId, userId);
	})();
}

type Logged = { id: number; text: string; title: string | null; channel: string | null; day: string };

function loggedSince(userId: string, day: string): Logged[] {
	return db()
		.prepare("SELECT l.id, l.text, l.day, p.title, p.channel FROM post_log l LEFT JOIN piece p ON p.user_id = l.user_id AND l.lesson_id = 'piece:' || p.id WHERE l.user_id = ? AND l.day >= ? ORDER BY l.id DESC")
		.all(userId, day) as Logged[];
}

const dayOf = (epoch: number) => isoDateInZone(epoch, timeZone());

export async function readAccount(account: Account): Promise<void> {
	const start = nowMs();
	const since = account.platform === 'x' ? nowMs() - (account.synced_epoch ? X_DAYS.later : X_DAYS.first) * DAY : 0;
	const logged = loggedSince(account.user_id, dayOf(since));
	const known = new Map(
		(db().prepare('SELECT remote_id, post_id FROM post_link WHERE user_id = ? AND platform = ?').all(account.user_id, account.platform) as { remote_id: string; post_id: number }[]).map((l) => [l.remote_id, l.post_id])
	);
	const posts = await readPosts(account, since);
	for (const post of posts) {
		if (account.platform === 'x' && post.at < start - X_DAYS.later * DAY) continue;
		const same = logged.filter((l) => l.day >= addDays(dayOf(post.at), -3) && l.day <= addDays(dayOf(post.at), 3) && sameText(`${l.title ?? ''}\n${l.text}`, post.text));
		// The same words on two platforms are two pieces: each takes its own. A Reel that also went to Shorts has only the one.
		const home = known.get(post.id) ?? (same.find((l) => l.channel?.trim().toLowerCase() === account.platform) ?? same[0])?.id;
		if (home) linkPost(account.user_id, home, account, post);
	}
	if (account.platform === 'instagram') await addInstagramViews(account, posts);
	db().prepare('UPDATE social_account SET synced_epoch = ?, problem = NULL WHERE user_id = ? AND platform = ? AND account_id = ?').run(nowMs(), account.user_id, account.platform, account.account_id);
	keepPosts(account, posts, start);
	await copyPictures(account, posts);
}

/** Keeps what a platform refused where you can see it, and says so once on the phone. */
export function noteProblem(account: Account, error: unknown): void {
	if (!(error instanceof Refused)) return;
	const text = error.status === 401 ? 'Sign in again' : error.message;
	const before = getAccount(account.user_id, account.platform, account.account_id)?.problem;
	db().prepare('UPDATE social_account SET problem = ? WHERE user_id = ? AND platform = ? AND account_id = ?').run(text, account.user_id, account.platform, account.account_id);
	// Instagram profiles share one sign-in: say it once, not once per profile.
	const said = error.status === 401 && accounts(account.user_id).some((a) => a.platform === account.platform && a.account_id !== account.account_id && a.problem === text);
	if (!before && !said) void pushToUser(account.user_id, { title: `${account.platform === 'figma' ? 'Figma' : PLATFORM_NAME[account.platform]} stopped answering`, body: `${account.handle}: ${text}`, url: '/settings/accounts' }).catch(() => undefined);
}

const EVERY: Record<Platform, number> = { x: DAY, instagram: 3 * 3_600_000, youtube: 3 * 3_600_000, tiktok: 3 * 3_600_000 };

/** Reads every account that is due. `now` reads them all, for the button. */
export async function countReplies(userId: string, now = false): Promise<string[]> {
	const problems: string[] = [];
	const say = (name: string, error: unknown) => {
		console.error('social', name, error instanceof Error ? error.message : 'failed');
		problems.push(`${name}: ${error instanceof Refused ? (error.status === 401 ? 'sign in again' : error.message) : 'did not answer. Try again later.'}`);
	};
	// At most one try an hour while a platform is down.
	const due = (key: string, last = 0, every = 0) => {
		if (!now && (nowMs() - last < every || nowMs() - (tried.get(key) ?? 0) < 3_600_000)) return false;
		tried.set(key, nowMs());
		return true;
	};
	if (configured('youtube') && due('youtube')) await ensureYouTube(userId).catch((error) => say('YouTube', error));
	for (const account of accounts(userId)) {
		if (!configured(account.platform) || !due(`${account.platform}:${account.account_id}`, account.synced_epoch ?? 0, EVERY[account.platform])) continue;
		try {
			await readAccount(account);
		} catch (error) {
			say(`${PLATFORM_NAME[account.platform]} ${account.handle}`, error);
			noteProblem(account, error);
		}
	}
	return problems;
}

/** TikTok's app copies a short link. It says where it leads in a header, and nothing else is opened. */
async function openShort(link: string): Promise<string> {
	const short = /^https:\/\/(?:(?:vm|vt)\.tiktok\.com|(?:www\.)?tiktok\.com\/t)\/[\w-]+/.exec(link.trim())?.[0];
	if (!short) return link;
	const stub = process.env.SOCIAL_STUB;
	const response = await fetch(stub ? short.replace('https://', `${stub}/`) : short, { redirect: 'manual', signal: AbortSignal.timeout(10_000) }).catch(() => null);
	return response?.headers.get('location') ?? link;
}

/** You pasted a post's link: finds it among your own posts and counts it from now on. Returns what went wrong, or null. */
export async function linkByUrl(userId: string, postId: number, link: string): Promise<string | null> {
	const target = readPostLink(await openShort(link));
	if (!target) return 'That is not a link to a post on X, Instagram, YouTube or TikTok.';
	const row = db().prepare('SELECT day FROM post_log WHERE user_id = ? AND id = ?').get(userId, postId) as { day: string } | undefined;
	if (!row) return 'That post is gone.';
	const mine = accounts(userId).filter((a) => a.platform === target.platform && configured(a.platform));
	if (!mine.length) return `Connect ${PLATFORM_NAME[target.platform]} in Settings first.`;
	try {
		for (const account of mine) {
			const found = (await readPosts(account, Date.parse(`${addDays(row.day, -4)}T00:00:00Z`))).find((p) => p.keys.includes(target.key));
			if (found) return linkPost(userId, postId, account, found), null;
		}
	} catch (error) {
		return error instanceof Refused ? `${PLATFORM_NAME[target.platform]}: ${error.message}` : `${PLATFORM_NAME[target.platform]} did not answer. Try again.`;
	}
	return 'That post is not on an account you connected, or it is older than the day you logged.';
}

export type Counted = { replies: number; at: number; links: SeenLink[] };

/** What was counted by itself, for every post in Posted. */
export function countedFor(userId: string): Map<number, Counted> {
	const rows = seenLinks(userId);
	const map = new Map<number, Counted>();
	for (const { post_id, epoch, ...link } of rows) {
		const seen = map.get(post_id) ?? { replies: 0, at: 0, links: [] };
		map.set(post_id, { replies: seen.replies + link.replies, at: Math.max(seen.at, epoch), links: [...seen.links, link] });
	}
	return map;
}
