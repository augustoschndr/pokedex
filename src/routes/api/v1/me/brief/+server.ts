import { applyIngest } from '$lib/server/db';
import { json } from '$lib/server/http';
import { shiftSchedule } from '$lib/server/schedule';
import { ingestSchema } from '$lib/server/schema';
import type { RequestHandler } from './$types';

/** The signed-in way to load a brief: the same payload as /api/v1/ingest, or a list of them applied in order. No push goes out. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ ok: false, error: 'invalid_json' }, 400);
	}
	const list = Array.isArray(body) ? body : [body];
	if (list.length === 0 || list.length > 10) return json({ ok: false, error: 'send 1 to 10 briefs' }, 400);
	// Check every brief before the first one is applied, so a bad file changes nothing.
	const parsed = list.map((item) => ingestSchema.safeParse(item));
	const bad = parsed.findIndex((result) => !result.success);
	if (bad !== -1) {
		const issues = parsed[bad].error!.issues.map((issue) => ({ path: `${bad}.${issue.path.join('.')}`, message: issue.message }));
		return json({ ok: false, error: 'invalid_payload', issues }, 400);
	}
	const ids = parsed.map((result) => applyIngest(locals.user!.id, result.data!));
	shiftSchedule(locals.user.id, Date.now(), { force: true });
	return json({ ok: true, brief_ids: ids });
};
