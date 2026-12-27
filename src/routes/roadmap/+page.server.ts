import { error } from '@sveltejs/kit';
import { duePiece, listPieces } from '$lib/server/pieces';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const pieces = listPieces(locals.user.id).map(({ posts, ...piece }) => ({ ...piece, count: posts.some((post) => post.label) ? 1 : posts.length }));
	return { pieces, due: duePiece(locals.user.id)?.id ?? null };
};
