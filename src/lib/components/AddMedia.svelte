<script lang="ts">
	import { deserialize } from '$app/forms';
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import { onDestroy } from 'svelte';

	import { UploadProblem, uploadFile } from '$lib/upload';

	/** `first`: nothing is there yet, so this is the next step. `raw`: footage of yours that Claude edits. */
	let { first, any = !first, raw = false }: { first: boolean; /** A file of yours is on it. */ any?: boolean; raw?: boolean } = $props();

	let done = $state<number | null>(null);
	let problem = $state('');
	let gone = false;
	onDestroy(() => (gone = true));
	// Inside Pokedex the upload goes on; closing it would end it, so the browser asks.
	beforeNavigate((to) => {
		if (to.willUnload && done !== null) to.cancel();
	});
	const most = $derived(raw ? { size: 4 * 1024 ** 3, says: 'over 4 GB. Send it in two parts.' } : { size: 300 * 1024 * 1024, says: 'over 300 MB, the most Instagram takes.' });

	async function add(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		input.value = '';
		problem = '';
		// You may be on another page when the last piece is in.
		const to = location.pathname;
		for (const file of files) {
			if (file.size > most.size) {
				problem = `${file.name} is ${most.says}`;
				break;
			}
			try {
				done = 0;
				const body = new FormData();
				for (const [key, value] of Object.entries(await uploadFile(file, (percent) => (done = percent)))) body.set(key, value);
				const response = await fetch(`${to}?/${raw ? 'take' : 'attach'}`, { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
				const result = deserialize(await response.text());
				if (result.type !== 'success') throw new Error('refused');
				await invalidateAll();
			} catch (cause) {
				problem = cause instanceof UploadProblem ? cause.message : `${file.name} did not arrive. Check your connection and add it again.`;
				if (gone) alert(problem);
				break;
			} finally {
				done = null;
			}
		}
	}
</script>

<div class="add">
	<label class="pill" class:secondary={!first} class:is-busy={done !== null}>
		{done !== null ? `Adding ${done}%` : raw ? (any ? 'Add another take' : 'Add your video') : any ? 'Add another' : 'Add the finished video or pictures'}
		<input class="visually-hidden" type="file" multiple accept={raw ? 'video/mp4,video/quicktime' : 'video/mp4,video/quicktime,image/jpeg,image/png'} disabled={done !== null} onchange={add} />
	</label>
	{#if raw && !any}<p class="small muted">Film with the Camera app. For full quality, share the video from Photos, tap Save to Files, and pick it from Files here. Straight from Photos, Safari can send a smaller copy.</p>{/if}
	{#if done !== null}<p class="small muted">Keep Pokedex open until it is in. You can look around meanwhile.</p>{/if}
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
</div>

<style>
	.add { margin-top: 16px; text-align: center; }
	.add label { position: relative; font-variant-numeric: tabular-nums; cursor: pointer; }
	.add label:focus-within { outline: 3px solid var(--accent); outline-offset: 3px; }
	.small { margin-top: 12px; }
	.is-busy { opacity: 0.6; }
</style>
