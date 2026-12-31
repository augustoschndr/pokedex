const CHUNK = 4 * 1024 * 1024;

export class UploadProblem extends Error {}

/** Sends one chunk, twice more if the signal drops. The server says how much it has, so nothing is sent double. */
async function send(id: string, file: File, offset: number): Promise<number> {
	for (let attempt = 0; ; attempt++) {
		try {
			// SvelteKit drops a body that comes without a type.
			const response = await fetch(`/api/v1/me/media/${id}?offset=${offset}`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: file.slice(offset, offset + CHUNK) });
			if (response.status === 507) throw new UploadProblem('The server is full. Take old footage off your posts first.');
			if (!response.ok) throw new Error('refused');
			return (await response.json()).size;
		} catch (cause) {
			if (cause instanceof UploadProblem || attempt === 2) throw cause;
			await new Promise((resolve) => setTimeout(resolve, 1500));
		}
	}
}

/** Sends a file of any size in pieces. What comes back is what a form action needs to give it its name. */
export async function uploadFile(file: File, progress: (percent: number) => void): Promise<{ upload: string; ext: string; size: string }> {
	const id = crypto.randomUUID();
	for (let sent = 0; sent < file.size; ) {
		const next = await send(id, file, sent);
		if (next <= sent) throw new Error('stuck');
		sent = next;
		progress(Math.round((sent / file.size) * 100));
	}
	return { upload: id, ext: file.name.split('.').pop() ?? '', size: String(file.size) };
}
