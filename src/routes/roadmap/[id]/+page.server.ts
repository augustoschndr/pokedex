import { error, fail } from '@sveltejs/kit';
import { mediaFile } from '$lib/server/media';
import { listNotes } from '$lib/server/notes';
import { editPiece, getPiece, postPiece, unpostPiece } from '$lib/server/pieces';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const piece = getPiece(locals.user.id, params.id);
	if (!piece) error(404, 'Not found');
	return {
		// A file that was never uploaded is left out rather than shown broken.
		piece: { ...piece, posts: piece.posts.map((post) => ({ ...post, media: post.media.filter((name) => mediaFile(name)) })) },
		missing: piece.posts.flatMap((post) => post.media).filter((name) => !mediaFile(name)).length,
		notes: listNotes(locals.user.id, { kind: 'piece', id: piece.id })
	};
};

export const actions: Actions = {
	save: async ({ locals, params, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const texts = (await request.formData()).getAll('text').map((t) => String(t).replaceAll('\r\n', '\n').slice(0, 4000));
		return editPiece(locals.user.id, params.id, texts) ? { ok: true } : fail(400, { message: 'A post needs some text' });
	},
	posted: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		return postPiece(locals.user.id, params.id) ? { ok: true } : fail(400, { message: 'Already posted' });
	},
	unpost: ({ locals, params }) => {
		if (!locals.user) error(401, 'Unauthorized');
		return unpostPiece(locals.user.id, params.id) ? { ok: true } : fail(400, { message: 'Not posted yet' });
	}
};
