import { json } from '$lib/server/http';
import { getAccount, Refused, songs } from '$lib/server/social';
import type { RequestHandler } from './$types';

/** Songs Instagram lets an app put on a Reel. Without words to look for: what is popular now. */
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const account = getAccount(locals.user.id, 'instagram', url.searchParams.get('account') ?? '');
	if (!account) return json({ ok: false, error: 'Pick an account first.' }, 404);
	try {
		return json({ ok: true, songs: await songs(account, (url.searchParams.get('q') ?? '').trim().slice(0, 100)) });
	} catch (error) {
		console.error('songs', error instanceof Error ? error.message : 'failed');
		return json({ ok: false, error: error instanceof Refused ? `Instagram said: ${error.message}` : 'Instagram did not answer. Try again.' }, 502);
	}
};
