import { json } from '$lib/server/http';
import { download, getAccount, Refused, songs } from '$lib/server/social';
import type { RequestHandler } from './$types';

/** Songs Instagram lets an app put on a Reel. Without words to look for: what is popular now. */
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	// The sound itself, through here: a page may only change how loud a sound is when it comes from its own address.
	const file = url.searchParams.get('file');
	if (file) {
		if (!/^https:\/\/[\w.-]+\.(fbcdn\.net|cdninstagram\.com)\//.test(file)) return json({ ok: false, error: 'not a song' }, 400);
		const sound = await download(file, 'error').catch(() => null);
		return sound ? new Response(new Uint8Array(sound), { headers: { 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=3600' } }) : json({ ok: false, error: 'It did not load.' }, 502);
	}
	const account = getAccount(locals.user.id, 'instagram', url.searchParams.get('account') ?? '');
	if (!account) return json({ ok: false, error: 'Pick an account first.' }, 404);
	try {
		return json({ ok: true, songs: await songs(account, (url.searchParams.get('q') ?? '').trim().slice(0, 100)) });
	} catch (error) {
		console.error('songs', error instanceof Error ? error.message : 'failed');
		return json({ ok: false, error: error instanceof Refused ? `Instagram said: ${error.message}` : 'Instagram did not answer. Try again.' }, 502);
	}
};
