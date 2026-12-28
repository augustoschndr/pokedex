import { error, fail } from '@sveltejs/kit';
import { logResultForm, postLog } from '$lib/server/learn';
import { publishedPosts } from '$lib/server/published';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const post = publishedPosts(locals.user.id).find((p) => p.platform === params.platform && p.id === params.id);
	if (!post) error(404, 'That post is not here any more.');
	return { post, log: post.postId ? (postLog(locals.user.id).find((l) => l.id === post.postId) ?? null) : null };
};

export const actions: Actions = {
	result: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (!logResultForm(locals.user.id, await request.formData())) return fail(400, { message: 'Check the numbers' });
		return { logged: true };
	}
};
