import fs from 'node:fs';
import { isoDateInZone } from '$lib/calendar';
import { byHand, hasCaption, mediaIndex, ownTarget, planFor, samePost, TARGET_NAME, type PostPlan, type Song, type Target } from '$lib/social';
import { randomId } from './crypto';
import { db, owner } from './db';
import { timeZone } from './env';
import { mediaFile, publicMediaUrl } from './media';
import { editPiece, getPiece, postPiece } from './pieces';
import { pushToUser } from './push';
import { bearer, call, countReplies, freshToken, getAccount, GRAPH, jsonBody, linkPost, noteProblem, ownXPosts, readAccount, Refused, xUrl, type Account } from './social';
import { formatInZone, nowIso, nowMs } from './time';

/** `ids` are the X posts already public, `container` is what Instagram prepared, `media` the Instagram post, `seen` posts on your profile you were already shown. */
type State = { ids: string[]; container?: string; media?: string; seen?: string[] };
type Parts = PostPlan['parts'];
/** scheduled: waits for its time. reminded: its time came, and you post it yourself. failed: nothing more went out. unsure: the platform never answered, so the next try looks before it sends. */
type Status = 'scheduled' | 'reminded' | 'sending' | 'sent' | 'failed' | 'unsure';
type Row = {
	user_id: string;
	piece_id: string;
	platform: Target;
	/** Empty for the ones you post by hand. */
	account_id: string;
	status: Status;
	/** Which try this is. A try that lost its row stops before it posts anything more. */
	run: string;
	/** What is being sent, as it was when it started. */
	parts_json: string;
	state_json: string;
	out: number;
	/** While sending, a sign of life every few seconds. */
	epoch: number;
	detail: string | null;
	url: string | null;
	started_epoch: number;
	/** The time you picked. Null when you posted it right away. */
	at: number | null;
};

/** The request that makes something public got no clear answer. */
class Unsure extends Error {}
/** Another try took over, so this one must not send or write anything. */
class Replaced extends Error {}

const BEAT = 10_000;
/** No sign of life for this long: the server that was sending is gone. Longer than any request that makes a post public. */
const SILENT = 90_000;
/** How long X may take to show a post on your profile. */
const SETTLE = process.env.SOCIAL_STUB ? 0 : 60_000;

/** Pokedex was off when the time came. Later than this, the moment has passed and you decide. */
const LATE = 60 * 60_000;
const KEY = 'user_id = ? AND piece_id = ? AND platform = ?';
const RESTARTED = 'Pokedex restarted while this was going out.';

const pushAbout = (row: Row, title: string, body: string) => void pushToUser(row.user_id, { title, body, url: `/roadmap/${encodeURIComponent(row.piece_id)}` }).catch(() => undefined);
const titleOf = (row: Row) => getPiece(row.user_id, row.piece_id)?.title ?? 'Your post';

/** A post whose server is gone may be out or not. True when this call was the one to notice. */
const giveUp = (row: Row) =>
	db().prepare(`UPDATE publish SET status = 'unsure', detail = ? WHERE ${KEY} AND run = ? AND status = 'sending' AND epoch = ?`).run(RESTARTED, row.user_id, row.piece_id, row.platform, row.run, row.epoch).changes > 0;

function rowsOf(userId: string, pieceId: string): Row[] {
	const read = () => db().prepare('SELECT * FROM publish WHERE user_id = ? AND piece_id = ? ORDER BY COALESCE(at, started_epoch), platform').all(userId, pieceId) as Row[];
	const rows = read();
	return rows.filter((row) => row.status === 'sending' && nowMs() - row.epoch >= SILENT && giveUp(row)).length ? read() : rows;
}

