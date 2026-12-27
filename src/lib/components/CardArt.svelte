<script lang="ts">
	import { onMount } from 'svelte';

	// The still card is three stacked pictures, there with the page. The 3D uses the same three files, so it costs no
	// second download, and it takes over when it is ready. If it can't, the still card stays.
	// It moves with Reduce Motion on too: Baltha asked for that.
	let { id, from = '', hold = false, label = '' }: { id: string; /** Shown first, then it spins into `id`. */ from?: string; /** Can be dragged and flipped. */ hold?: boolean; label?: string } = $props();

	let canvas: HTMLCanvasElement;
	let scene = $state.raw<Awaited<ReturnType<typeof import('$lib/cards3d').mountCard>> | null>(null);
	let settled = $state(false);
	const still = $derived(from && !settled ? from : id);

	onMount(() => {
		let gone = false, wait: ReturnType<typeof setTimeout>;
		// After the first paint, so the page is never held up.
		wait = setTimeout(async () => {
			try {
				const { mountCard } = await import('$lib/cards3d');
				if (gone) return;
				const made = await mountCard(canvas, still);
				if (gone) return made.stop();
				scene = made;
				if (from) wait = setTimeout(() => (settled = true), 700);
			} catch {
				settled = true;
			}
		}, 60);
		return () => {
			gone = true;
			clearTimeout(wait);
			scene?.stop();
		};
	});

	$effect(() => {
		scene?.show(still, !!from).catch(() => undefined);
	});
</script>

<div class="spot" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : 'true'}>
	<div class="still" class:is-over={scene}>
		<div class="window"><img src="/cards/{still}-bg.webp" alt="" /><img src="/cards/{still}-char.webp" alt="" /></div>
		<img class="print" src="/cards/{still}-frame.webp" alt="" />
	</div>
	<canvas bind:this={canvas} class:is-on={scene} class:is-held={hold}></canvas>
</div>

<style>
	.spot { position: relative; width: 100%; height: 100%; }
	.still { position: absolute; top: 10%; left: 50%; height: 80%; aspect-ratio: 63 / 88; border-radius: 5.2% / 3.7%; overflow: hidden; transform: translateX(-50%); }
	.still.is-over { visibility: hidden; }
	.window { position: absolute; left: 7.59%; top: 14.16%; width: 84.87%; height: 66.32%; overflow: hidden; }
	.window img { position: absolute; inset: -3.76%; width: 107.52%; max-width: none; height: 107.52%; }
	.print { position: absolute; inset: 0; width: 100%; height: 100%; }
	canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; opacity: 0; pointer-events: none; }
	canvas.is-on { opacity: 1; }
	canvas.is-on.is-held { pointer-events: auto; cursor: grab; touch-action: pan-y; }
	canvas.is-held:active { cursor: grabbing; }
</style>
