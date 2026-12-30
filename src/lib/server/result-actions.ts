import { error, fail, type RequestEvent } from '@sveltejs/kit';
import { linkForm, logResultForm } from './learn';

/** What ResultForm posts to, on every page that shows it. */
export const resultActions = {
	result: async ({ locals, request }: RequestEvent) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (!logResultForm(locals.user.id, await request.formData())) return fail(400, { message: 'Check the numbers' });
		return { logged: true };
	},
	link: async ({ locals, request }: RequestEvent) => {
		if (!locals.user) error(401, 'Unauthorized');
		const problem = await linkForm(locals.user.id, await request.formData());
		return problem ? fail(400, { message: problem }) : { linked: true };
	}
};
