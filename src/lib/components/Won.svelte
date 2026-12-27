<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	// The one big moment of the app: a piece that really went out, or a new belt.
	let { tag, sub, onclose, stay = 2600, seal, children }: { tag: string; sub: string; onclose: () => void; /** 0 waits for a tap. */ stay?: number; seal?: Snippet; children: Snippet } = $props();

	const bits = Array.from({ length: 16 }, (_, i) => ({
		x: Math.round(Math.cos((i / 16) * Math.PI * 2) * (90 + (i % 3) * 34)),
		y: Math.round(Math.sin((i / 16) * Math.PI * 2) * (90 + (i % 3) * 34)) - 40,
		r: (i * 47) % 360,
		c: ['var(--accent)', 'var(--story)', 'var(--ink)'][i % 3]
	}));

	onMount(() => {
		if (!stay) return;
		const timer = setTimeout(onclose, stay);
		return () => clearTimeout(timer);
	});
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />
<button class="won" onclick={onclose} aria-label="Close" {@attach (el) => el.focus({ preventScroll: true })}>
	<span class="won-card" role="status">
		<span class="burst" aria-hidden="true">
			{#each bits as bit}<i style:--x="{bit.x}px" style:--y="{bit.y}px" style:--r="{bit.r}deg" style:background={bit.c}></i>{/each}
		</span>
		{#if seal}
			<span class="seal is-art" aria-hidden="true">{@render seal()}</span>
		{:else}
			<span class="seal" aria-hidden="true">
				<svg width="34" height="34" viewBox="0 0 24 24" fill="none"><path d="m5.5 12.5 4 4 9-9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</span>
		{/if}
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
	.seal.is-art { width: auto; height: auto; border-radius: 0; background: none; }
	.seal > svg { stroke-dasharray: 24; stroke-dashoffset: 24; animation: draw 320ms 260ms var(--ease) forwards; }
	.burst { position: absolute; top: 62px; left: 50%; }
	.burst i { position: absolute; width: 8px; height: 14px; border-radius: 2px; opacity: 0; animation: fly 900ms 120ms var(--ease) both; }
	@keyframes fly {
		from { opacity: 1; transform: translate(0, 0) rotate(0); }
		to { opacity: 0; transform: translate(var(--x), var(--y)) rotate(var(--r)); }
	}
	@keyframes pop { from { opacity: 0; transform: scale(0.5); } }
	@keyframes draw { to { stroke-dashoffset: 0; } }
	@keyframes fade { from { opacity: 0; } }
</style>
