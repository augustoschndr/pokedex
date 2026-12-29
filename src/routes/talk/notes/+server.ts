import { json } from '$lib/server/http';
import { listNotes, type NoteAbout } from '$lib/server/notes';
import type { RequestHandler } from './$types';

const KINDS: string[] = ['todo', 'week', 'piece'];

/** Your side of the conversation, so an open page can show a new answer. It marks nothing as read. */
export const GET: RequestHandler = ({ locals, url }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const kind = url.searchParams.get('kind');
	const id = url.searchParams.get('id');
	if (!kind && !id) return json({ notes: listNotes(locals.user.id) });
	if (!kind || !id || !KINDS.includes(kind)) return json({ ok: false, error: 'invalid_query' }, 400);
	return json({ notes: listNotes(locals.user.id, { kind, id } as NoteAbout) });
};
