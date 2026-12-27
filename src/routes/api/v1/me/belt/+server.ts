import { setMeta } from '$lib/server/db';
import { json } from '$lib/server/http';
import { learnProgress } from '$lib/server/learn';
import type { RequestHandler } from './$types';

/** The belt ceremony was seen, so it plays once per belt and not once per device. */
export const POST: RequestHandler = ({ locals }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	setMeta(locals.user.id, 'belt_seen', String(learnProgress(locals.user.id).belt.now.rank), '');
	return json({ ok: true });
};
