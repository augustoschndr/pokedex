import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { addDays, isIsoDate, isoDateInZone } from '$lib/calendar';
import { POST_XP } from '$lib/learn/course';
import { figmaUrl, readFigmaLink, type FigmaSpot } from '$lib/figma';
import { hasCaption, isVideo, isYours, mediaIndex, ownTarget, TARGET_NAME, type Target } from '$lib/social';
import { db, HALF_OUT } from './db';
import type { IngestPayload } from './schema';
import { timeZone } from './env';
import { mediaLocked } from './publish';
import { formatInZone, nowIso, nowMs } from './time';
import { mediaFile, mediaType, ownToRaw, rawToOwn, removeMedia, saveMedia } from './media';

/** One post of a thread, with the files that go on it. */
export type PiecePost = { label?: string; text: string; media: string[] };

export type PieceView = {
	id: string;
	title: string;
	brand: string | null;
	channel: string | null;
	part: string | null;
	post_on: string | null;
	note: string | null;
	/** Where its slides are drawn. */
	figma: FigmaSpot | null;
	/** The HyperFrames project on your Mac that its video is made in. */
	hyperframes: string | null;
	/** Which structure in Learn it copies, by format id. */
	format: string | null;
	posts: PiecePost[];
	posted_day: string | null;
	/** Its next time is a reminder: you post it. */
	reminds: boolean;
	/** The next time it goes out or reminds you, as `2026-12-31T18:00` in the app's zone. */
	goes_at: string | null;
	edited: boolean;
};

type Row = Omit<PieceView, 'posts' | 'edited' | 'goes_at' | 'reminds' | 'figma'> & { hand: number | null; posts_json: string; figma: string | null; edited_epoch: number | null; at: number | null };

const view = ({ posts_json, edited_epoch, at, hand, figma, ...row }: Row): PieceView => ({ ...row, figma: figma ? readFigmaLink(figma) : null, goes_at: at ? formatInZone(at).slice(0, 16) : null, reminds: hand === 1, posts: JSON.parse(posts_json) as PiecePost[], edited: edited_epoch !== null });
const COLUMNS =
	"id, title, brand, channel, part, post_on, note, format, figma, hyperframes, posts_json, posted_day, edited_epoch, (SELECT MIN(at) FROM publish WHERE user_id = piece.user_id AND piece_id = piece.id AND status = 'scheduled') AS at, (SELECT account_id = '' FROM publish WHERE user_id = piece.user_id AND piece_id = piece.id AND status = 'scheduled' ORDER BY at, account_id DESC LIMIT 1) AS hand";

/** Everything Claude wrote for you to post, in the order it goes out. */
export function listPieces(userId: string): PieceView[] {
	const rows = db()
		.prepare(`SELECT ${COLUMNS} FROM piece WHERE user_id = ? AND archived = 0 ORDER BY COALESCE(post_on, '9999'), sort_order, id`)
		.all(userId) as Row[];
	return rows.map(view);
}

export function getPiece(userId: string, id: string): PieceView | null {
	const row = db().prepare(`SELECT ${COLUMNS} FROM piece WHERE user_id = ? AND id = ? AND archived = 0`).get(userId, id) as Row | undefined;
	return row ? view(row) : null;
}

const stillName = (name: string, size: 'thumb' | 'cover') => `${size}-${name.replace(/\.[^.]+$/, '')}.webp`;

/** A light picture of the piece, uploaded beside its first file: `thumb-<name>.webp` for lists, `cover-<name>.webp` for the big card. */
export function stillOf(piece: PieceView, size: 'thumb' | 'cover'): string | null {
	const first = piece.posts.flatMap((post) => post.media)[0];
	const name = first && stillName(first, size);
	return name && mediaFile(name) ? name : null;
}

/** The same two light pictures for one you added in the app. A video gets none, because nothing here can read a frame of it. */
export async function makeStills(name: string): Promise<void> {
	const file = mediaType(name)?.startsWith('image/') && mediaFile(name)?.file;
	if (!file) return;
	for (const [size, width, height] of [['thumb', 240, 200], ['cover', 1000, 563]] as const) {
		saveMedia(stillName(name, size), await sharp(file).rotate().resize(width, height).webp({ quality: 80 }).toBuffer());
	}
}

