import { db } from './db';
import { timeZone } from './env';
import { formatInZone, nowIso, nowMs } from './time';

export type NoteView = {
	id: number;
	from: 'you' | 'claude';
	about: { kind: 'todo' | 'week' | 'piece'; id: string; title: string } | null;
	text: string;
	at: string;
	/** Your note: Claude fetched it. Claude's note: you opened it. */
	read: boolean;
};

export type NoteAbout = { kind: 'todo' | 'week' | 'piece'; id: string };

type Row = { id: number; sender: 'you' | 'claude'; about_kind: string | null; about_id: string | null; text: string; epoch: number; read_at: string | null; title: string | null };

const SELECT = `SELECT n.id, n.sender, n.about_kind, n.about_id, n.text, n.epoch, n.read_at,
	CASE n.about_kind
		WHEN 'todo' THEN (SELECT text FROM todo t WHERE t.user_id = n.user_id AND t.id = n.about_id)
		WHEN 'week' THEN (SELECT title FROM week_item w WHERE w.user_id = n.user_id AND w.ingest_id = n.about_id ORDER BY is_current DESC, updated_at DESC LIMIT 1)
		WHEN 'piece' THEN (SELECT title FROM piece p WHERE p.user_id = n.user_id AND p.id = n.about_id)
	END AS title
	FROM note n WHERE n.user_id = ?`;

const view = (row: Row): NoteView => ({
	id: row.id,
	from: row.sender,
	about: row.about_kind && row.about_id ? { kind: row.about_kind as NoteAbout['kind'], id: row.about_id, title: row.title ?? row.about_id } : null,
	text: row.text,
	at: formatInZone(row.epoch, timeZone()),
	read: row.read_at !== null
});

/** Oldest first, the way a conversation reads. */
export function listNotes(userId: string, about?: NoteAbout): NoteView[] {
	const rows = (
		about
			? db().prepare(`${SELECT} AND n.about_kind = ? AND n.about_id = ? ORDER BY n.id DESC LIMIT 200`).all(userId, about.kind, about.id)
			: db().prepare(`${SELECT} ORDER BY n.id DESC LIMIT 200`).all(userId)
	) as Row[];
	return rows.reverse().map(view);
}

export function addNote(userId: string, sender: 'you' | 'claude', text: string, about: NoteAbout | null, extId: string | null = null): void {
	db()
		.prepare(
			`INSERT INTO note (user_id, sender, about_kind, about_id, ext_id, text, epoch, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT (user_id, ext_id) DO NOTHING`
		)
		.run(userId, sender, about?.kind ?? null, about?.id ?? null, extId, text.trim(), nowMs(), nowIso());
}

/** Only a note Claude has not fetched yet can be taken back. */
export function removeNote(userId: string, id: number): boolean {
	return db().prepare("DELETE FROM note WHERE user_id = ? AND id = ? AND sender = 'you' AND read_at IS NULL").run(userId, id).changes > 0;
}

/** Marks the other side's notes as read, up to the newest one that was shown. */
export function markRead(userId: string, sender: 'you' | 'claude', upTo: number, about?: NoteAbout): void {
	const where = about ? ' AND about_kind = ? AND about_id = ?' : '';
	db()
		.prepare(`UPDATE note SET read_at = ? WHERE user_id = ? AND sender = ? AND id <= ? AND read_at IS NULL${where}`)
		.run(nowIso(), userId, sender, upTo, ...(about ? [about.kind, about.id] : []));
}

export function unreadNotes(userId: string): number {
	return (db().prepare("SELECT COUNT(*) AS c FROM note WHERE user_id = ? AND sender = 'claude' AND read_at IS NULL").get(userId) as { c: number }).c;
}
