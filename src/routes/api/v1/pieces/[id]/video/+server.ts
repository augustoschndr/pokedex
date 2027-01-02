import { json } from '$lib/server/http';
import { sendOk } from '$lib/server/hyperframes';
import { addNamedChunk, diskFull, mediaFile, POST_MAX, removeMedia, UPLOAD_ID } from '$lib/server/media';
import { getPiece, setVideo } from '$lib/server/pieces';
import { isLocked } from '$lib/server/publish';
import { pushToUser } from '$lib/server/push';
import type { RequestHandler } from './$types';

/** The video your Mac exported from HyperFrames, in chunks. Answers with where the next one starts; the last one puts it on the post. */
export const PUT: RequestHandler = async ({ params, request, url }) => {
	const query = url.searchParams;
	if (!sendOk(params.id, query)) return json({ ok: false, error: 'unauthorized' }, 401);
	const user = query.get('user')!;
	const upload = query.get('upload') ?? '';
	const [offset, size] = ['offset', 'size'].map((key) => Number(query.get(key) ?? NaN));
	if (!UPLOAD_ID.test(upload) || !Number.isInteger(offset) || offset < 0 || !Number.isInteger(size) || size <= offset) return json({ ok: false, error: 'invalid' }, 400);
	if (size > POST_MAX) return json({ ok: false, error: 'too_big' }, 413);
	if (diskFull()) return json({ ok: false, error: 'full' }, 507);
	const bytes = Buffer.from(await request.arrayBuffer());
	// SvelteKit drops a body that comes without a content type.
	if (!bytes.length) return json({ ok: false, error: 'empty, send it as video/mp4' }, 400);
	const name = `cut-${upload}.mp4`;
	const piece = getPiece(user, params.id);
	if (!piece) return json({ ok: false, error: 'not_found' }, 404);
	// The answer to the last chunk was lost, and it came again.
	if (mediaFile(name)) return json({ ok: true, size, done: true });
	if (piece.posted_day || isLocked(user, piece.id)) return json({ ok: false, error: 'it has a time or is posted' }, 409);
	const have = addNamedChunk(name, offset, size, bytes);
	if (have !== size) return json({ ok: true, size: have, done: false });
	if (!setVideo(user, piece.id, name)) {
		removeMedia(name);
		return json({ ok: false, error: 'not_added' }, 409);
	}
	void pushToUser(user, { title: 'Your video is in', body: piece.title, url: `/roadmap/${piece.id}` });
	return json({ ok: true, size, done: true });
};