/** Every platform this piece is on, or on its way to. */
export function publishViews(userId: string, pieceId: string) {
	return rowsOf(userId, pieceId).map((row) => {
		const parts = JSON.parse(row.parts_json) as Parts;
		return {
			status: row.status,
			platform: row.platform,
			account: row.account_id,
			out: row.out,
			of: parts.length,
			detail: row.detail,
			url: row.url,
			/** What is on its way there, when it is one post. */
			text: parts.length === 1 ? parts[0].text : undefined,
			media: parts.flatMap((p) => p.media),
			song: parts[0]?.song,
			at: row.at ? formatInZone(row.at).slice(0, 16) : null
		};
	});
}

/** Has a time, is going out, or maybe out: the words must stay as you approved them, or the next try can't recognise them. */
export const isLocked = (userId: string, pieceId: string) => rowsOf(userId, pieceId).some((r) => ['scheduled', 'reminded', 'sending', 'unsure'].includes(r.status));

/** A file on a post that waits or is going out: what goes out is what you approved. */
export const mediaLocked = (name: string) =>
	(db().prepare("SELECT parts_json FROM publish WHERE status IN ('scheduled', 'reminded', 'sending', 'unsure')").all() as { parts_json: string }[]).some((r) => (JSON.parse(r.parts_json) as Parts).some((p) => p.media.includes(name)));

/** The accounts this brand last posted from, so the right one is already picked. */
export function lastAccounts(userId: string, brand: string | null): Partial<Record<Target, string>> {
	const rows = db()
		.prepare("SELECT x.platform, x.account_id FROM publish x JOIN piece p ON p.user_id = x.user_id AND p.id = x.piece_id WHERE x.user_id = ? AND p.brand IS ? AND x.status IN ('sent', 'scheduled') AND x.account_id != '' ORDER BY x.started_epoch")
		.all(userId, brand) as { platform: Target; account_id: string }[];
	return Object.fromEntries(rows.map((r) => [r.platform, r.account_id]));
}

/** `shown` is what the screen showed you, `text` your version for this platform. */
/** `hand`: you post it yourself in Instagram, where every song is. */
export type Order = { platform: Target; account: string; hand?: boolean; text?: string; song?: Song; shown: string };
type Ready = { row: Row; account: Account | null; parts: Parts; look: boolean };

/** Checks one platform. Returns what stands in the way as words, or null when it is going out already. */
function prepare(userId: string, piece: NonNullable<ReturnType<typeof getPiece>>, order: Order, at: number | null): Ready | string | null {
	const { platform } = order;
	const before = rowsOf(userId, piece.id).find((r) => r.platform === platform);
	if (before?.status === 'sent') return 'This one is already posted.';
	// A second tap on the same thing is fine. A change that comes too late must not look saved.
	if (before?.status === 'sending') return !at && before.parts_json === order.shown ? null : 'It is going out already, as it was before this change.';
	// Marked by hand before Pokedex kept a row for that.
	if (piece.posted_day && platform === ownTarget(piece.channel) && !rowsOf(userId, piece.id).length) return 'This one is already posted.';
	const hand = byHand(platform) || (platform === 'instagram' && order.hand === true);
	const account = hand ? null : getAccount(userId, platform, order.account);
	if (!account && !hand) return 'Pick the account to post from.';
	const plan = planFor(platform, piece.channel, piece.posts, { longPosts: account?.long_posts === 1, text: order.text, song: hand ? undefined : order.song });
	if (!plan) return 'This post can not go there.';
	if (plan.needsMedia) return 'Add the finished video or pictures first.';
	if (plan.problems.length) return plan.problems[0];
	if (order.shown !== JSON.stringify(plan.parts)) return 'This post changed since you opened it. Look at it once more, then post.';
	if (plan.parts.some((p) => p.media.some((name) => !mediaFile(name)))) return 'A picture or video has not arrived yet.';
	if (at && account?.problem === 'Sign in again') return 'Connect this account again in Settings first.';
	// X renews its sign-in by itself. Instagram's ends on a day we know.
	if (at && platform === 'instagram' && account?.expires_epoch && account.expires_epoch <= at) return 'The sign-in ends before that time. Connect Instagram again in Settings first.';
	const unsure = before?.status === 'unsure';
	if (unsure && nowMs() - before.epoch < SETTLE) return 'Give it a minute first, so a post that did go out shows up on your profile.';
	// Half a thread, or one that may be out, can only go on where it started.
	const going = before && (before.out > 0 || unsure) ? before : null;
	if (going && at) return 'It is partly out, or may be. Finish it now.';
	if (going && going.account_id !== (account?.account_id ?? '')) return 'Finish it from the account it started on.';
	const parts: Parts = !going ? plan.parts : unsure ? JSON.parse(going.parts_json) : [...(JSON.parse(going.parts_json) as Parts).slice(0, going.out), ...plan.parts.slice(going.out)];
	return {
		account,
		parts,
		look: unsure,
		row: {
			user_id: userId,
			piece_id: piece.id,
			platform,
			account_id: account?.account_id ?? '',
			status: at ? 'scheduled' : account ? 'sending' : 'reminded',
			run: randomId(),
			parts_json: JSON.stringify(parts),
			state_json: going?.state_json ?? '{"ids":[]}',
			out: going?.out ?? 0,
			epoch: nowMs(),
			detail: null,
			url: null,
			started_epoch: going?.started_epoch ?? nowMs(),
			at
		}
	};
}

