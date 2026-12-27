<script lang="ts">
	import { compact } from '$lib/social';

	let { post }: { post: { views: number | null; likes: number | null; replies: number } } = $props();
	const items = $derived(
		[
			{ name: 'views', n: post.views, d: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Zm6.5 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z' },
			{ name: 'likes', n: post.likes, d: 'M8 13.5S2 10 2 6a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 4-6 7.5-6 7.5Z' },
			{ name: 'replies', n: post.replies, d: 'M14 7.5a5.5 5.5 0 0 1-8.2 4.8L2.5 13.5l1.2-3A5.5 5.5 0 1 1 14 7.5Z' }
		].filter((i) => i.n !== null)
	);
</script>

<span class="stats">
	{#each items as item (item.name)}
		<span class={item.name}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d={item.d} stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /></svg>{compact(item.n!)}<span class="visually-hidden">{item.name}</span></span>
	{/each}
</span>

<style>
	.stats { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 13px; font-variant-numeric: tabular-nums; }
	.stats > span { display: inline-flex; align-items: center; gap: 4px; }
</style>
