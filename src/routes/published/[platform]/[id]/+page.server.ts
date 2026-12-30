import { error } from '@sveltejs/kit';
import { postLog } from '$lib/server/learn';
import { publishedPosts } from '$lib/server/published';
import { resultActions } from '$lib/server/result-actions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Unauthorized');
	const post = publishedPosts(locals.user.id).find((p) => p.platform === params.platform && p.id === params.id);
	if (!post) error(404, 'That post is not here any more.');
	return { post, log: post.postId ? (postLog(locals.user.id).find((l) => l.id === post.postId) ?? null) : null };
};

export const actions: Actions = { result: resultActions.result };