const putRow = (row: Row) =>
	db()
		.prepare(
			`INSERT OR REPLACE INTO publish (user_id, piece_id, platform, account_id, status, run, parts_json, state_json, out, epoch, detail, url, started_epoch, at)
			 VALUES (@user_id, @piece_id, @platform, @account_id, @status, @run, @parts_json, @state_json, @out, @epoch, @detail, @url, @started_epoch, @at)`
		)
		.run(row);

/** Sends now, or keeps it for `at`, on every platform you picked or on none. Returns at once, as a video takes minutes: what stands in the way, or null. */
export function startPublish(userId: string, pieceId: string, orders: Order[], at: number | null): string | null {
	if (at && at <= nowMs()) return 'That time is over. Pick a later one.';
	const result = db()
		.transaction((): Ready[] | string => {
			const piece = getPiece(userId, pieceId);
			if (!piece) return 'This post is gone.';
			const ready: Ready[] = [];
			for (const order of orders) {
				const one = prepare(userId, piece, order, at);
				if (typeof one === 'string') return orders.length > 1 ? `${TARGET_NAME[order.platform]}: ${one}` : one;
				if (one) ready.push(one);
			}
			// Your version for the platform it was written for is the piece itself.
			const own = orders.find((o) => o.platform === ownTarget(piece.channel) && o.text?.trim());
			const index = mediaIndex(piece.posts);
			if (own && hasCaption(piece.posts) && ready.some((r) => r.row.platform === own.platform && r.parts.length === 1) && piece.posts[index].text !== own.text) editPiece(userId, pieceId, piece.posts.map((p, i) => (i === index ? own.text! : p.text)));
			for (const { row } of ready) putRow(row);
			if (at && !piece.posted_day) moveDay(userId, pieceId);
			return ready;
		})
		.immediate();
	if (typeof result === 'string') return result;
	for (const { row, account, parts, look } of result) if (row.status === 'sending') void send(row, account!, parts, look);
	return null;
}

/** On the Roadmap it stands under the day it first goes out. */
function moveDay(userId: string, pieceId: string): void {
	const at = db().prepare("SELECT MIN(at) FROM publish WHERE user_id = ? AND piece_id = ? AND status = 'scheduled'").pluck().get(userId, pieceId) as number | null;
	if (at) db().prepare('UPDATE piece SET post_on = ?, updated_at = ? WHERE user_id = ? AND id = ?').run(isoDateInZone(at, timeZone()), nowIso(), userId, pieceId);
}

