import { listPieces } from '$lib/server/pieces';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	stories: (locals.user ? listPieces(locals.user.id) : []).filter((p) => p.format).map(({ id, title, format, posted_day }) => ({ id, title, format, posted: posted_day !== null }))
});
