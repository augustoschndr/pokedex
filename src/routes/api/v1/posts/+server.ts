import { allow, principalForToken } from '$lib/server/db';
import { clientKey, json, readBearer } from '$lib/server/http';
import { postLog } from '$lib/server/learn';
import { publicMediaUrl } from '$lib/server/media';
import { freeDay, openDishes } from '$lib/server/pieces';
import { publishedPosts } from '$lib/server/published';
import type { RequestHandler } from './$types';

/** Claude's side of the Sunday review: what went out and what each post brought. */
export const GET: RequestHandler = ({ request, url, getClientAddress }) => {
	let address = 'unknown';
	try {
		address = getClientAddress();
	} catch {
		address = 'unknown';
	}
	if (!allow(clientKey(address, 'posts-read'))) return json({ ok: false, error: 'rate_limited' }, 429);
	const token = readBearer(request);
	const principal = token ? principalForToken(token) : null;
	if (!principal?.scopes.includes('todos:read')) return json({ ok: false, error: 'unauthorized' }, 401);
	const since = url.searchParams.get('since');
	if (since !== null && !/^\d{4}-\d{2}-\d{2}$/.test(since)) return json({ ok: false, error: 'invalid_since' }, 400);
	const posts = postLog(principal.id, since ?? undefined).map(({ id, lesson_id, title, text, day, brought, result_note, result_day, counted }) => ({
		id,
		source: lesson_id,
		title,
		text,
		day,
		brought,
		note: result_note,
		logged_on: result_day,
		counted: counted && { replies: counted.replies, links: counted.links.map(({ platform, id, url, replies, likes, views }) => ({ platform, id, url, replies, likes, views })) }
	}));
	const published = publishedPosts(principal.id)
		.filter((p) => !since || p.day >= since)
		.map(({ platform, id, account, url, text, kind, day, replies, likes, views, times, postId }) => ({ platform, id, account, url, text, kind, day, replies, likes, views, times_usual: times && Math.round(times * 10) / 10, post: postId }));
	// What waits for a day, and what waits for Claude: a script, or the cut of a video. The files open for an hour.
	const bank = openDishes(principal.id)
		.filter((dish) => dish.waiting || dish.stage === 'idea' || dish.stage === 'edit')
		.map(({ id, title, channel, stage, ready, kept_back, edited, post_on, idea, film, takes, posts }) => ({ id, title, channel, stage, ready, kept_back, edited, post_on, idea: idea && { ...idea, audio: idea.audio.map(publicMediaUrl) }, film, takes: takes.map((name) => ({ name, url: publicMediaUrl(name) })), posts }));
	return json({ posts, published, bank, free_day: freeDay(principal.id) });
};
