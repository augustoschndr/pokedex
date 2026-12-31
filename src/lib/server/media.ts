import fs from 'node:fs';
import path from 'node:path';
import { databasePath, origin, sessionSecret } from './env';
import { randomId, safeEqual, signBody } from './crypto';
import { nowMs } from './time';
import { MEDIA_NAME } from './schema';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm' };
/** A spoken idea. It never goes on a post, so it is not one of the MEDIA_NAMEs. */
const VOICE_NAME = /^voice-[\w-]+\.(m4a|mp3|wav|aac|ogg|opus|webm)$/;

/** Beside the database, so it lives on the same persistent volume. */
function mediaDir(): string {
	return path.join(path.dirname(path.resolve(databasePath())), 'media');
}

export function mediaType(name: string): string | null {
	return MEDIA_NAME.test(name) || VOICE_NAME.test(name) ? (TYPES[name.slice(name.lastIndexOf('.') + 1)] ?? null) : null;
}

export function mediaFile(name: string): { file: string; size: number; type: string; version: string } | null {
	const type = mediaType(name);
	if (!type) return null;
	const file = path.join(mediaDir(), name);
	const stat = fs.statSync(file, { throwIfNoEntry: false });
	return stat?.isFile() ? { file, size: stat.size, type, version: `${stat.size}-${stat.mtimeMs}` } : null;
}

/** Written aside and renamed, so a dropped upload never leaves half a picture. */
export function saveMedia(name: string, bytes: Buffer): void {
	fs.mkdirSync(mediaDir(), { recursive: true });
	const temp = path.join(mediaDir(), `.${randomId()}`);
	fs.writeFileSync(temp, bytes);
	fs.renameSync(temp, path.join(mediaDir(), name));
}

export function deleteMedia(): void {
	fs.rmSync(mediaDir(), { recursive: true, force: true });
}

export function removeMedia(name: string): void {
	if (mediaType(name)) fs.rmSync(path.join(mediaDir(), name), { force: true });
}

const signature = (name: string, until: number) => signBody(`media:${name}:${until}`, sessionSecret());

/** A link to one file that works without a sign-in for an hour. Instagram fetches what it posts by itself, and takes only JPEG pictures. */
export function publicMediaUrl(name: string): string {
	const until = nowMs() + 3_600_000;
	const jpeg = mediaType(name)?.startsWith('image/') ? '&as=jpg' : '';
	return `${origin()}/api/v1/media/${name}?until=${until}&sig=${signature(name, until)}${jpeg}`;
}

export function publicMediaOk(name: string, query: URLSearchParams): boolean {
	const until = Number(query.get('until'));
	return until > nowMs() && safeEqual(query.get('sig') ?? '', signature(name, until));
}

/* A phone video is bigger than one request may be, so it comes in pieces and is joined here. */

/** Raw footage: a few minutes of 4K. */
export const UPLOAD_MAX = 4 * 1024 ** 3;
/** The most Instagram takes, so the most a post's own file may be. */
export const POST_MAX = 300 * 1024 * 1024;
/** Other apps share this disk: the last tenth of it stays free. Uploads left halfway a day ago make room first. */
export function diskFull(): boolean {
	fs.mkdirSync(mediaDir(), { recursive: true });
	for (const file of fs.readdirSync(mediaDir())) {
		const old = path.join(mediaDir(), file);
		if (file.startsWith('.up-') && nowMs() - (fs.statSync(old, { throwIfNoEntry: false })?.mtimeMs ?? nowMs()) > 86_400_000) fs.rmSync(old, { force: true });
	}
	const { bavail, blocks } = fs.statfsSync(mediaDir());
	return bavail < blocks / 10;
}
export const UPLOAD_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const partial = (id: string) => path.join(mediaDir(), `.up-${id}`);

/** Adds one chunk. Returns the size so far, which is where the next chunk starts; a chunk that does not fit there changes nothing. */
export function addChunk(id: string, offset: number, bytes: Buffer): number {
	fs.mkdirSync(mediaDir(), { recursive: true });
	const size = fs.statSync(partial(id), { throwIfNoEntry: false })?.size ?? 0;
	if (offset === size && size + bytes.length <= UPLOAD_MAX) fs.appendFileSync(partial(id), bytes);
	return fs.statSync(partial(id), { throwIfNoEntry: false })?.size ?? 0;
}

/** The start of its name says what a file is: `own` goes on a post, `raw` is footage to edit, `voice` a spoken idea. */
const KINDS = { own: { is: /^(image|video)/, most: POST_MAX }, raw: { is: /^video/, most: UPLOAD_MAX }, voice: { is: /^audio/, most: POST_MAX } };

/** The whole file arrived: gives it its name. Null when some of it is missing. */
export function finishUpload(id: string, ext: string, size: number, kind: keyof typeof KINDS = 'own'): string | null {
	const name = `${kind}-${id}.${ext.toLowerCase()}`;
	if (!UPLOAD_ID.test(id) || !KINDS[kind].is.test(mediaType(name) ?? '') || !size || size > KINDS[kind].most || fs.statSync(partial(id), { throwIfNoEntry: false })?.size !== size) return null;
	fs.renameSync(partial(id), path.join(mediaDir(), name));
	return name;
}

/** Claude's edited video is over one request too: chunks under the file's own name, named when the last one is in. Returns the size so far. */
export function addNamedChunk(name: string, offset: number, size: number, bytes: Buffer): number {
	// A new render under the same name starts over instead of joining the old half.
	if (offset === 0) fs.rmSync(partial(name), { force: true });
	const have = addChunk(name, offset, bytes);
	if (have === size) fs.renameSync(partial(name), path.join(mediaDir(), name));
	return have;
}

/** Footage you decide to post as it is becomes a post's own file. */
export function rawToOwn(name: string): string | null {
	const file = mediaFile(name);
	if (!name.startsWith('raw-') || !file || file.size > POST_MAX) return null;
	const own = name.replace(/^raw-/, 'own-');
	fs.renameSync(file.file, path.join(mediaDir(), own));
	return own;
}

/** Taken off the post again, it is footage once more. */
export function ownToRaw(name: string): string | null {
	const file = mediaFile(name);
	if (!name.startsWith('own-') || !file?.type.startsWith('video/')) return null;
	const raw = name.replace(/^own-/, 'raw-');
	fs.renameSync(file.file, path.join(mediaDir(), raw));
	return raw;
}
