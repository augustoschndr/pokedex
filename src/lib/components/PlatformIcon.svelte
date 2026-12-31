<script lang="ts">
	import { TARGET_NAME, type Target } from '$lib/social';

	/** The channel's own mark in one colour, with its name for a screen reader. */
	let { platform, size = 16, named = false }: { platform: Target; size?: number; /** Its name is already written beside it. */ named?: boolean } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" role={named ? undefined : 'img'} aria-hidden={named || undefined} aria-label={named ? undefined : TARGET_NAME[platform]}>
	{#if platform === 'x'}
		<path fill="currentColor" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.96 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
	{:else if platform === 'instagram'}
		<rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.4" fill="none" stroke="currentColor" stroke-width="2.1" />
		<circle cx="12" cy="12" r="4.4" fill="none" stroke="currentColor" stroke-width="2.1" />
		<circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" />
	{:else if platform === 'tiktok'}
		<path fill="currentColor" d="M16.6 2h-3.5v13.6a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.2a6.5 6.5 0 1 0 5.5 6.4V8.7a7.800 7.800 0 0 0 4.5 1.4V6.600a4.5 4.5 0 0 1-4.5-4.600Z" />
	{:else}
		<path fill="currentColor" fill-rule="evenodd" d="M4.6 4.7C6.4 4.2 12 4.2 12 4.2s5.6 0 7.4.5c1.2.3 2.1 1.2 2.4 2.4.5 1.6.5 4.9.5 4.9s0 3.3-.5 4.9a3.4 3.4 0 0 1-2.4 2.4c-1.8.5-7.4.5-7.4.5s-5.6 0-7.4-.5a3.4 3.4 0 0 1-2.4-2.4C1.7 15.3 1.7 12 1.7 12s0-3.3.5-4.9c.3-1.2 1.2-2.1 2.4-2.4ZM9.9 15.2 15.4 12 9.9 8.8v6.4Z" />
	{/if}
</svg>

<style>
	svg { flex: none; }
</style>
