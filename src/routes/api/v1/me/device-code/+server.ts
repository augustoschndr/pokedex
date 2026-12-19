import { allow, issueDeviceCode } from '$lib/server/db';
import { json } from '$lib/server/http';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ locals, request, url }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	// The session cookie also rides along from sibling subdomains, so only this page may call.
	if (request.headers.get('origin') !== url.origin) return json({ ok: false, error: 'forbidden' }, 403);
	if (!allow(`device-code:${locals.user.id}`)) return json({ ok: false, error: 'rate_limited' }, 429);
	return json({ ok: true, code: issueDeviceCode(locals.user.id) });
};
