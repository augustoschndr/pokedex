import sharp from 'sharp';
import { slidesAt, type FigmaSpot } from '$lib/figma';
import { randomUUID } from 'node:crypto';
import { removeMedia, saveMedia } from './media';
import { getPiece, makeStills, setSlides } from './pieces';
import { isLocked } from './publish';
import { bearer, call, download, figmaAccount, freshToken, noteProblem, Refused } from './social';

/** Instagram shows a carousel 1440 wide at most. */
const WIDTH = 1440;
const MOST = 10;
const running = new Set<string>();

/** Draws the slides in Figma again and puts them on the piece, in place of the pictures there. Returns what went wrong, or null. */
export async function updateFromFigma(userId: string, pieceId: string, spot: FigmaSpot): Promise<string | null> {
	const account = figmaAccount(userId);
	if (!account) return 'Connect Figma in Settings first.';
	const key = `${userId}:${pieceId}`;
	if (running.has(key)) return 'It is getting them already.';
	running.add(key);
	const made: string[] = [];
	try {
		const headers = bearer(await freshToken(account));
		// Down to the frames in a section, not what is drawn inside them.
		const { document } = await call(`https://api.figma.com/v1/files/${spot.file}?depth=3`, { headers }, 60_000);
		const ids = slidesAt(document, spot.node);
		if (!ids) return 'That slide is no longer in the file. Copy a new link in Figma.';
		if (!ids.length) return 'That link is not on a frame. Tap a slide in Figma, then copy its link.';
		if (ids.length > MOST) return `There are ${ids.length} slides in that row. Instagram takes ${MOST}.`;
		const { images } = await call(`https://api.figma.com/v1/images/${spot.file}?${new URLSearchParams({ ids: ids.join(','), format: 'png', scale: '2' })}`, { headers }, 120_000);
		if (ids.some((id) => !images?.[id])) return 'Figma could not draw one of the slides. Try again.';
		for (const id of ids) {
			const name = `own-${randomUUID()}.jpg`;
			const jpeg = await sharp(await download(images[id])).resize({ width: WIDTH }).flatten({ background: '#fff' }).toColourspace('srgb').jpeg({ quality: 92 }).toBuffer();
			saveMedia(name, jpeg);
			made.push(name);
		}
		await makeStills(made[0]);
		// It took a while: you may have given it a time meanwhile.
		if (isLocked(userId, pieceId) || !getPiece(userId, pieceId) || !setSlides(userId, pieceId, made, spot)) return 'It has a time or is posted, so its pictures stay.';
		made.length = 0;
		return null;
	} catch (error) {
		console.error('figma', error instanceof Error ? error.message : 'failed');
		if (!(error instanceof Refused)) return 'Figma did not answer. Try again.';
		if (error.status === 401) return noteProblem(account, error), 'Connect Figma again in Settings.';
		if (error.status === 429) return "Figma's limit for this file is used up. A file in a free team gets only a few updates a month, one in a paid team many a minute.";
		if (error.status === 403 || error.status === 404) return 'Your Figma sign-in can not open that file.';
		return `Figma said: ${error.message}`;
	} finally {
		for (const name of made) removeMedia(name);
		running.delete(key);
	}
}
