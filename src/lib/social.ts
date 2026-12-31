/** What the app knows about X, Instagram, YouTube and TikTok without asking them. Pure, so the screen and the server agree. */
export type Platform = 'x' | 'instagram' | 'youtube' | 'tiktok';
export const PLATFORM_NAME: Record<Platform, string> = { x: 'X', instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok' };

/** Where a post can go. YouTube and TikTok hide what an unaudited app uploads, so there Pokedex reminds you and you post it. */
export type Target = Platform;
export const TARGETS = ['instagram', 'x', 'youtube', 'tiktok'] as const satisfies Target[];
export const TARGET_NAME: Record<Target, string> = PLATFORM_NAME;
export const byHand = (target: Target): target is 'youtube' | 'tiktok' => target === 'youtube' || target === 'tiktok';

/** What a published post shows first. */
export type PostKind = 'text' | 'picture' | 'video' | 'carousel';

type Part = { label?: string; text: string; media: string[] };

/** X links a bare domain too, so `untitledfolderr.co` counts, and costs, as a link. */
const LINK = /https?:\/\/\S+|(?<![\p{L}\p{N}@._-])(?:[a-z0-9-]+\.)+(?:com|co|app|net|org|io|dev|me|ai|br|tv|xyz|be|ly|so|sh|design|studio|online|site|store|shop)(?![\p{L}\p{N}])(?:\/\S*)?/giu;
export const hasLink = (text: string) => text.search(LINK) !== -1;

export const X_LIMIT = 280;
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const light = (code: number) => code <= 4351 || (code >= 8192 && code <= 8205) || (code >= 8208 && code <= 8223) || (code >= 8242 && code <= 8247);

/** X's own count: a link is 23, an emoji 2, most letters 1. */
export function xLength(text: string): number {
	let links = 0;
	const rest = text.normalize('NFC').replace(LINK, () => (links++, ''));
	let size = links * 23;
	for (const { segment } of graphemes.segment(rest)) {
		size += /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(segment) && !/^[\d#*©®™]$/u.test(segment) ? 2 : [...segment].reduce((n, c) => n + (light(c.codePointAt(0)!) ? 1 : 2), 0);
	}
	return size;
}

/** US dollars, from docs.x.com/x-api/getting-started/pricing (December 2026): 0.015 a post, 0.20 with a link in it. */
export const xCost = (texts: string[]) => texts.reduce((sum, text) => sum + (hasLink(text) ? 0.2 : 0.015), 0);

export const isVideo = (name: string) => /\.(mp4|mov)$/i.test(name);

const captionIndex = (posts: Part[]) => (posts.length === 1 ? 0 : posts.findIndex((p) => /^caption/i.test(p.label ?? '')));

export const hasCaption = (posts: Part[]) => captionIndex(posts) >= 0;

/** Where a finished video or picture goes when you add one to a piece. */
export const mediaIndex = (posts: Part[]) => Math.max(0, captionIndex(posts));

/** A song Instagram plays under a Reel, and how loud it and the video's own sound are, 1 to 100. */
export type Song = { id: string; title: string; artist: string; volume: number; voice: number };

export type PostPlan = { platform: 'x' | 'instagram'; parts: { text: string; media: string[]; song?: Song }[]; problems: string[]; needsMedia: boolean };

/** What would go out for a piece, and what still stands in the way. Null when the app can't post it: YouTube, a Letter, a script. */
export function planPost(channel: string | null, posts: Part[], longPosts = false): PostPlan | null {
	const problems: string[] = [];
	const name = channel?.trim().toLowerCase();
	if (name === 'x') {
		if (posts.some((p) => p.label)) return null;
		posts.forEach((post, i) => {
			const where = posts.length > 1 ? `Post ${i + 1}` : 'The post';
			if (!post.text.trim() && !post.media.length) problems.push(`${where} has no words yet.`);
			const size = xLength(post.text);
			if (size > X_LIMIT && !longPosts) problems.push(`${where} is ${size - X_LIMIT} over X's ${X_LIMIT}. Shorten it first.`);
			const videos = post.media.filter(isVideo).length;
			if (post.media.length > 4 || (videos && post.media.length > 1)) problems.push(`${where} can hold 4 pictures or 1 video.`);
		});
		return { platform: 'x', parts: posts.map(({ text, media }) => ({ text, media })), problems, needsMedia: false };
	}
	if (name === 'instagram') {
		const index = captionIndex(posts);
		if (index < 0) return null;
		const text = posts[index].text;
		const all = posts.flatMap((p) => p.media);
		// What you added yourself is the finished work. Pictures on a script or a shot list are only there to help you film.
		const own = all.filter((name) => name.startsWith('own-'));
		// Slides from Figma took the place of the drafts, so all that is left beside them goes along.
		const media = own.length && !all.some((name) => name.startsWith('fig-')) ? own : posts.filter((p) => !/^(script|what to)/i.test(p.label ?? '')).flatMap((p) => p.media);
		if (text.length > 2200) problems.push(`The caption is ${text.length - 2200} over Instagram's 2,200.`);
		if ((text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30) problems.push('Instagram takes 30 hashtags at most.');
		if (media.length > 10) problems.push('Instagram takes 10 pictures or videos at most.');
		return { platform: 'instagram', parts: [{ text, media }], problems, needsMedia: media.length === 0 };
	}
	return null;
}

/** You added it, it came from Figma, or it is Claude's cut of your footage: not a draft from a brief. */
export const isYours = (name: string) => /^(own|fig|cut)-/.test(name);

/** The platform a piece was written for. */
export const ownTarget = (channel: string | null): Target | null => TARGETS.find((t) => TARGET_NAME[t].toLowerCase() === channel?.trim().toLowerCase()) ?? null;

export type TargetPlan = Omit<PostPlan, 'platform'> & { platform: Target; note?: string };

/** The same piece on any platform: its own as written, the others from its caption and files. `text` is your version for this one. Null when it can't go there. */
export function planFor(target: Target, channel: string | null, posts: Part[], { song, ...options }: { longPosts?: boolean; text?: string; song?: Song } = {}): TargetPlan | null {
	const plan = planWords(target, channel, posts, options);
	return song && plan && takesSong(plan) ? { ...plan, parts: [{ ...plan.parts[0], song: { id: song.id, title: song.title, artist: song.artist, volume: song.volume, voice: song.voice } }] } : plan;
}

/** Instagram plays a song only under a Reel: one video. */
export const takesSong = (plan: TargetPlan) => plan.platform === 'instagram' && plan.parts[0].media.length === 1 && isVideo(plan.parts[0].media[0]);

function planWords(target: Target, channel: string | null, posts: Part[], { longPosts = false, text }: { longPosts?: boolean; text?: string }): TargetPlan | null {
	const own = ownTarget(channel);
	const written = planPost(own === 'x' ? 'x' : 'instagram', posts, longPosts);
	const words = text ?? written?.parts.map((p) => p.text).join('\n\n') ?? '';
	// Without a caption you write one here, and the files you added yourself still go along.
	const files = written ? written.parts.flatMap((p) => p.media) : posts.flatMap((p) => p.media).filter(isYours);
	if (byHand(target)) {
		const media = files.filter(isVideo);
		return target === own || media.length ? { platform: target, parts: [{ text: words, media }], problems: [], needsMedia: false } : null;
	}
	if (!written && !files.length) return null;
	if (written && target === own && (text === undefined || written.parts.length > 1)) return written;
	const media = target === 'x' && target !== own ? (files[0] && isVideo(files[0]) ? files.slice(0, 1) : files.filter((f) => !isVideo(f)).slice(0, 4)) : files;
	const plan = planPost(target, [{ text: words, media }], longPosts)!;
	if (!words.trim()) plan.problems.push('Write the text first.');
	return { ...plan, note: media.length < files.length ? `X takes 4 pictures or 1 video, so the first ${media.length === 1 ? 'one goes' : `${media.length} go`} out.` : undefined };
}

const bare = (text: string) =>
	text.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replace(LINK, ' ').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Is this published text the start of that logged one? Links and marks are ignored: X rewrites links, and you may have fixed a comma. */
export function sameText(logged: string, published: string): boolean {
	const start = bare(published).slice(0, 40);
	return start.length >= 12 && bare(logged).includes(start);
}

/** The post a pasted link points at, or null. */
export function readPostLink(link: string): { platform: Platform; key: string } | null {
	let url: URL;
	try {
		url = new URL(link.trim());
	} catch {
		return null;
	}
	const host = url.hostname.replace(/^(www|m|mobile)\./, '');
	const find = (platform: Platform, key: string | null | undefined) => (key ? { platform, key } : null);
	if (host === 'x.com' || host === 'twitter.com') return find('x', /\/status\/(\d+)/.exec(url.pathname)?.[1]);
	if (host === 'instagram.com') return find('instagram', /\/(?:p|reels?)\/([\w-]+)/.exec(url.pathname)?.[1]);
	if (host === 'tiktok.com') return find('tiktok', /\/(?:video|photo)\/(\d+)/.exec(url.pathname)?.[1]);
	if (host === 'youtu.be') return find('youtube', /^\/([\w-]{6,})/.exec(url.pathname)?.[1]);
	if (host === 'youtube.com') return find('youtube', url.searchParams.get('v') ?? /^\/(?:shorts|live)\/([\w-]{6,})/.exec(url.pathname)?.[1]);
	return null;
}

/** The whole text, compared strictly: is this public post the one that was being sent? X escapes &, rewrites links and adds one for a picture. */
export function samePost(sent: string, published: string): boolean {
	const whole = (text: string) => text.normalize('NFC').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replace(LINK, ' § ').replace(/\s+/g, ' ').trim().replace(/( ?§)+$/, '');
	return whole(sent) === whole(published);
}

export type OwnPost = { id: string; text: string; metrics: number; conversation: string; replyToMe: boolean; isReply: boolean };

/** Replies from other people on a post and its thread: every count X gives, less the posts you hung under it yourself. */
export function threadReplies(rootId: string, posts: OwnPost[]): number {
	const mine = posts.filter((p) => p.conversation === rootId);
	return Math.max(0, mine.reduce((sum, p) => sum + p.metrics, 0) - mine.filter((p) => p.id !== rootId && p.replyToMe).length);
}

export const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact' }).format(n);

type Measured = { platform: Platform; account: string; kind: PostKind; text: string; at: number; views: number | null };

export const median = (list: number[]) => {
	const sorted = [...list].sort((a, b) => a - b);
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** A post is still collecting views for its first two days, so it is not compared yet. */
export const settledBy = (now: number) => now - 2 * 86_400_000;

/** Below this there is no "usual" to compare with. */
const ENOUGH = 4;

/** Each post against the middle one of its own account, so a small profile is not measured against a big one. Null when too few have views. */
export function timesUsual<T extends Measured>(posts: T[], now: number): (T & { times: number | null })[] {
	const usual = new Map<string, number>();
	for (const [key, list] of Map.groupBy(posts.filter((p) => p.views !== null && p.at <= settledBy(now)), (p) => `${p.platform}:${p.account}`)) if (list.length >= ENOUGH) usual.set(key, median(list.map((p) => p.views!)));
	return posts.map((p) => {
		const base = usual.get(`${p.platform}:${p.account}`);
		return { ...p, times: base && p.views !== null && p.at <= settledBy(now) ? p.views / base : null };
	});
}

export const WORDS: Record<PostKind, string> = { text: 'plain texts', picture: 'pictures', video: 'videos', carousel: 'carousels' };

/** The plain facts across all posts, each a full sentence. Says nothing it has too few posts to say. `stale` accounts could not be read lately, so their silence means nothing. */
export function reading(posts: (Measured & { times: number | null })[], now: number, stale: string[] = []): string[] {
	const lines: string[] = [];
	const month = posts.filter((p) => p.at > now - 30 * 86_400_000);
	const best = month.filter((p) => p.times !== null).sort((a, b) => b.times! - a.times!)[0];
	if (best && best.times! >= 1.5) {
		const first = best.text.split('\n')[0];
		const title = first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
		lines.push(`${title ? `“${title}”` : 'One post'} reached ${best.times!.toFixed(1)} times your usual on ${PLATFORM_NAME[best.platform]}.`);
	}
	for (const [, list] of Map.groupBy(posts.filter((p) => p.views !== null && p.at <= settledBy(now)), (p) => `${p.platform}:${p.account}`)) {
		const kinds = [...Map.groupBy(list, (p) => p.kind)].filter(([, l]) => l.length >= 3).map(([kind, l]) => ({ kind, views: median(l.map((p) => p.views!)) })).sort((a, b) => b.views - a.views);
		const [top, low] = [kinds[0], kinds.at(-1)];
		if (kinds.length > 1 && low && low.views > 0 && top.views / low.views >= 1.3) lines.push(`On ${list[0].account} (${PLATFORM_NAME[list[0].platform]}), ${WORDS[top.kind]} reach ${(top.views / low.views).toFixed(1)} times what ${WORDS[low.kind]} do.`);
	}
	for (const [key, list] of Map.groupBy(posts, (p) => `${p.platform}:${p.account}`)) {
		const days = Math.floor((now - Math.max(...list.map((p) => p.at))) / 86_400_000);
		if (days >= 7 && !stale.includes(key)) lines.push(`Nothing new on ${list[0].account} (${PLATFORM_NAME[list[0].platform]}) for ${days} days.`);
	}
	return lines;
}