/** The Bank is where you make a post right now. Without a day it stays there; with one it is on the Roadmap. */
export const isDish = (id: string) => id.startsWith('dish-');
export const inBank = (piece: Pick<PieceView, 'id' | 'post_on' | 'posted_day' | 'goes_at'>) => isDish(piece.id) && !piece.post_on && !piece.posted_day && !piece.goes_at;

/** The first sentence, short enough for a title or the start of a caption. */
function opening(text: string, most: number): string {
	const line = text.trim().split('\n')[0].trim();
	const first = line.length > most ? (/^.+?[.!?](?=\s)/.exec(line)?.[0] ?? line) : line;
	return first.length > most ? `${first.slice(0, most - 1).trimEnd()}…` : first;
}

/** What a post of yours carries on its way: the raw idea, Claude's plan to film it, and your footage. */
export type Dish = { idea: { text: string; audio: string[] } | null; /** What Claude heard in the recordings. */ heard: string | null; film: { place: string; action: string; camera?: string } | null; /** Claude wrote its words. */ cooked: boolean; takes: string[]; /** The takes Claude has cut already. */ done: string[] };
export type Stage = 'idea' | 'film' | 'edit' | 'ready';

const readDish = (json: string | null): Dish => ({ idea: null, heard: null, film: null, cooked: false, takes: [], done: [], ...(json ? (JSON.parse(json) as Partial<Dish>) : {}) });
export const dishOf = (userId: string, id: string): Dish => readDish((db().prepare('SELECT dish_json FROM piece WHERE user_id = ? AND id = ?').pluck().get(userId, id) as string | null | undefined) ?? null);
const saveDish = (userId: string, id: string, dish: Dish) => void db().prepare('UPDATE piece SET dish_json = ?, updated_at = ? WHERE user_id = ? AND id = ?').run(JSON.stringify(dish), nowIso(), userId, id);

export const isWritten = (piece: PieceView, dish: Dish): boolean => dish.cooked || piece.edited;

/** Whose turn it is: Claude writes (idea), you film, Claude edits, then it can go out. Words you changed yourself count as written. */
export function stageOf(piece: PieceView, dish: Dish): Stage {
	const written = isWritten(piece, dish);
	if (ownTarget(piece.channel) === 'x') return written ? 'ready' : 'idea';
	const files = piece.posts.flatMap((p) => p.media).filter(isYours);
	// A new take after a cut asks for a new cut; a video you picked yourself stands.
	if (files.length && !(dish.takes.some((take) => !dish.done.includes(take)) && files.every((name) => name.startsWith('cut-')))) return written ? 'ready' : 'idea';
	return dish.takes.length ? 'edit' : written ? 'film' : 'idea';
}