/** Takes a time, a reminder, or a try that sent nothing off again. */
export const unschedule = (userId: string, pieceId: string, platform: string): boolean => db().prepare(`DELETE FROM publish WHERE ${KEY} AND (status IN ('scheduled', 'reminded') OR (status = 'failed' AND out = 0))`).run(userId, pieceId, platform).changes > 0;

/** You posted it yourself, on `platform` or on the one it was written for. Returns what stands in the way, or null. */
export function postedByHand(userId: string, pieceId: string, platform?: string): string | null {
	return db()
		.transaction(() => {
			const piece = getPiece(userId, pieceId);
			if (!piece) return 'This post is gone.';
			const rows = rowsOf(userId, pieceId);
			const target = platform ?? ownTarget(piece.channel);
			const row = rows.find((r) => r.platform === target);
			if (row?.status === 'sending') return 'It is going out right now.';
			if (platform ? !['reminded', 'failed', 'unsure'].includes(row?.status ?? '') && !(row?.status === 'scheduled' && !row.account_id) : row?.status === 'scheduled') return platform ? 'There is nothing to mark here.' : 'It has a time already. Take that off first.';
			if (!postPiece(userId, pieceId, platform ? (JSON.parse(row!.parts_json) as Parts)[0].text || undefined : undefined) && !platform) return 'Already posted';
			const now = nowMs();
			if (row) db().prepare(`UPDATE publish SET status = 'sent', detail = NULL, run = ?, epoch = ? WHERE ${KEY}`).run(randomId(), now, userId, pieceId, target);
			else if (target) putRow({ user_id: userId, piece_id: pieceId, platform: target as Target, account_id: '', status: 'sent', run: randomId(), parts_json: '[]', state_json: '{"ids":[]}', out: 0, epoch: now, detail: null, url: null, started_epoch: now, at: null });
			return null;
		})
		.immediate();
}

/** Sends everything whose time has come, and says so when a restart cut one off. */
function sendDue(): void {
	const now = nowMs();
	for (const row of db().prepare("SELECT * FROM publish WHERE status = 'sending' AND epoch <= ?").all(now - SILENT) as Row[]) if (giveUp(row)) pushAbout(row, 'Check if this went out', `${titleOf(row)}, on ${TARGET_NAME[row.platform]}. ${RESTARTED}`);
	for (const due of db().prepare("SELECT * FROM publish WHERE status = 'scheduled' AND at <= ? ORDER BY at").all(now) as Row[]) {
		const row: Row = { ...due, status: due.account_id ? 'sending' : 'reminded', run: randomId(), epoch: now, started_epoch: now };
		// Taken before anything is sent: during a deploy two servers look at the same list.
		const mine = db().prepare(`UPDATE publish SET status = ?, run = ?, epoch = ?, started_epoch = ? WHERE ${KEY} AND run = ? AND status = 'scheduled'`).run(row.status, row.run, now, now, row.user_id, row.piece_id, row.platform, due.run);
		if (!mine.changes) continue;
		const name = TARGET_NAME[row.platform];
		if (row.status === 'reminded') {
			pushAbout(row, `Time to post on ${name}`, `${titleOf(row)}. The text and the files are ready.`);
			continue;
		}
		const parts = JSON.parse(row.parts_json) as Parts;
		const account = getAccount(row.user_id, row.platform, row.account_id);
		const stop =
			now - due.at! > LATE
				? 'Pokedex was off at that time. Post it now or pick a new time.'
				: !account
					? 'That account is no longer connected.'
					: parts.some((p) => p.media.some((file) => !mediaFile(file)))
						? 'A picture or video is missing.'
						: null;
		if (stop) {
			db().prepare(`UPDATE publish SET status = 'failed', detail = ? WHERE ${KEY} AND run = ?`).run(stop, row.user_id, row.piece_id, row.platform, row.run);
			pushAbout(row, `Not posted on ${name}`, `${titleOf(row)}. ${stop}`);
		} else void send(row, account!, parts, false);
	}
}

