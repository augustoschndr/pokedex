import { error, fail } from '@sveltejs/kit';
import sharp from 'sharp';
import { isoDateInZone } from '$lib/calendar';
import { randomId } from '$lib/server/crypto';
import { claudeWake, timeZone } from '$lib/server/env';
import { addJournal, addJournalPhotos, askTyping, editJournal, markCrumb, notebook, removeJournal } from '$lib/server/learn';
import { removeMedia, saveMedia } from '$lib/server/media';
import { nowMs } from '$lib/server/time';
import { wakeClaude } from '$lib/server/wake';
import type { Actions, PageServerLoad } from './$types';

const MAX_PHOTOS = 6;

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) error(401, 'Unauthorized');
	return {
		entries: notebook(locals.user.id),
		today: isoDateInZone(nowMs(), timeZone()),
		/** Claude is called right away. Without it, pages are typed on the next weekday update. */
		live: claudeWake() !== null,
		// A decision tapped on the trail arrives here to be written down and dated.
		start: (url.searchParams.get('start') ?? '').slice(0, 300)
	};
};

const idOf = (form: FormData) => Number(form.get('id'));

export const actions: Actions = {
	add: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const text = (await request.formData()).get('text');
		if (typeof text !== 'string' || !addJournal(locals.user.id, text)) return fail(400, { message: 'Write something first.' });
		return { added: true };
	},
	photo: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const files = form.getAll('photo').filter((f): f is File => f instanceof File && f.size > 0);
		if (!files.length || files.length > MAX_PHOTOS) return fail(400, { message: `Choose 1 to ${MAX_PHOTOS} photos.` });
		const pictures: Buffer[] = [];
		try {
			// Drawn again, so a photo keeps no place or camera data, and a file that is not a picture never gets in.
			for (const file of files) pictures.push(await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer());
		} catch {
			return fail(400, { message: 'That photo could not be read. Try a JPEG or PNG.' });
		}
		const names = pictures.map(() => `journal-${randomId()}.jpg`);
		pictures.forEach((picture, i) => saveMedia(names[i], picture));
		const ask = form.get('type') === '1';
		addJournalPhotos(locals.user.id, names, ask);
		if (ask) wakeClaude();
		return { added: true };
	},
	edit: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const form = await request.formData();
		const text = form.get('text');
		if (typeof text !== 'string' || !editJournal(locals.user.id, idOf(form), text, String(form.get('was') ?? ''))) return fail(400, { message: 'Nothing was changed. Claude may have typed this page meanwhile.' });
		return { edited: true };
	},
	type: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		if (!askTyping(locals.user.id, idOf(await request.formData()))) return fail(400, { message: 'This page already has its words.' });
		wakeClaude();
		return { asked: true };
	},
	remove: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const photos = removeJournal(locals.user.id, idOf(await request.formData()));
		if (!photos) return fail(400, { message: 'This page is already gone.' });
		photos.forEach(removeMedia);
		return { removed: true };
	},
	crumb: async ({ locals, request }) => {
		if (!locals.user) error(401, 'Unauthorized');
		const id = idOf(await request.formData());
		if (!Number.isInteger(id) || !markCrumb(locals.user.id, id)) return fail(400, { message: 'Already posted.' });
		return { crumb: id };
	}
};
