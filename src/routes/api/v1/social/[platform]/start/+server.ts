import { error, redirect } from '@sveltejs/kit';
import { configured, isSignIn, signInUrl } from '$lib/server/social';
import type { RequestHandler } from './$types';

/** Sends you to the platform's own sign-in page. */
export const GET: RequestHandler = ({ params, locals }) => {
	if (!locals.user) redirect(303, '/login');
	if (!isSignIn(params.platform) || !configured(params.platform)) error(404, 'Not found');
	redirect(303, signInUrl(locals.user.id, params.platform));
};