type Turn = {
	state: State;
	started: number;
	/** The last try never got an answer, so look at the profile first. */
	look: boolean;
	/** Saves how far it is. */
	save: () => void;
	/** That look is done: from here a refusal means nothing went out. */
	settled: () => void;
	/** Runs the one request that makes a post public, only while this try still owns the row. */
	goPublic: (work: () => Promise<Record<string, any>>) => Promise<Record<string, any>>;
};

async function send(row: Row, account: Account, parts: Parts, look: boolean): Promise<void> {
	const state = JSON.parse(row.state_json) as State;
	const write = (set: Partial<Row> = {}) => {
		Object.assign(row, set, { state_json: JSON.stringify(state), out: state.ids.length, epoch: nowMs() });
		const { changes } = db()
			.prepare('UPDATE publish SET status = @status, state_json = @state_json, out = @out, epoch = @epoch, detail = @detail, url = @url WHERE user_id = @user_id AND piece_id = @piece_id AND platform = @platform AND run = @run')
			.run(row);
		return changes > 0;
	};
	const mine = () => (db().prepare(`SELECT status FROM publish WHERE ${KEY} AND run = ?`).get(row.user_id, row.piece_id, row.platform, row.run) as { status: Status } | undefined)?.status === 'sending';
	const beat = setInterval(() => mine() && write(), BEAT);
	let open = look;
	const turn: Turn = {
		state,
		started: row.started_epoch,
		look,
		save: () => void write(),
		settled: () => (open = false),
		goPublic: async (work) => {
			if (!mine()) throw new Replaced();
			try {
				return await work();
			} catch (error) {
				// A refusal is a no. Anything else may still have gone through.
				throw error instanceof Refused ? error : new Unsure(`${TARGET_NAME[row.platform]} did not answer.`);
			}
		}
	};
	try {
		const url = row.platform === 'x' ? await sendToX(account, parts, turn) : await sendToInstagram(account, parts[0], turn);
		db().transaction(() => {
			postPiece(row.user_id, row.piece_id, parts.map((p) => p.text).join('\n\n'));
			const post = db().prepare('SELECT id FROM post_log WHERE user_id = ? AND lesson_id = ? ORDER BY id DESC').get(row.user_id, `piece:${row.piece_id}`) as { id: number } | undefined;
			if (post) linkPost(row.user_id, post.id, account, { id: state.media ?? state.ids[0], url, replies: 0 });
			write({ status: 'sent', url });
		})();
		if (row.at) pushAbout(row, `It is out on ${TARGET_NAME[row.platform]}`, titleOf(row));
		// So it shows on your Posts page today, once the platform lists it, and not at the next daily read.
		setTimeout(() => void readAccount(getAccount(row.user_id, account.platform, account.account_id) ?? account).catch(() => undefined), SETTLE).unref();
	} catch (error) {
		if (error instanceof Replaced) return;
		const name = TARGET_NAME[row.platform];
		const unsure = open || error instanceof Unsure;
		const why =
			error instanceof Refused
				? `${name} said: ${error.message}`
				: error instanceof Unsure
					? error.message
					: error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError')
						? `${name} did not answer.`
						: `${name}: ${error instanceof Error ? error.message : 'it failed'}`;
		console.error('publish', row.platform, error instanceof Error ? error.message : 'failed');
		if (!write({ status: unsure ? 'unsure' : 'failed', detail: why })) return;
		if (error instanceof Refused && error.status === 401) noteProblem(account, error);
		pushAbout(row, unsure ? 'Check if this went out' : `Not posted on ${name}`, `${titleOf(row)}. ${why}`);
	} finally {
		clearInterval(beat);
	}
}

/** Already counted on one of your logged posts, so it is not the one being looked for. */
const linked = (account: Account, id: string) => !!db().prepare('SELECT 1 FROM post_link WHERE user_id = ? AND platform = ? AND remote_id = ?').get(account.user_id, account.platform, id);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, process.env.SOCIAL_STUB ? 20 : ms));

