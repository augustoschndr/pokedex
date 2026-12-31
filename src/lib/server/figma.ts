import sharp from 'sharp';
import { slidesAt, type FigmaSpot } from '$lib/figma';
import { randomUUID } from 'node:crypto';
import { removeMedia, saveMedia } from './media';
import { makeStills, setSlides } from './pieces';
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
	let signIn = true;
	try {
		const headers = bearer(await freshToken(account));
		signIn = false;
		// Down to the frames in a section, not what is drawn inside them.
		const { document } = await call(`https://api.figma.com/v1/files/${spot.file}?depth=3`, { headers }, 60_000);
		const ids = slidesAt(document, spot.node);
		if (!ids) return 'Pokedex can not find that slide. It may be gone, or the link is on something inside it. Tap the slide itself in Figma, then copy its link.';
		if (!ids.length) return 'That link is not on a frame. Tap a slide in Figma, then copy its link.';
		if (ids.length > MOST) return `There are ${ids.length} slides in that row. Instagram takes ${MOST}.`;
		const { images } = await call(`https://api.figma.com/v1/images/${spot.file}?${new URLSearchParams({ ids: ids.join(','), format: 'png', scale: '2' })}`, { headers }, 120_000);
		if (ids.some((id) => !images?.[id])) return 'Figma could not draw one of the slides. Try again.';
		for (const id of ids) {
			const name = `fig-${randomUUID()}.jpg`;
			const jpeg = await sharp(await download(images[id])).resize({ width: WIDTH }).flatten({ background: '#fff' }).toColourspace('srgb').jpeg({ quality: 92 }).toBuffer();
			saveMedia(name, jpeg);
			made.push(name);
		}
		await makeStills(made[0]);
		// It took a while: you may have given it a time meanwhile.
		const wrong = isLocked(userId, pieceId) ? 'It has a time or is posted, so its pictures stay.' : setSlides(userId, pieceId, made, spot);
		if (!wrong) made.length = 0;
		return wrong;
	} catch (error) {
		console.error('figma', error instanceof Error ? error.message : 'failed');
		if (!(error instanceof Refused)) return 'Figma did not answer. Try again.';
		// Figma says 403 for a sign-in that ended too.
		if (signIn || error.status === 401 || (error.status === 403 && /token/i.test(error.message))) return noteProblem(account, new Refused(error.message, 401)), 'Connect Figma again in Settings.';
		if (error.status === 429) return "Figma's limit for this file is used up. A file in a free team gets only a few updates a month, one in a paid team many a minute.";
		if (error.status === 403 || error.status === 404) return 'Your Figma sign-in can not open that file.';
		return `Figma said: ${error.message}`;
	} finally {
		for (const name of made) removeMedia(name);
		running.delete(key);
	}
}
