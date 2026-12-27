import { z } from 'zod';
import { getTask } from '$lib/server/content';
import { allow, principalForToken } from '$lib/server/db';
import { clientKey, json, readBearer } from '$lib/server/http';
import { addNote, listNotes, markRead, removeNote } from '$lib/server/notes';
import { getPiece } from '$lib/server/pieces';
import type { RequestHandler } from './$types';

/** Claude's side: the whole conversation. Fetching it marks your notes as read. */
export const GET: RequestHandler = ({ request, getClientAddress }) => {
	let address = 'unknown';
	try {
		address = getClientAddress();
	} catch {
		address = 'unknown';
	}
	if (!allow(clientKey(address, 'notes-read'))) return json({ ok: false, error: 'rate_limited' }, 429);
	const token = readBearer(request);
	const principal = token ? principalForToken(token) : null;
	if (!principal?.scopes.includes('todos:read')) return json({ ok: false, error: 'unauthorized' }, 401);
	const notes = listNotes(principal.id);
	markRead(principal.id, 'you', notes.at(-1)?.id ?? 0);
	// `read` is what it was before this call, so a new note still stands out.
	return json({ notes });
};

const aboutSchema = z.object({ kind: z.enum(['todo', 'week', 'piece']), id: z.string().min(1).max(200) }).nullable().default(null);
const bodySchema = z.object({ text: z.string().trim().min(1).max(4000), about: aboutSchema });

async function readBody(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch {
		return null;
	}
}

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const parsed = bodySchema.safeParse(await readBody(request));
	if (!parsed.success) return json({ ok: false, error: 'invalid_payload' }, 400);
	const { text, about } = parsed.data;
	const known = !about || (about.kind === 'piece' ? getPiece(locals.user.id, about.id) : getTask(locals.user.id, about.kind, about.id));
	if (!known) return json({ ok: false, error: 'not_found' }, 404);
	addNote(locals.user.id, 'you', text, about);
	return json({ ok: true });
};

/** You opened Claude's notes, up to the newest one on screen. */
export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const parsed = z.object({ up_to: z.number().int(), about: aboutSchema }).safeParse(await readBody(request));
	if (!parsed.success) return json({ ok: false, error: 'invalid_payload' }, 400);
	markRead(locals.user.id, 'claude', parsed.data.up_to, parsed.data.about ?? undefined);
	return json({ ok: true });
};

export const DELETE: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const parsed = z.object({ id: z.number().int() }).safeParse(await readBody(request));
	if (!parsed.success) return json({ ok: false, error: 'invalid_payload' }, 400);
	if (!removeNote(locals.user.id, parsed.data.id)) return json({ ok: false, error: 'already_read' }, 409);
	return json({ ok: true });
};
