import { allow, issueDeviceCode } from '$lib/server/db';
import { json } from '$lib/server/http';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ locals }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	if (!allow(`device-code:${locals.user.id}`)) return json({ ok: false, error: 'rate_limited' }, 429);
	return json({ ok: true, code: issueDeviceCode(locals.user.id) });
};
