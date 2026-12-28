import fs from 'node:fs';
import { PLATFORM_NAME, planPost, samePost, type PostPlan } from '$lib/social';
import { randomId } from './crypto';
import { db, owner } from './db';
import { mediaFile, publicMediaUrl } from './media';
import { getPiece, postPiece } from './pieces';
import { pushToUser } from './push';
import { bearer, call, countReplies, freshToken, getAccount, jsonBody, linkPost, noteProblem, ownXPosts, readAccount, Refused, xUrl, type Account } from './social';
import { nowMs } from './time';

/** `ids` are the X posts already public, `container` is what Instagram prepared, `media` the Instagram post, `seen` posts on your profile you were already shown. */
type State = { ids: string[]; container?: string; media?: string; seen?: string[] };
type Parts = PostPlan['parts'];
/** failed: nothing more went out. unsure: the platform never answered, so the next try looks before it sends. */
type Status = 'sending' | 'sent' | 'failed' | 'unsure';
type Row = {
	user_id: string;
	piece_id: string;
	platform: 'x' | 'instagram';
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

function getRow(userId: string, pieceId: string): Row | undefined {
	const row = db().prepare('SELECT * FROM publish WHERE user_id = ? AND piece_id = ?').get(userId, pieceId) as Row | undefined;
	if (row?.status !== 'sending' || nowMs() - row.epoch < SILENT) return row;
	const gone = { status: 'unsure' as const, detail: 'Pokedex restarted while this was going out.' };
	db().prepare('UPDATE publish SET status = ?, detail = ? WHERE user_id = ? AND piece_id = ? AND run = ?').run(gone.status, gone.detail, userId, pieceId, row.run);
	return { ...row, ...gone };
}

export function publishView(userId: string, pieceId: string) {
	const row = getRow(userId, pieceId);
	return row ? { status: row.status, platform: row.platform, account: row.account_id, out: row.out, detail: row.detail, url: row.url } : null;
}

export const isSending = (userId: string, pieceId: string) => getRow(userId, pieceId)?.status === 'sending';
/** Going out, or maybe out: the words must stay as they were sent, or the next try can't recognise them. */
export const isLocked = (userId: string, pieceId: string) => ['sending', 'unsure'].includes(getRow(userId, pieceId)?.status ?? '');

/** The account this brand last posted from, so the right one is already picked. */
export function lastAccountFor(userId: string, brand: string | null, platform: string): string | null {
	const row = db()
		.prepare("SELECT x.account_id FROM publish x JOIN piece p ON p.user_id = x.user_id AND p.id = x.piece_id WHERE x.user_id = ? AND x.platform = ? AND p.brand IS ? AND x.status = 'sent' ORDER BY x.started_epoch DESC LIMIT 1")
		.get(userId, platform, brand) as { account_id: string } | undefined;
	return row?.account_id ?? null;
}

/** Starts sending and returns at once: a video takes minutes. `shown` is what the screen showed you. Returns what stands in the way, or null. */
export function startPublish(userId: string, pieceId: string, accountId: string, shown: string): string | null {
	const piece = getPiece(userId, pieceId);
	if (!piece || piece.posted_day) return 'This one is already posted.';
	const platform = planPost(piece.channel, piece.posts)?.platform;
	const account = platform && getAccount(userId, platform, accountId);
	if (!account) return 'Pick the account to post from.';
	const plan = planPost(piece.channel, piece.posts, account.long_posts === 1)!;
	if (plan.needsMedia) return 'Add the finished video or pictures first.';
	if (plan.problems.length) return plan.problems[0];
	if (shown !== JSON.stringify(plan.parts)) return 'This post changed since you opened it. Look at it once more, then post.';
	if (plan.parts.some((p) => p.media.some((name) => !mediaFile(name)))) return 'A picture or video has not arrived yet.';
	const before = getRow(userId, pieceId);
	if (before?.status === 'sending') return null;
	const unsure = before?.status === 'unsure';
	if (unsure && nowMs() - before.epoch < SETTLE) return 'Give it a minute first, so a post that did go out shows up on your profile.';
	// Half a thread, or one that may be out, can only go on where it started.
	const going = before && (before.out > 0 || unsure) ? before : null;
	if (going && going.account_id !== accountId) return 'Finish it from the account it started on.';
	const parts: Parts = !going ? plan.parts : unsure ? JSON.parse(going.parts_json) : [...(JSON.parse(going.parts_json) as Parts).slice(0, going.out), ...plan.parts.slice(going.out)];
	const row: Row = {
		user_id: userId,
		piece_id: pieceId,
		platform: plan.platform,
		account_id: accountId,
		status: 'sending',
		run: randomId(),
		parts_json: JSON.stringify(parts),
		state_json: going?.state_json ?? '{"ids":[]}',
		out: going?.out ?? 0,
		epoch: nowMs(),
		detail: null,
		url: null,
		started_epoch: going?.started_epoch ?? nowMs()
	};
	db()
		.prepare(
			`INSERT OR REPLACE INTO publish (user_id, piece_id, platform, account_id, status, run, parts_json, state_json, out, epoch, detail, url, started_epoch)
			 VALUES (@user_id, @piece_id, @platform, @account_id, @status, @run, @parts_json, @state_json, @out, @epoch, @detail, @url, @started_epoch)`
		)
		.run(row);
	void send(row, account, parts, unsure, piece.title);
	return null;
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

async function send(row: Row, account: Account, parts: Parts, look: boolean, title: string): Promise<void> {
	const state = JSON.parse(row.state_json) as State;
	const write = (set: Partial<Row> = {}) => {
		Object.assign(row, set, { state_json: JSON.stringify(state), out: state.ids.length, epoch: nowMs() });
		const { changes } = db()
			.prepare('UPDATE publish SET status = @status, state_json = @state_json, out = @out, epoch = @epoch, detail = @detail, url = @url WHERE user_id = @user_id AND piece_id = @piece_id AND run = @run')
			.run(row);
		return changes > 0;
	};
	const mine = () => (db().prepare('SELECT status FROM publish WHERE user_id = ? AND piece_id = ? AND run = ?').get(row.user_id, row.piece_id, row.run) as { status: Status } | undefined)?.status === 'sending';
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
				throw error instanceof Refused ? error : new Unsure(`${PLATFORM_NAME[row.platform]} did not answer.`);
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
		// So it shows on your Posts page today, once the platform lists it, and not at the next daily read.
		setTimeout(() => void readAccount(getAccount(row.user_id, account.platform, account.account_id) ?? account).catch(() => undefined), SETTLE).unref();
	} catch (error) {
		if (error instanceof Replaced) return;
		const name = PLATFORM_NAME[row.platform];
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
		void pushToUser(row.user_id, { title: unsure ? 'Check if this went out' : 'This did not go out', body: `${title}. ${why}`, url: `/roadmap/${encodeURIComponent(row.piece_id)}` }).catch(() => undefined);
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
			throw new Unsure(`There is a newer post on your profile that reads a little differently: ${xUrl(account, other.id)}. If that is this one, mark it posted by hand. If not, tap Finish posting again.`);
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

const INSTAGRAM = 'https://graph.instagram.com/v25.0';

async function sendToInstagram(account: Account, part: Parts[number], { state, started, save, settled, goPublic }: Turn): Promise<string> {
	const token = await freshToken(account);
	const get = (path: string) => call(`${INSTAGRAM}/${path}`, { headers: bearer(token) });
	const prepare = async (body: Record<string, unknown>) => String((await call(`${INSTAGRAM}/${account.account_id}/media`, jsonBody(token, body), 60_000)).id);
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
		const { data } = await get(`${account.account_id}/media?fields=id,timestamp&limit=5`);
		const found = (data as { id: string; timestamp: string }[]).find((m) => Date.parse(m.timestamp) >= started - 60_000);
		if (!found) throw new Unsure('Instagram says it is out, but does not list it yet.');
		state.media = found.id;
	} else {
		if (before !== 'FINISHED' && before !== 'IN_PROGRESS') {
			const file = (name: string) => (mediaFile(name)?.type.startsWith('video/') ? { video_url: publicMediaUrl(name) } : { image_url: publicMediaUrl(name) });
			if (part.media.length === 1) {
				const one = file(part.media[0]);
				state.container = await prepare({ ...one, ...('video_url' in one ? { media_type: 'REELS' } : {}), caption: part.text });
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
		const out = await goPublic(() => call(`${INSTAGRAM}/${account.account_id}/media_publish`, jsonBody(token, { creation_id: state.container }), 60_000));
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
	setInterval(() => void countReplies(owner().id).catch((error) => console.error('social', error instanceof Error ? error.message : error)), 10 * 60_000).unref();
}
