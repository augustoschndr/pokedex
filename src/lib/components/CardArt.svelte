<script lang="ts">
	import { onMount } from 'svelte';

	// The still card is three stacked pictures, there with the page. The 3D uses the same three files, so it costs no
	// second download, and it takes over when it is ready. If it can't, the still card stays.
	// It moves with Reduce Motion on too: Baltha asked for that.
	let { id, down = false, onup, hold = false, label = '' }: { id: string; /** Lies face down first, then turns over by itself. */ down?: boolean; /** It starts to turn over. */ onup?: () => void; /** Can be dragged and flipped. */ hold?: boolean; label?: string } = $props();

	let canvas: HTMLCanvasElement;
	let scene = $state.raw<Awaited<ReturnType<typeof import('$lib/cards3d').mountCard>> | null>(null);
	let settled = $state(false);
	let lost = $state(false);
	const on = $derived(scene && !lost);
	const covered = $derived(down && !settled);

	onMount(() => {
		let gone = false, asked = 0;
		// iOS can take the drawing away from an app in the background. The still card fills in until it is back.
		canvas.addEventListener('webglcontextlost', () => (lost = true));
		canvas.addEventListener('webglcontextrestored', () => (lost = false));
		// The card turns over in front of you: once the splash is gone and the 3D is there, or after a short wait without it.
		const turn = setInterval(() => {
			if (!down) return clearInterval(turn);
			if (document.getElementById('boot')) return;
			asked += 100;
			if (asked < (scene ? 700 : 2500)) return;
			settled = true;
			clearInterval(turn);
			scene?.uncover();
			onup?.();
		}, 100);
		// After the first paint, so the page is never held up.
		const wait = setTimeout(async () => {
			try {
				const { mountCard } = await import('$lib/cards3d');
				if (gone) return;
				const made = await mountCard(canvas, id, covered);
				if (gone) return made.stop();
				if (!covered) made.uncover(true); // it loaded slower than the wait, and the still card is already up
				scene = made;
			} catch {
				// The still card stays.
			}
		}, 60);
		return () => {
			gone = true;
			clearTimeout(wait);
			clearInterval(turn);
			scene?.stop();
		};
	});

	$effect(() => {
		// A picture that doesn't load gives way to the still card, which shows the right one.
		scene?.show(id).catch(() => { scene?.stop(); scene = null; });
	});
</script>

<div class="spot" role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : 'true'}>
	<div class="still" class:is-over={on} class:is-down={covered}>
		<div class="window"><img src="/cards/{id}-bg.webp" alt="" /><img src="/cards/{id}-char.webp" alt="" /></div>
		<img class="print" src="/cards/{id}-frame.webp" alt="" />
		{#if down}<img class="back" class:is-off={settled} src="/cards/back.webp" alt="" />{/if}
	</div>
	<canvas bind:this={canvas} class:is-on={on} class:is-held={hold}></canvas>
</div>

<style>
	.spot { position: relative; width: 100%; height: 100%; }
	.still { position: absolute; top: 10%; left: 50%; height: 80%; aspect-ratio: 63 / 88; border-radius: 5.2% / 3.7%; overflow: hidden; transform: translateX(-50%); }
	.still.is-over { visibility: hidden; }
	.window { position: absolute; left: 7.59%; top: 14.16%; width: 84.87%; height: 66.32%; overflow: hidden; }
	.window img { position: absolute; inset: -3.76%; width: 107.52%; max-width: none; height: 107.52%; }
	.print { position: absolute; inset: 0; width: 100%; height: 100%; }
	/* The face stays hidden even if it loads before the back does. */
	.is-down :is(.window, .print) { visibility: hidden; }
	.back { position: absolute; inset: 0; width: 100%; height: 100%; transition: opacity 400ms var(--ease); }
	.back.is-off { opacity: 0; }
	canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; opacity: 0; pointer-events: none; }
	canvas.is-on { opacity: 1; }
	canvas.is-on.is-held { pointer-events: auto; cursor: grab; touch-action: pan-y; }
	canvas.is-held:active { cursor: grabbing; }
</style>
