import fs from 'node:fs';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { allow, principalForToken } from '$lib/server/db';
import { clientKey, json, readBearer } from '$lib/server/http';
import { addNamedChunk, diskFull, mediaFile, mediaType, publicMediaOk, saveMedia, UPLOAD_MAX } from '$lib/server/media';
import { mediaLocked } from '$lib/server/publish';
import type { RequestHandler } from './$types';

/** Uploads one picture or video for a piece. The body is the file itself, up to BODY_SIZE_LIMIT. */
export const PUT: RequestHandler = async ({ params, request, url, getClientAddress }) => {
	let address = 'unknown';
	try {
		address = getClientAddress();
	} catch {
		address = 'unknown';
	}
	if (!allow(clientKey(address, 'media'), 200)) return json({ ok: false, error: 'rate_limited' }, 429);
	const token = readBearer(request);
	if (!(token && principalForToken(token)?.scopes.includes('ingest:write'))) return json({ ok: false, error: 'unauthorized' }, 401);
	if (!mediaType(params.name)) return json({ ok: false, error: 'use a png, jpg, webp, mp4 or mov name' }, 400);
	const bytes = Buffer.from(await request.arrayBuffer());
	if (!bytes.length) return json({ ok: false, error: 'empty' }, 400);
	const now = mediaFile(params.name);
	// Bigger than one request: in chunks, always under a new name, so nothing that stands on a post changes halfway.
	if (url.searchParams.has('offset')) {
		const [offset, size] = ['offset', 'size'].map((key) => Number(url.searchParams.get(key)));
		if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(size) || size <= offset || size > UPLOAD_MAX) return json({ ok: false, error: 'offset and size' }, 400);
		if (now) return json({ ok: false, error: 'that name is taken, use a new one' }, 409);
		if (offset === 0 && diskFull()) return json({ ok: false, error: 'full' }, 507);
		return json({ ok: true, name: params.name, size: addNamedChunk(params.name, offset, size, bytes) });
	}
	if (now && mediaLocked(params.name) && !fs.readFileSync(now.file).equals(bytes)) return json({ ok: false, error: 'this file is on a scheduled post, use a new name' }, 409);
	saveMedia(params.name, bytes);
	return json({ ok: true, name: params.name, size: bytes.length });
};

/** Signed in, or with a link signed for an hour (Instagram fetches what it posts). Answers byte ranges, because Safari will not play a video without them. */
export const GET: RequestHandler = async ({ params, request, locals, url }) => {
	const open = publicMediaOk(params.name, url.searchParams);
	if (!locals.user && !open) return json({ ok: false, error: 'unauthorized' }, 401);
	const media = mediaFile(params.name);
	if (!media) return json({ ok: false, error: 'not_found' }, 404);
	if (open && url.searchParams.get('as') === 'jpg') {
		const jpeg = await sharp(media.file).rotate().resize({ width: 1440, withoutEnlargement: true }).flatten({ background: '#fff' }).toColourspace('srgb').jpeg({ quality: 92 }).toBuffer();
		return new Response(new Uint8Array(jpeg), { headers: { 'content-type': 'image/jpeg', 'content-length': String(jpeg.length), 'cache-control': 'private, no-store' } });
	}
	// The same name can be uploaded again, so the browser asks each time and gets a 304 when nothing changed.
	const etag = `"${media.version}"`;
	const headers: Record<string, string> = {
		'content-type': media.type,
		'accept-ranges': 'bytes',
		'cache-control': 'private, no-cache',
		// Says "already encoded", so the proxy in front does not compress a video, which drops its length or breaks a range.
		'content-encoding': 'identity',
		etag
	};
	if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
	const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
	let start = 0;
	let end = media.size - 1;
	const partial = Boolean(range && (range[1] || range[2]));
	if (range && partial) {
		if (range[1]) {
			start = Number(range[1]);
			if (range[2]) end = Math.min(end, Number(range[2]));
		} else start = Math.max(0, media.size - Number(range[2]));
		if (start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${media.size}` } });
		headers['content-range'] = `bytes ${start}-${end}/${media.size}`;
	}
	headers['content-length'] = String(end - start + 1);
	const body = Readable.toWeb(fs.createReadStream(media.file, { start, end })) as ReadableStream;
	return new Response(body, { status: partial ? 206 : 200, headers });
};
