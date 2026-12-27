import fs from 'node:fs';
import path from 'node:path';
import { databasePath } from './env';
import { randomId } from './crypto';
import { MEDIA_NAME } from './schema';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4' };

/** Beside the database, so it lives on the same persistent volume. */
function mediaDir(): string {
	return path.join(path.dirname(path.resolve(databasePath())), 'media');
}

export function mediaType(name: string): string | null {
	return MEDIA_NAME.test(name) ? (TYPES[name.slice(name.lastIndexOf('.') + 1)] ?? null) : null;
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
