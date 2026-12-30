import { z } from 'zod';
import { getMeta, setMeta } from '$lib/server/db';
import { json } from '$lib/server/http';
import { learnProgress } from '$lib/server/learn';
import { wakeClaude } from '$lib/server/wake';
import type { RequestHandler } from './$types';

/** The belt ceremony was seen, so it plays once per belt and not once per device. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const parsed = z.object({ rank: z.number().int().min(1) }).safeParse(await request.json().catch(() => null));
	if (!parsed.success) return json({ ok: false, error: 'invalid_payload' }, 400);
	// Never past what was won, and never back: the highest one shown is a floor.
	const shown = Number(getMeta(locals.user.id, 'belt_seen') || 0);
	setMeta(locals.user.id, 'belt_seen', String(Math.max(shown, Math.min(parsed.data.rank, learnProgress(locals.user.id).belt.now.rank))), '');
	wakeClaude(); // the next Avatar is Claude's work
	return json({ ok: true });
};