async function sendToX(account: Account, parts: Parts, { state, started, look, save, settled, goPublic }: Turn): Promise<string> {
	const next = parts[state.ids.length];
	if (look && next) {
		// Last time X never answered. If that post is on your profile, it went out: take it and go on from there.
		const root = state.ids[0];
		const there = (await ownXPosts(account, started - 60_000)).filter((p) => !state.ids.includes(p.id) && (root ? p.conversation === root && p.replyToMe : !p.isReply));
		const found = there.find((p) => samePost(next.text, p.text));
		const other = there.find((p) => !state.seen?.includes(p.id) && !linked(account, p.id));
		if (found) state.ids.push(found.id);
		else if (other) {
			// It reads differently, so you decide. Asked once: the next try sends.
			state.seen = there.map((p) => p.id);
			throw new Unsure(`There is a newer post on your profile that reads a little differently: ${xUrl(account, other.id)}. If that is this one, tap It is out. If not, tap Finish posting again.`);
		}
	}
	settled();
	save();
	// Every file first: a video X refuses should stop the thread before any of it is public.
	const media = new Map<number, string[]>();
	for (let i = state.ids.length; i < parts.length; i++) {
		const ids: string[] = [];
		for (const name of parts[i].media) ids.push(await uploadToX(account, name));
		media.set(i, ids);
	}
	for (let i = state.ids.length; i < parts.length; i++) {
		const files = media.get(i) ?? [];
		const token = await freshToken(account);
		const post = await goPublic(() =>
			call(
				'https://api.x.com/2/tweets',
				jsonBody(token, {
					text: parts[i].text,
					...(files.length ? { media: { media_ids: files } } : {}),
					...(i ? { reply: { in_reply_to_tweet_id: state.ids[i - 1] } } : {})
				})
			)
		);
		if (!post.data?.id) throw new Unsure('X sent no number back for the post.');
		state.ids.push(post.data.id);
		save();
	}
	return xUrl(account, state.ids[0]);
}

const CHUNK = 4 * 1024 * 1024;

async function uploadToX(account: Account, name: string): Promise<string> {
	const file = mediaFile(name);
	if (!file) throw new Refused(`${name} is missing`, 404);
	// Asked for each time: preparing a long video can outlast a sign-in.
	const token = () => freshToken(account);
	const video = file.type.startsWith('video/');
	const base = 'https://api.x.com/2/media/upload';
	const { data } = await call(`${base}/initialize`, jsonBody(await token(), { media_type: file.type, total_bytes: file.size, media_category: video ? 'tweet_video' : 'tweet_image' }));
	const handle = await fs.promises.open(file.file);
	try {
		for (let i = 0; i * CHUNK < file.size; i++) {
			const bytes = Buffer.alloc(Math.min(CHUNK, file.size - i * CHUNK));
			await handle.read(bytes, 0, bytes.length, i * CHUNK);
			const form = new FormData();
			form.set('segment_index', String(i));
			form.set('media', new Blob([bytes]), name);
			await call(`${base}/${data.id}/append`, { method: 'POST', headers: bearer(await token()), body: form }, 120_000);
		}
	} finally {
		await handle.close();
	}
	let info = (await call(`${base}/${data.id}/finalize`, { method: 'POST', headers: bearer(await token()) }, 120_000)).data?.processing_info;
	for (const end = nowMs() + 15 * 60_000; info && info.state !== 'succeeded'; ) {
		if (info.state === 'failed') throw new Refused(info.error?.message ?? 'it could not read that video', 400);
		if (nowMs() > end) throw new Refused('the video took too long to prepare', 400);
		await wait((info.check_after_secs ?? 5) * 1000);
		info = (await call(`${base}?${new URLSearchParams({ command: 'STATUS', media_id: data.id })}`, { headers: bearer(await token()) })).data?.processing_info;
	}
	return data.id;
}

