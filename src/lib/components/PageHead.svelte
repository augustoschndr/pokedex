<script lang="ts">
	import { page } from '$app/state';
	import { faceOf } from '$lib/learn/belt';
	import { YOU } from '$lib/tabs';

	/** The top line of every tab. On a phone it also holds the way to Claude and to You; wider screens have both in the menu. */
	let { n, text }: { n: string; text: string } = $props();
	const side = $derived(page.data.tabs?.side);
</script>

<div class="page-head">
	<p><span>({n})</span><span>{text}</span></p>
	{#if side}
		<nav class="narrow-only" aria-label="Claude and you">
			<a href="/talk" aria-label={side.unread ? `Claude, ${side.unread} new` : 'Claude'}>
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.4c0 4-3.6 7.2-8 7.2-1 0-2-.2-2.9-.5L4.8 19.6l1.2-3.5A6.8 6.8 0 0 1 4 11.4c0-4 3.6-7.2 8-7.2s8 3.2 8 7.2Z" /></svg>
				{#if side.unread}<i></i>{/if}
			</a>
			<a href={YOU} aria-label="You: {side.belt.now.name}"><img src={faceOf(side.belt.now.rank)} alt="" width="32" height="32" style:border-color={side.belt.now.color} /></a>
		</nav>
	{/if}
</div>

<style>
	.page-head { align-items: center; }
	p { display: flex; gap: 12px; min-width: 0; }
	/* 44 px to touch, without making the line taller than its words. */
	nav { display: flex; gap: 4px; margin: -12px -6px -12px 0; }
	a { position: relative; display: grid; place-items: center; width: 44px; height: 44px; color: var(--ink); touch-action: manipulation; transition: opacity 110ms var(--ease); }
	a:active { opacity: 0.55; }
	img { width: 32px; height: 32px; border: 2px solid; border-radius: 50%; background: var(--fill); box-shadow: 0 0 0 1px var(--line); }
	i { position: absolute; top: 9px; right: 9px; width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 2px var(--bg); }
</style>
