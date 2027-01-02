<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';

	/** `video`: the finished video now on the post. `fixed`: it has a time or is posted, so its video stays. */
	let { project, send, video, fixed }: { project: string; send: string; video: string; fixed: boolean } = $props();

	/** The project lives on the Mac. An iPad says it is a Mac too, but has a touch screen. */
	let mac = $state(true);
	onMount(() => (mac = /Mac/.test(navigator.platform) && !navigator.maxTouchPoints));

	let before = $state<string | null>(null);
	/** Every export arrives as a new `cut-` file. */
	const arrived = $derived(before !== null && video.split(',').some((name) => name.startsWith('cut-') && !before!.split(',').includes(name)));
	const waiting = $derived(before !== null && !arrived && !fixed);
	$effect(() => {
		if (!waiting) return;
		const timer = setInterval(() => void invalidateAll(), 10_000);
		return () => clearInterval(timer);
	});
</script>

<div class="frames">
	{#if !mac}<p class="small muted">Made in HyperFrames. Open this post on your Mac to change the video.</p>
	{:else}
		{#if !fixed}<a class="pill secondary" href={send} onclick={() => (before = video)}>Update from HyperFrames</a>{/if}
		<div><a class="text-btn" href="pokedex-video://open/{project}">Open in HyperFrames</a></div>
	{/if}
	<div role="status">
		{#if waiting}<p class="meta">Say yes if your browser asks. Your Mac then exports the video, which takes a few minutes, and it takes the place of the one here. You can close this page.</p>
		{:else if arrived}<p class="meta">The new video is in. Look at it once before you post.</p>{/if}
	</div>
</div>

<style>
	.frames { margin-top: 16px; text-align: center; }
	.meta { margin-top: 8px; }
</style>