async function sendToInstagram(account: Account, part: Parts[number], { state, started, save, settled, goPublic }: Turn): Promise<string> {
	const token = await freshToken(account);
	const get = (path: string) => call(`${GRAPH}/${path}`, { headers: bearer(token) });
	const prepare = async (body: Record<string, unknown>) => String((await call(`${GRAPH}/${account.account_id}/media`, jsonBody(token, body), 60_000)).id);
	const statusOf = async (id: string) => (await get(`${id}?fields=status_code,status`)) as { status_code: string; status?: string };
	const ready = async (id: string) => {
		for (const end = nowMs() + 15 * 60_000; nowMs() < end; await wait(5000)) {
			const { status_code, status } = await statusOf(id);
			if (status_code === 'FINISHED' || status_code === 'PUBLISHED') return;
			if (status_code !== 'IN_PROGRESS') throw new Refused(status || 'it could not read that file', 400);
		}
		throw new Refused('the video took too long to prepare', 400);
	};
	// A second try picks up what the first one prepared. Instagram says itself whether that one went out.
	const before = state.container ? (await statusOf(state.container)).status_code : null;
	if (before === 'PUBLISHED') {
		const { data } = await get(`${account.account_id}/media?fields=id,timestamp,caption&limit=10`);
		const there = (data as { id: string; timestamp: string; caption?: string }[]).filter((m) => Date.parse(m.timestamp) >= started - 60_000 && !linked(account, m.id));
		const found = there.find((m) => samePost(part.text, m.caption ?? '')) ?? there[0];
		if (!found) throw new Unsure('Instagram says it is out, but does not list it yet.');
		state.media = found.id;
	} else {
		if (before !== 'FINISHED' && before !== 'IN_PROGRESS') {
			const file = (name: string) => (mediaFile(name)?.type.startsWith('video/') ? { video_url: publicMediaUrl(name) } : { image_url: publicMediaUrl(name) });
			if (part.media.length === 1) {
				const one = file(part.media[0]);
				state.container = await prepare({ ...one, ...('video_url' in one ? { media_type: 'REELS' } : {}), ...(part.song && { audio_configuration: JSON.stringify({ audio_id: part.song.id, audio_volume: part.song.volume, video_volume: part.song.voice }) }), caption: part.text });
			} else {
				const children: string[] = [];
				for (const name of part.media) {
					const one = file(name);
					children.push(await prepare({ ...one, ...('video_url' in one ? { media_type: 'VIDEO' } : {}), is_carousel_item: true }));
				}
				for (const child of children) await ready(child);
				state.container = await prepare({ media_type: 'CAROUSEL', children: children.join(','), caption: part.text });
			}
		}
		settled();
		save();
		await ready(state.container!);
		const out = await goPublic(() => call(`${GRAPH}/${account.account_id}/media_publish`, jsonBody(token, { creation_id: state.container }), 60_000));
		if (!out.id) throw new Unsure('Instagram sent no number back for the post.');
		state.media = String(out.id);
	}
	save();
	// It is out. A missing link must not turn that into a failure.
	return (await get(`${state.media}?fields=permalink`).catch(() => null))?.permalink ?? `https://www.instagram.com/${account.handle.slice(1)}/`;
}

let started = false;

/** One timer in the server process, like the coach. Each account is read only when it is due. */
export function startSocial(): void {
	if (started) return;
	started = true;
	const due = () => {
		try {
			sendDue();
		} catch (error) {
			console.error('schedule', error instanceof Error ? error.message : error);
		}
	};
	setInterval(due, process.env.SOCIAL_STUB ? 200 : 15_000).unref();
	setInterval(() => void countReplies(owner().id).catch((error) => console.error('social', error instanceof Error ? error.message : error)), 10 * 60_000).unref();
}
