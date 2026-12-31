import { json } from '$lib/server/http';
import { addChunk, diskFull, UPLOAD_ID, UPLOAD_MAX } from '$lib/server/media';
import type { RequestHandler } from './$types';

/** One chunk of a finished video or picture from your own device. Answers with where the next one starts. */
export const PUT: RequestHandler = async ({ params, request, url, locals }) => {
	if (!locals.user) return json({ ok: false, error: 'unauthorized' }, 401);
	const offset = Number(url.searchParams.get('offset'));
	if (!UPLOAD_ID.test(params.id) || !Number.isInteger(offset) || offset < 0 || offset >= UPLOAD_MAX) return json({ ok: false, error: 'invalid' }, 400);
	if (offset === 0 && diskFull()) return json({ ok: false, error: 'full' }, 507);
	return json({ ok: true, size: addChunk(params.id, offset, Buffer.from(await request.arrayBuffer())) });
};
