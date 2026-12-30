<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import Burst from './Burst.svelte';

	// The one big moment of the app: a piece that really went out. A new card has its own, NewCard.svelte.
	let { tag, sub, onclose, children }: { tag: string; sub: string; onclose: () => void; children: Snippet } = $props();

	onMount(() => {
		const timer = setTimeout(onclose, 2600);
		return () => clearTimeout(timer);
	});
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />
<button class="won" onclick={onclose} aria-label="Close" {@attach (el) => el.focus({ preventScroll: true })}>
	<span class="won-card" role="status">
		<Burst />
		<span class="seal" aria-hidden="true">
			<svg width="34" height="34" viewBox="0 0 24 24" fill="none"><path d="m5.5 12.5 4 4 9-9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		</span>
		<span class="tag">{tag}</span>
		<span class="won-title title-light">{@render children()}</span>
		<span class="small muted">{sub}</span>
	</span>
</button>

<style>
	.won {
		position: fixed;
		inset: 0;
		z-index: 60;
		display: grid;
		place-items: center;
		border: 0;
		outline: 0;
		background: var(--bg);
		animation: fade 200ms var(--ease) both;
	}
	.won-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px; text-align: center; }
	.won-title { font-size: 40px; line-height: 1; }
	.seal {
		display: grid;
		place-items: center;
		width: 76px;
		height: 76px;
		margin-bottom: 14px;
		border-radius: 50%;
		background: var(--accent);
		color: #fff;
		animation: pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
	.seal > svg { stroke-dasharray: 24; stroke-dashoffset: 24; animation: draw 320ms 260ms var(--ease) forwards; }
	@keyframes pop { from { opacity: 0; transform: scale(0.5); } }
	@keyframes draw { to { stroke-dashoffset: 0; } }
	@keyframes fade { from { opacity: 0; } }
</style>
