import { error } from '@sveltejs/kit';
import { duePiece, listPieces, thumbOf } from '$lib/server/pieces';
import { isoDateInZone } from '$lib/calendar';
import { timeZone } from '$lib/server/env';
import { mediaFile } from '$lib/server/media';
import { nowMs } from '$lib/server/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const pieces = listPieces(locals.user.id).map((full) => ({ full, ...full })).map(({ full, posts, ...piece }) => ({ ...piece, thumb: thumbOf(full), cover: posts.flatMap((post) => post.media).find((name) => mediaFile(name)) ?? null, count: posts.some((post) => post.label) ? 1 : posts.length }));
	return { pieces, today: isoDateInZone(nowMs(), timeZone()), due: duePiece(locals.user.id)?.id ?? null };
};
