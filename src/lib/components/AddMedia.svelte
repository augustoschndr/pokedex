<script lang="ts">
	import { deserialize } from '$app/forms';
	import { invalidateAll } from '$app/navigation';

	/** `first`: nothing is there yet, so this is the next step. */
	let { first, any = !first, mine = false }: { first: boolean; /** A file of yours is on it. */ any?: boolean; /** You film this one yourself; a phone offers its camera here. */ mine?: boolean } = $props();

	const CHUNK = 4 * 1024 * 1024;
	let done = $state<number | null>(null);
	let problem = $state('');

	/** Sends one chunk, twice more if the signal drops. The server says how much it has, so nothing is sent double. */
	async function send(id: string, file: File, offset: number): Promise<number> {
		for (let attempt = 0; ; attempt++) {
			try {
				// SvelteKit drops a body that comes without a type.
				const response = await fetch(`/api/v1/me/media/${id}?offset=${offset}`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: file.slice(offset, offset + CHUNK) });
				if (!response.ok) throw new Error('refused');
				return (await response.json()).size;
			} catch (cause) {
				if (attempt === 2) throw cause;
				await new Promise((resolve) => setTimeout(resolve, 1500));
			}
		}
	}

	async function add(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		input.value = '';
		problem = '';
		for (const file of files) {
			if (file.size > 300 * 1024 * 1024) {
				problem = `${file.name} is over 300 MB, the most Instagram takes.`;
				break;
			}
			try {
				const id = crypto.randomUUID();
				done = 0;
				for (let sent = 0; sent < file.size; ) {
					const next = await send(id, file, sent);
					if (next <= sent) throw new Error('stuck');
					sent = next;
					done = Math.round((sent / file.size) * 100);
				}
				const body = new FormData();
				body.set('upload', id);
				body.set('ext', file.name.split('.').pop() ?? '');
				body.set('size', String(file.size));
				const response = await fetch('?/attach', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
				const result = deserialize(await response.text());
				if (result.type !== 'success') throw new Error('refused');
				await invalidateAll();
			} catch {
				problem = `${file.name} did not arrive. Check your connection and add it again.`;
				break;
			} finally {
				done = null;
			}
		}
	}
</script>

<div class="add">
	<label class="pill" class:secondary={!first} class:is-busy={done !== null}>
		{done !== null ? `Adding ${done}%` : any ? 'Add another' : mine ? 'Film it or add the video' : 'Add the finished video or pictures'}
		<input class="visually-hidden" type="file" multiple accept="video/mp4,video/quicktime,image/jpeg,image/png" disabled={done !== null} onchange={add} />
	</label>
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
</div>

<style>
	.add { margin-top: 16px; text-align: center; }
	.add label { position: relative; font-variant-numeric: tabular-nums; cursor: pointer; }
	.add label:focus-within { outline: 3px solid var(--accent); outline-offset: 3px; }
	.is-busy { opacity: 0.6; }
</style>
