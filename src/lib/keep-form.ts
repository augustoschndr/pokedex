import type { SubmitFunction } from '@sveltejs/kit';

/**
 * Like plain `use:enhance`, but a request that fails on the way (no signal) keeps the page and what was typed,
 * where SvelteKit would swap in its error page. `done` gets how it ended.
 */
export const keepForm =
	(done: (end: 'saved' | 'moved' | 'refused' | 'offline') => void): SubmitFunction =>
	() =>
	async ({ update, result }) => {
		if (result.type === 'error') return done('offline');
		await update({ reset: false });
		done(result.type === 'success' ? 'saved' : result.type === 'redirect' ? 'moved' : 'refused');
	};
