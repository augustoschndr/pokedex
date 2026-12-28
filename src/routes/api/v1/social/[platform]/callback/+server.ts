import { error, redirect } from '@sveltejs/kit';
import { finishSignIn, Refused } from '$lib/server/social';
import type { RequestHandler } from './$types';

/** Where the platform sends you back. The state proves the sign-in was started from inside the app. */
export const GET: RequestHandler = async ({ params, url }) => {
	const platform = params.platform;
	if (platform !== 'x' && platform !== 'instagram') error(404, 'Not found');
	const state = url.searchParams.get('state');
	const code = url.searchParams.get('code');
	let result: Record<string, string>;
	try {
		result = state && code ? { connected: await finishSignIn(platform, state, code) } : { problem: 'The sign-in was cancelled.' };
	} catch (cause) {
		console.error('social sign-in', platform, cause instanceof Error ? cause.message : 'failed');
		result = { problem: cause instanceof Refused ? cause.message : 'It did not answer. Try again.' };
	}
	redirect(303, `/settings/accounts?${new URLSearchParams(result)}`);
};
