import crypto from 'node:crypto';
import sharp from 'sharp';
import { timesUsual, type Platform, type PostKind } from '$lib/social';
import { db } from './db';
import { timeZone } from './env';
import { mediaFile, removeMedia, saveMedia } from './media';
import type { Account, Remote } from './social';
import { formatInZone, nowMs } from './time';

type Row = { platform: Platform; remote_id: string; account: string; url: string; text: string; kind: PostKind; picture: string | null; replies: number; likes: number | null; views: number | null; at_epoch: number; epoch: number; post_id: number | null };

const pictureName = (platform: string, id: string) => `seen-${crypto.createHash('sha256').update(`${platform}:${id}`).digest('hex').slice(0, 24)}.webp`;

/** Copies the picture here: the platforms' own addresses expire in days, and the app shows nothing from other servers. */
async function copyPicture(name: string, from: string): Promise<boolean> {
	if (!from.startsWith('https://')) return false;
	try {
		const stub = process.env.SOCIAL_STUB;
		const response = await fetch(stub ? from.replace('https://', `${stub}/`) : from, { signal: AbortSignal.timeout(10_000) });
		if (!response.ok || Number(response.headers.get('content-length')) > 25_000_000) return false;
		const image = await sharp(Buffer.from(await response.arrayBuffer())).rotate().resize({ width: 720, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
		saveMedia(name, image);
		return true;
	} catch {
		// It shows without a picture, and the next read tries again.
		return false;
	}
}

/** Keeps your posts as the platform shows them now. A post you deleted there goes from here too, as far back as this read, begun at `start`, went. */
export function keepPosts(account: Account, posts: Remote[], start: number): void {
	if (!posts.length) return;
	const mine = [account.user_id, account.platform, account.account_id] as const;
	const gone = db().transaction(() => {
		// Disconnected in the meantime: keep nothing.
		if (!db().prepare('SELECT 1 FROM social_account WHERE user_id = ? AND platform = ? AND account_id = ?').get(...mine)) return [];
		const put = db().prepare(
			`INSERT INTO remote_post (user_id, platform, remote_id, account_id, url, text, kind, replies, likes, views, at_epoch, epoch) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, platform, remote_id) DO UPDATE SET url = excluded.url, text = excluded.text, kind = excluded.kind,
			   replies = excluded.replies, likes = excluded.likes, views = COALESCE(excluded.views, views), epoch = excluded.epoch`
		);
		for (const p of posts) put.run(account.user_id, account.platform, p.id, account.account_id, p.url, p.shown ?? p.text, p.kind, p.replies, p.likes, p.views, p.at, nowMs());
		// The others answer with everything up to 50; X only with its last days.
		const from = account.platform !== 'x' && posts.length < 50 ? 0 : Math.min(...posts.map((p) => p.at));
		// A row written after this read began came from a newer one, so it is not deleted, only unknown here.
		const old = db().prepare('SELECT remote_id, picture FROM remote_post WHERE user_id = ? AND platform = ? AND account_id = ? AND at_epoch >= ? AND epoch < ?').all(...mine, from, start) as { remote_id: string; picture: string | null }[];
		for (const row of old) db().prepare('DELETE FROM remote_post WHERE user_id = ? AND platform = ? AND remote_id = ?').run(account.user_id, account.platform, row.remote_id);
		return old;
	})();
	for (const { picture } of gone) if (picture) removeMedia(picture);
}

/** After the numbers are saved, as this part can be slow. Six at a time. */
export async function copyPictures(account: Account, posts: Remote[]): Promise<void> {
	const wanted = posts.filter((p) => p.picture);
	const next = async (): Promise<void> => {
		for (let post = wanted.pop(); post; post = wanted.pop()) {
			const name = pictureName(account.platform, post.id);
			if (!mediaFile(name) && !(await copyPicture(name, post.picture!))) continue;
			const { changes } = db().prepare('UPDATE remote_post SET picture = ? WHERE user_id = ? AND platform = ? AND remote_id = ?').run(name, account.user_id, account.platform, post.id);
			// Disconnected or deleted while it was on its way.
			if (!changes) removeMedia(name);
		}
	};
	await Promise.all(Array.from({ length: 6 }, next));
}

export function dropPosts(userId: string, platform: string, accountId: string): void {
	const rows = db().prepare('DELETE FROM remote_post WHERE user_id = ? AND platform = ? AND account_id = ? RETURNING picture').all(userId, platform, accountId) as { picture: string | null }[];
	for (const { picture } of rows) if (picture) removeMedia(picture);
}

/** The posts on your connected accounts, newest first, each measured against its account's usual. */
export function publishedPosts(userId: string, limit = 600) {
	const rows = db()
		.prepare(
			`SELECT r.platform, r.remote_id, a.handle AS account, r.url, r.text, r.kind, r.picture, r.replies, r.likes, r.views, r.at_epoch, r.epoch, l.post_id
			 FROM remote_post r JOIN social_account a USING (user_id, platform, account_id) LEFT JOIN post_link l USING (user_id, platform, remote_id)
			 WHERE r.user_id = ? ORDER BY r.at_epoch DESC LIMIT ?`
		)
		.all(userId, limit) as Row[];
	return timesUsual(rows.map(({ remote_id, at_epoch, epoch, post_id, ...r }) => ({ ...r, id: remote_id, at: at_epoch, day: formatInZone(at_epoch, timeZone()).slice(0, 10), read: epoch, postId: post_id })), nowMs());
}
export type PublishedPost = ReturnType<typeof publishedPosts>[number];

export type SeenLink = { platform: Platform; id: string; url: string; replies: number; text: string | null; kind: PostKind | null; picture: string | null; likes: number | null; views: number | null };

/** The published posts behind each row in Posted, with what they look like once they were read. */
export function seenLinks(userId: string) {
	return db()
		.prepare(
			`SELECT l.post_id, l.epoch, l.platform, l.remote_id AS id, l.url, l.replies, r.text, r.kind, r.picture, r.likes, r.views
			 FROM post_link l LEFT JOIN remote_post r USING (user_id, platform, remote_id) WHERE l.user_id = ? ORDER BY l.platform`
		)
		.all(userId) as (SeenLink & { post_id: number; epoch: number })[];
}

/** Claude's own words on how the posts are doing: its newest note whose id starts with `reading-`. */
export function claudeReading(userId: string): { text: string; day: string } | null {
	const row = db().prepare("SELECT text, epoch FROM note WHERE user_id = ? AND sender = 'claude' AND ext_id LIKE 'reading-%' ORDER BY id DESC LIMIT 1").get(userId) as { text: string; epoch: number } | undefined;
	return row ? { text: row.text, day: formatInZone(row.epoch, timeZone()).slice(0, 10) } : null;
}