/** One you make yourself. A video gets its script and a caption, X only its text. `idea` is one Claude still turns into a script; a quest's own script is left as you wrote it. */
export function addDish(userId: string, text: string, target: Target, { title, idea }: { title?: string; idea?: Dish['idea'] } = {}): string {
	const words = text.trim();
	// One quest writes its caption too, under this heading.
	const [script, caption] = words.split('\n\nCAPTION:\n');
	const posts: PiecePost[] = target === 'x' ? [{ text: words, media: [] }] : [{ label: 'Script', text: script, media: [] }, { label: 'Caption', text: caption?.trim() || opening(script, 200), media: [] }];
	const id = `dish-${randomUUID()}`;
	db()
		.prepare('INSERT INTO piece (user_id, id, title, channel, posts_json, edited_epoch, dish_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
		.run(userId, id, title ?? (opening(text, 80) || 'Spoken idea'), TARGET_NAME[target], JSON.stringify(posts), idea ? null : nowMs(), idea ? JSON.stringify({ idea }) : null, nowIso());
	return id;
}

/** Yours that wait in the Bank. */
export const listDishes = (userId: string) => openDishes(userId).filter((dish) => dish.waiting);

/** Every one of yours that is not out yet, also the ones that have a day and still miss their script or their cut. */
export function openDishes(userId: string) {
	const more = new Map((db().prepare("SELECT id, dish_json, kept_back FROM piece WHERE user_id = ? AND id LIKE 'dish-%'").all(userId) as { id: string; dish_json: string | null; kept_back: number }[]).map((row) => [row.id, row]));
	return listPieces(userId)
		.filter((piece) => isDish(piece.id) && !piece.posted_day && !piece.goes_at)
		.map((piece) => {
			const { dish_json, kept_back } = more.get(piece.id)!;
			const dish = readDish(dish_json);
			const stage = stageOf(piece, dish);
			return { id: piece.id, title: piece.title, channel: piece.channel, posts: piece.posts, post_on: piece.post_on, edited: piece.edited, written: isWritten(piece, dish), ...dish, stage, waiting: inBank(piece), kept_back: kept_back === 1, thumb: stillOf(piece, 'thumb'), ready: stage === 'ready' };
		});
}

/** Your footage, for Claude to edit. */
export function addTake(userId: string, id: string, name: string): boolean {
	const piece = getPiece(userId, id);
	const dish = dishOf(userId, id);
	if (!piece || !isDish(id) || piece.posted_day || dish.takes.length >= 10) return false;
	saveDish(userId, id, { ...dish, takes: [...dish.takes, name] });
	return true;
}

/** Takes footage away, or puts it on the post as it is. False when it is not there, or too big to post. */
export function endTake(userId: string, id: string, name: string, use: boolean): boolean {
	const piece = getPiece(userId, id);
	const dish = dishOf(userId, id);
	// Old footage of a post that is out can still be deleted, to make room.
	if (!piece || !dish.takes.includes(name) || (use && piece.posted_day) || (use && piece.posts.flatMap((p) => p.media).length >= 10)) return false;
	const own = use ? rawToOwn(name) : null;
	if (use && !own) return false;
	if (own) {
		// Your pick takes the place of Claude's cut.
		for (const cut of piece.posts.flatMap((p) => p.media).filter((file) => file.startsWith('cut-'))) changeMedia(userId, id, cut, false);
		changeMedia(userId, id, own, true);
	} else removeMedia(name);
	saveDish(userId, id, { ...dish, takes: dish.takes.filter((take) => take !== name) });
	return true;
}

/** Claude's part of your posts: the script and caption, where and how to film it, what a recording says, and the edited video. Returns the ones where something did not land, because you changed the words or picked the video yourself, or it is on its way out. */
export function cookDishes(userId: string, items: IngestPayload['cook'] = []): string[] {
	const out = db().prepare(`SELECT 1 FROM publish WHERE user_id = ? AND piece_id = ? AND ${HALF_OUT}`);
	return items.filter((item) => {
		const piece = getPiece(userId, item.id);
		if (!piece || !isDish(item.id) || piece.posted_day || out.get(userId, item.id)) return true;
		const dish = dishOf(userId, item.id);
		const labels = item.posts?.some((p) => p.label);
		const fits = item.posts && (ownTarget(piece.channel) === 'x' ? !labels : labels && hasCaption(item.posts.map((p) => ({ ...p, media: [] }))));
		const words = fits && (!piece.edited || item.replace_edit) ? item.posts! : null;
		let posts: PiecePost[] = piece.posts;
		if (words) {
			posts = words.map((post) => ({ ...post, media: [] }));
			posts[mediaIndex(posts)].media = piece.posts.flatMap((p) => p.media);
		}
		const files = posts.flatMap((p) => p.media);
		// Without the takes it came from, footage that arrived meanwhile would count as cut.
		const video = item.video && (item.from || !dish.takes.length) && mediaFile(item.video) && files.every((name) => name.startsWith('cut-')) ? item.video : null;
		if (video) posts = posts.map((post, i) => ({ ...post, media: i === mediaIndex(posts) ? [video] : [] }));
		db().prepare('UPDATE piece SET title = ?, posts_json = ?, hyperframes = COALESCE(?, hyperframes), edited_epoch = CASE WHEN ? THEN NULL ELSE edited_epoch END, updated_at = ? WHERE user_id = ? AND id = ?').run((words && item.title) || piece.title, JSON.stringify(posts), item.hyperframes ?? null, words ? 1 : 0, nowIso(), userId, item.id);
		saveDish(userId, item.id, { ...dish, done: video ? [...new Set([...dish.done, ...(item.from ?? [])])] : dish.done, film: item.film ?? dish.film, cooked: dish.cooked || words !== null, heard: item.heard ?? dish.heard });
		if (video) for (const name of files) if (name !== video) dropFile(userId, name);
		return Boolean((item.posts && !words) || (item.video && !video));
	}).map((item) => item.id);
}

/** The first day from today that has no post yet. */
export function freeDay(userId: string): string {
	const today = isoDateInZone(nowMs(), timeZone());
	const pieces = listPieces(userId);
	const taken = new Set(pieces.flatMap((p) => [p.posted_day ?? p.post_on, p.goes_at?.slice(0, 10)]));
	// A late post is the one to send today.
	if (duePiece(userId)) taken.add(today);
	let day = today;
	while (taken.has(day)) day = addDays(day, 1);
	return day;
}

/** Puts one of yours on the Roadmap, moves it, or takes it back to the Bank (no day), where Claude then leaves it. Only the day changes. */
export function serveDish(userId: string, id: string, day: string | null): boolean {
	if (!isDish(id) || (day !== null && (!isIsoDate(day) || day < isoDateInZone(nowMs(), timeZone())))) return false;
	return db().prepare('UPDATE piece SET post_on = ?, kept_back = ?, updated_at = ? WHERE user_id = ? AND id = ? AND archived = 0 AND posted_day IS NULL').run(day, day ? 0 : 1, nowIso(), userId, id).changes > 0;
}

/** Throws one of yours away, with its files. */
export function dropDish(userId: string, id: string): boolean {
	const piece = getPiece(userId, id);
	if (!piece || !isDish(id) || piece.posted_day) return false;
	const { takes, idea } = dishOf(userId, id);
	db().prepare('DELETE FROM piece WHERE user_id = ? AND id = ?').run(userId, id);
	db().prepare('DELETE FROM publish WHERE user_id = ? AND piece_id = ?').run(userId, id);
	// What you two said stays, without a link to a page that is gone.
	db().prepare("UPDATE note SET about_kind = NULL, about_id = NULL WHERE user_id = ? AND about_kind = 'piece' AND about_id = ?").run(userId, id);
	for (const name of piece.posts.flatMap((p) => p.media)) dropFile(userId, name);
	for (const name of [...takes, ...(idea?.audio ?? [])]) removeMedia(name);
	return true;
}

/** The day a piece shows under in the week: when it went out, today if it is the one to post, else its planned day. */
export function pieceDay(piece: PieceView, due: string | undefined, today: string): string | null {
	return piece.posted_day ?? (piece.id === due ? today : piece.post_on);
}

/** The one piece to post now: the oldest whose day has come, and nothing more on a day that already has one, posted or with a time. */
export function duePiece(userId: string): PieceView | null {
	const today = isoDateInZone(nowMs(), timeZone());
	const pieces = listPieces(userId);
	if (pieces.some((p) => p.posted_day === today || (!p.posted_day && p.goes_at?.startsWith(today)))) return null;
	return pieces.find((p) => !p.posted_day && !p.goes_at && p.post_on !== null && p.post_on <= today) ?? null;
}

/** Your words win: a later brief leaves an edited piece alone. */
export function editPiece(userId: string, id: string, texts: string[]): PieceView | null {
	const piece = getPiece(userId, id);
	if (!piece || piece.posted_day || texts.length !== piece.posts.length || texts.some((t) => !t.trim())) return null;
	const posts = piece.posts.map((post, i) => ({ ...post, text: texts[i].trim() }));
	// Still a raw idea: Claude writes it from your corrected words.
	const dish = dishOf(userId, id);
	const raw = dish.idea !== null && !isWritten(piece, dish);
	if (raw) saveDish(userId, id, { ...dish, idea: { ...dish.idea!, text: posts[0].text } });
	db()
		.prepare('UPDATE piece SET posts_json = ?, edited_epoch = ?, updated_at = ? WHERE user_id = ? AND id = ?')
		.run(JSON.stringify(posts), raw ? null : nowMs(), nowIso(), userId, id);
	return getPiece(userId, id);
}

const OWN_FILE = /^(own|fig|cut)-[\w-]+\.\w+$/;

/** Deletes a file you took off, unless another piece or a post that is going out still has it. */
function dropFile(userId: string, name: string): void {
	const used = db().prepare('SELECT 1 FROM piece WHERE user_id = ? AND instr(posts_json, ?) > 0').get(userId, name) || mediaLocked(name);
	if (OWN_FILE.test(name) && !used) for (const file of [name, stillName(name, 'thumb'), stillName(name, 'cover')]) removeMedia(file);
}

/** Adds or takes away a finished video or picture. Counts as your edit, so a later brief leaves the piece alone; on one of your own the words stay open for Claude. */
export function changeMedia(userId: string, id: string, name: string, add: boolean): boolean {
	const piece = getPiece(userId, id);
	if (!piece || piece.posted_day || !OWN_FILE.test(name)) return false;
	const target = mediaIndex(piece.posts);
	if (add ? piece.posts.flatMap((p) => p.media).length >= 10 : !piece.posts.some((p) => p.media.includes(name))) return false;
	const posts = piece.posts.map((post, i) => ({ ...post, media: add ? (i === target ? [...post.media, name] : post.media) : post.media.filter((m) => m !== name) }));
	db().prepare('UPDATE piece SET posts_json = ?, edited_epoch = ?, updated_at = ? WHERE user_id = ? AND id = ?').run(JSON.stringify(posts), isDish(id) && !piece.edited ? null : nowMs(), nowIso(), userId, id);
	if (add) return true;
	// A video you filmed goes back to your footage: it may be the only copy.
	const footage = isDish(id) && ownTarget(piece.channel) !== 'x' && !mediaLocked(name) ? ownToRaw(name) : null;
	if (footage) {
		const dish = dishOf(userId, id);
		saveDish(userId, id, { ...dish, takes: [...dish.takes, footage] });
	} else dropFile(userId, name);
	return true;
}

/** The video from HyperFrames takes the slot of the last one it sent, else of your own, else of the brief's. Counts as your edit, and your footage counts as cut. */
export function setVideo(userId: string, id: string, name: string): boolean {
	const piece = getPiece(userId, id);
	if (!piece || piece.posted_day || !OWN_FILE.test(name)) return false;
	const target = mediaIndex(piece.posts);
	const videos = piece.posts[target].media.filter(isVideo);
	const old = videos.find((file) => file.startsWith('cut-')) ?? videos.find(isYours) ?? videos[0];
	if (!old && piece.posts.flatMap((p) => p.media).length >= 10) return false;
	const posts = piece.posts.map((post, i) => (i !== target ? post : { ...post, media: old ? post.media.map((file) => (file === old ? name : file)) : [...post.media, name] }));
	db().prepare('UPDATE piece SET posts_json = ?, edited_epoch = ?, updated_at = ? WHERE user_id = ? AND id = ?').run(JSON.stringify(posts), isDish(id) && !piece.edited ? null : nowMs(), nowIso(), userId, id);
	if (isDish(id)) {
		const dish = dishOf(userId, id);
		const footage = old?.startsWith('own-') && ownTarget(piece.channel) !== 'x' && !mediaLocked(old) ? ownToRaw(old) : null;
		const takes = footage ? [...dish.takes, footage] : dish.takes;
		saveDish(userId, id, { ...dish, takes, done: [...new Set([...dish.done, ...takes])] });
	}
	// shortcut: a video you added yourself stays on the disk, it may be the only copy; clean those up if the disk fills.
	if (old?.startsWith('cut-')) dropFile(userId, old);
	return true;
}

/** New slides from Figma take the place of the finished pictures. Pictures on a script or shot list, and videos, stay. Counts as your edit. Returns what stopped it, or null. */
export function setSlides(userId: string, id: string, names: string[], spot: FigmaSpot): string | null {
	const piece = getPiece(userId, id);
	if (!piece || piece.posted_day) return 'It is posted, so its pictures stay.';
	const target = mediaIndex(piece.posts);
	const thread = ownTarget(piece.channel) === 'x';
	const most = thread ? 4 : 10;
	const old: string[] = [];
	const left = [...names];
	const posts = piece.posts.map((post, i) => {
		// The other posts of a thread have their own pictures.
		const helps = i !== target && (thread || /^(script|what to)/i.test(post.label ?? ''));
		const stays = (name: string) => helps || isVideo(name);
		old.push(...post.media.filter((name) => !stays(name)));
		if (i !== target) return { ...post, media: post.media.filter(stays) };
		// A video keeps its place between the slides.
		const media = post.media.flatMap((name) => (stays(name) ? [name] : left.splice(0, 1)));
		return { ...post, media: [...media, ...left] };
	});
	const total = posts[target].media.length;
	if (total > most) return `That makes ${total} on this post. ${thread ? 'X' : 'Instagram'} takes ${most}.`;
	db().prepare('UPDATE piece SET posts_json = ?, figma = ?, edited_epoch = ?, updated_at = ? WHERE user_id = ? AND id = ?').run(JSON.stringify(posts), figmaUrl(spot), nowMs(), nowIso(), userId, id);
	for (const name of old) dropFile(userId, name);
	return null;
}

/** You published it. Pays once, and lands in the same log as every other post. `sent` is what really went out, when the app sent it. */
export function postPiece(userId: string, id: string, sent?: string): boolean {
	const piece = getPiece(userId, id);
	if (!piece || piece.posted_day) return false;
	const day = isoDateInZone(nowMs(), timeZone());
	db().transaction(() => {
		db().prepare('UPDATE piece SET posted_day = ?, updated_at = ? WHERE user_id = ? AND id = ?').run(day, nowIso(), userId, id);
		db()
			.prepare('INSERT INTO post_log (user_id, lesson_id, text, xp, day, posted_at) VALUES (?, ?, ?, ?, ?, ?)')
			.run(userId, `piece:${id}`, sent ?? piece.posts.map((p) => p.text).join('\n\n'), POST_XP, day, nowIso());
	})();
	return true;
}

/** On several platforms, and the app put it on one of them: taking all of it back would let it go out there twice. */
export const keepsPosted = (userId: string, id: string): boolean => {
	const rows = db().prepare("SELECT account_id, status, out FROM publish WHERE user_id = ? AND piece_id = ? AND status != 'scheduled'").all(userId, id) as { account_id: string; status: string; out: number }[];
	return rows.some((r) => r.status === 'sending' || (rows.length > 1 && r.account_id && (r.out > 0 || r.status === 'sent' || r.status === 'unsure')));
};

/** A mistaken tap: takes the post and its XP back. */
export function unpostPiece(userId: string, id: string): boolean {
	return db().transaction(() => {
		const changed = db().prepare('UPDATE piece SET posted_day = NULL, updated_at = ? WHERE user_id = ? AND id = ? AND posted_day IS NOT NULL').run(nowIso(), userId, id).changes > 0;
		if (changed) {
			db().prepare('DELETE FROM post_link WHERE user_id = ? AND post_id IN (SELECT id FROM post_log WHERE user_id = ? AND lesson_id = ?)').run(userId, userId, `piece:${id}`);
			db().prepare('DELETE FROM post_log WHERE user_id = ? AND lesson_id = ?').run(userId, `piece:${id}`);
			db().prepare("DELETE FROM publish WHERE user_id = ? AND piece_id = ? AND status != 'scheduled'").run(userId, id);
		}
		return changed;
	})();
}
