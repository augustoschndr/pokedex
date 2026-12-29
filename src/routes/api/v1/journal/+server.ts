import { z } from 'zod';
import { JOURNAL_MAX } from '$lib/learn/course';
import { allow, principalForToken } from '$lib/server/db';
import { clientKey, json, readBearer } from '$lib/server/http';
import { pagesToType, typePage } from '$lib/server/learn';
import { publicMediaUrl } from '$lib/server/media';
import type { RequestHandler } from './$types';

function caller(request: Request, address: () => string, scope: string) {
	let from = 'unknown';
	try {
		from = address();
	} catch {
		from = 'unknown';
	}
	if (!allow(clientKey(from, 'journal'), 60)) return json({ ok: false, error: 'rate_limited' }, 429);
	const token = readBearer(request);
	const principal = token ? principalForToken(token) : null;
	return principal?.scopes.includes(scope) ? principal : json({ ok: false, error: 'unauthorized' }, 401);
}

/** The handwritten pages Claude was asked to type, and only those. */
export const GET: RequestHandler = ({ request, getClientAddress }) => {
	const who = caller(request, getClientAddress, 'todos:read');
	if (who instanceof Response) return who;
	return json({ pages: pagesToType(who.id).map((page) => ({ ...page, photos: page.photos.map(publicMediaUrl) })) });
};

const bodySchema = z.object({ id: z.number().int(), text: z.string().trim().min(1).max(JOURNAL_MAX) });

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const who = caller(request, getClientAddress, 'ingest:write');
	if (who instanceof Response) return who;
	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ ok: false, error: 'invalid_payload' }, 400);
	if (!typePage(who.id, parsed.data.id, parsed.data.text)) return json({ ok: false, error: 'not_waiting' }, 409);
	return json({ ok: true });
};
