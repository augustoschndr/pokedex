import { error, fail } from '@sveltejs/kit';
import { origin } from '$lib/server/env';
import { accounts, accountView, configured, countReplies, figmaAccount, forgetAccount } from '$lib/server/social';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) error(401, 'Unauthorized');
	return {
		accounts: accounts(locals.user.id).map(accountView),
		ready: { x: configured('x'), instagram: configured('instagram'), youtube: configured('youtube'), tiktok: configured('tiktok'), figma: configured('figma') },
		figma: figmaAccount(locals.user.id) && { id: figmaAccount(locals.user.id)!.account_id, problem: figmaAccount(locals.user.id)!.problem },
		callback: `${origin()}/api/v1/social/`,
		connected: url.searchParams.get('connected'),
		problem: url.searchParams.get('problem')
	};
};

export const actions: Actions = {
	count: async ({ locals }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const problems = await countReplies(locals.user.id, true);
		return problems.length ? fail(502, { message: problems.join(' ') }) : { counted: true };
	},
	forget: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		return forgetAccount(locals.user.id, String(form.get('platform')), String(form.get('id'))) ? { forgotten: true } : fail(400, { message: 'It was not connected' });
	}
};
