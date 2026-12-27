<script lang="ts">
	let { trees, dragons }: { trees: number; dragons: number } = $props();
	let ready = $state(false);
	let lost = $state(false);
	const on = $derived(ready && !lost);

	/** The figures load when they are about to be seen. */
	function figures(canvas: HTMLCanvasElement) {
		let gone = false, stop: (() => void) | undefined;
		canvas.addEventListener('webglcontextlost', () => (lost = true));
		canvas.addEventListener('webglcontextrestored', () => (lost = false));
		const near = new IntersectionObserver(async ([entry]) => {
			if (!entry.isIntersecting) return;
			near.disconnect();
			try {
				const { mountFigures } = await import('$lib/cards3d');
				if (gone) return;
				const made = await mountFigures(canvas, ['tree', 'dragon']);
				if (gone) return made.stop();
				stop = made.stop;
				ready = true;
			} catch {
				// The pictures stay.
			}
		}, { rootMargin: '200px' });
		near.observe(canvas);
		return () => { gone = true; near.disconnect(); stop?.(); };
	}
</script>

<div class="pair" aria-hidden="true">
	{#if !on}<img src="/cards/tree-big.webp" alt="" /><img src="/cards/dragon-big.webp" alt="" />{/if}
	<canvas class:is-on={on} {@attach figures}></canvas>
</div>
<div class="counts">
	<p><b>{trees.toLocaleString('en')}</b>{trees === 1 ? 'tree' : 'trees'}</p>
	<p><b>{dragons.toLocaleString('en')}</b>{dragons === 1 ? 'dragon' : 'dragons'}</p>
</div>

<style>
	.pair { position: relative; display: grid; grid-template-columns: 1fr 1fr; place-items: center; height: clamp(180px, 52vw, 260px); margin-top: 8px; }
	.pair img { height: clamp(180px, 52vw, 260px); }
	canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; opacity: 0; cursor: grab; touch-action: pan-y; }
	canvas.is-on { opacity: 1; }
	.counts { display: grid; grid-template-columns: 1fr 1fr; text-align: center; font-size: 14px; color: var(--muted); }
	.counts b { display: block; font-size: 40px; font-weight: 400; line-height: 1; letter-spacing: -0.04em; color: var(--ink); font-variant-numeric: tabular-nums; }
</style>
