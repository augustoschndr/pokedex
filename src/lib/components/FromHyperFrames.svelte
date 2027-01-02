<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';

	/** `video`: the finished video now on the post. `fixed`: it has a time or is posted, so its video stays. */
	let { project, send, video, fixed }: { project: string; send: string; video: string; fixed: boolean } = $props();

	/** The project lives on the Mac. An iPad says it is a Mac too, but has a touch screen. */
	let mac = $state(true);
	onMount(() => (mac = /Mac/.test(navigator.platform) && !navigator.maxTouchPoints));

	const open = $derived(`pokedex-video://open/${project}`);

	let copied = $state('');
	let error = $state('');
	/** Elsewhere the same links are copied, to paste into the browser on the Mac. */
	async function copy(link: string) {
		copied = error = '';
		try {
			await navigator.clipboard.writeText(link);
			copied = link === open ? 'open' : 'send';
			if (link === send) before = video;
		} catch {
			error = 'The browser blocked the copy. Try again.';
		}
	}

	/** Without signal, loading the page's data again would reload the page and lose what you are typing. So it asks for a sign of life first. */
	async function look() {
		if (!document.hidden && (await fetch('/api/health').then((r) => r.ok, () => false))) await invalidateAll();
	}

	let before = $state<string | null>(null);
	/** Every export arrives as a new `cut-` file. */
	const arrived = $derived(before !== null && video.split(',').some((name) => name.startsWith('cut-') && !before!.split(',').includes(name)));
	const waiting = $derived(before !== null && !arrived && !fixed);
	$effect(() => {
		if (!waiting) return;
		const timer = setInterval(() => void look(), 10_000);
		return () => clearInterval(timer);
	});
</script>

<!-- The link to update is good for a day, and an iPad can keep this page open for longer. -->
<svelte:document onvisibilitychange={() => void look()} />

<div class="frames">
	{#if !mac}
		<button class="pill secondary" type="button" onclick={() => copy(open)}>{copied === 'open' ? 'Copied' : 'Copy link to edit'}</button>
		{#if !fixed}<div><button class="text-btn" type="button" onclick={() => copy(send)}>{copied === 'send' ? 'Copied' : 'Copy link to update'}</button></div>{/if}
		<p class="small muted">Made in HyperFrames. Paste the link into the browser on your Mac.</p>
	{:else}
		{#if !fixed}<a class="pill secondary" href={send} onclick={() => (before = video)}>Update from HyperFrames</a>{/if}
		<div><a class="text-btn" href={open}>Open in HyperFrames</a></div>
	{/if}
	<div role="status">
		{#if error}<p class="meta">{error}</p>
		{:else if waiting && (mac || copied === 'send')}<p class="meta">{mac ? 'Say yes if your browser asks.' : 'Paste it on your Mac and say yes if the browser asks.'} Your Mac then exports the video, which takes a few minutes, and it takes the place of the one here. You can close this page.</p>
		{:else if arrived}<p class="meta">The new video is in. Look at it once before you post.</p>{/if}
	</div>
</div>

<style>
	.frames { margin-top: 16px; text-align: center; }
	.meta { margin-top: 8px; }
</style>
