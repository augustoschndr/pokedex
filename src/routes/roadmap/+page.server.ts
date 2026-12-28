import { error } from '@sveltejs/kit';
import { isoDateInZone } from '$lib/calendar';
import { timeZone } from '$lib/server/env';
import { duePiece, listPieces, stillOf } from '$lib/server/pieces';
import { nowMs } from '$lib/server/time';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const pieces = listPieces(locals.user.id).map((piece) => {
		const { posts, ...rest } = piece;
		return { ...rest, thumb: stillOf(piece, 'thumb'), cover: stillOf(piece, 'cover'), count: posts.some((post) => post.label) ? 1 : posts.length };
	});
	return { pieces, due: duePiece(locals.user.id)?.id ?? null, today: isoDateInZone(nowMs(), timeZone()) };
};
