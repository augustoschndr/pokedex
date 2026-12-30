<script lang="ts">
	import { page } from '$app/state';
	import { SECTIONS, type TabHref } from '$lib/tabs';

	/** `at` is the view this page is. The page being looked at can be another one while tabs sit side by side. */
	let { tab, at }: { tab: TabHref; at: string } = $props();
	const views = $derived(SECTIONS[tab] ?? []);
	const side = $derived(page.data.tabs?.side);
	const counts = $derived<Record<string, number>>({ '/decisions': side?.decide ?? 0, '/learn/bank': side?.ready ?? 0 });
</script>

<nav class="segments" aria-label="Views" style:--n={views.length}>
	{#each views as view (view.href)}
		<a href={view.href} aria-current={view.href === at ? 'page' : undefined} data-sveltekit-replacestate data-sveltekit-noscroll>{view.label}{#if counts[view.href]}<b>{counts[view.href]}</b>{/if}</a>
	{/each}
</nav>

<style>
	.segments { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 2px; margin-bottom: 24px; padding: 3px; border: var(--hairline) solid var(--line); border-radius: 999px; background: var(--card); box-shadow: var(--highlight); }
	a { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 6px; border-radius: 999px; color: var(--ink); font-size: 14px; font-weight: 500; text-decoration: none; touch-action: manipulation; user-select: none; -webkit-user-select: none; transition: opacity 110ms var(--ease); }
	a:active { opacity: 0.55; }
	/* Marked like the menu below, so the black stays for the one thing to do. */
	a[aria-current] { background: var(--fill); font-weight: 600; }
	b { font-family: var(--mono); font-size: 12px; font-weight: 500; color: var(--accent); font-variant-numeric: tabular-nums; }
	@media (min-width: 744px) { .segments { width: min(400px, 100%); } }
</style>
