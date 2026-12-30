<script lang="ts">
	import { onMount } from 'svelte';
	import { ARTS, beltAsk, cardId, LOOKS, type Belt, type BeltView } from '$lib/learn/belt';
	import STAGES from '$lib/learn/stages.json';
	import Burst from './Burst.svelte';
	import CardArt from './CardArt.svelte';
	import Shut from './Shut.svelte';

	// The day a card is won: it lies face down in the middle of the screen, turns over, and then its lock opens on him.
	let { won, belt, onclose, onvisit }: { won: Belt; belt: BeltView; onclose: () => void; onvisit: () => void } = $props();

	const WORLD = '/avatar/turkey';
	const art = $derived(ARTS[won.art]);
	let canvas = $state<HTMLCanvasElement>();
	/** The card has turned over. */
	let up = $state(false);
	/** The window is on screen, and then its lock is open. */
	let window_ = $state(false);
	let open = $state(false);
	let him = $state.raw<Awaited<ReturnType<typeof import('$lib/avatar3d').mountAvatar>> | null>(null);
	let lost = $state(false);
	let coming: Promise<void> | undefined;
	let gone = false, late = false;
	const later: ReturnType<typeof setTimeout>[] = [];

	/** The moving picture of him loads once the card lies still, so its turn never stutters. Without it the still picture is shown. */
	function fetchHim() {
		return (coming ??= (async () => {
			try {
				const { mountAvatar } = await import('$lib/avatar3d');
				if (gone || !canvas) return;
				const made = await mountAvatar(canvas, WORLD, () => ({ top: 0, foot: 0 }), () => undefined);
				if (gone || late) return made.stop();
				made.wear(won.color, true);
				him = made;
			} catch {
				// The still one stays.
			}
		})());
	}
	function turned() {
		later.push(setTimeout(() => (up = true), 1300), setTimeout(fetchHim, 2600));
	}
	async function unlock() {
		if (!up || window_) return;
		window_ = true;
		// A slow connection gets the still picture instead of a long wait in front of a closed lock.
		await Promise.race([fetchHim(), new Promise((ok) => later.push(setTimeout(ok, 4000)))]);
		if (gone) return;
		late = !him;
		him?.start();
		later.push(setTimeout(() => (open = true), 350), setTimeout(() => him?.play('Ties his belt'), 1500));
	}

	onMount(() => () => {
		gone = true;
		later.forEach(clearTimeout);
		him?.stop();
	});

	/** After the splash, which would be under it. */
	const show = (el: HTMLDialogElement) => {
		const wait = setInterval(() => {
			if (document.getElementById('boot')) return;
			clearInterval(wait);
			el.showModal();
			el.focus(); // not the Close button, which would look pressed
		}, 50);
		return () => clearInterval(wait);
	};
	// Drawn only once it really runs: a lost drawing gives its place back to the still picture.
	const watch = (el: HTMLCanvasElement) => {
		el.addEventListener('webglcontextlost', () => (lost = true));
		el.addEventListener('webglcontextrestored', () => (lost = false));
	};
	const drawn = $derived(him && !lost);
	const ready = $derived(open || (up && !window_));
</script>

<dialog tabindex="-1" aria-label="You won a new card" oncancel={(e) => { e.preventDefault(); onclose(); }} {@attach show}>
	<div class="stand">
		{#if !window_}<div class="won-card"><CardArt id={cardId(won)} down onup={turned} /></div>{/if}
		<div class="him" class:is-on={window_} class:is-open={open}>
			<canvas bind:this={canvas} class:is-drawn={drawn} aria-hidden="true" {@attach watch}></canvas>
			{#if !drawn}<img src="{WORLD}-still.webp?v=2" alt="" />{/if}
			<div class="shut"><Shut {open} /></div>
		</div>
		{#if up && !window_}<Burst />{/if}
	</div>
	<div class="words" class:is-on={ready} aria-live="polite">
		{#if ready}
			<p class="tag">{open ? 'Avatar unlocked' : 'New card'}</p>
			<h2>{won.name} <span class="soft">{open ? art.from : STAGES[won.art][won.step][0].toLowerCase()}</span></h2>
			<p class="small muted">
				{#if open}{won.rank < LOOKS ? 'This is you now. Step inside and look around.' : `He wears the ${won.name.toLowerCase()} from today. His new look is on the way.`}
				{:else if won.black}{art.name}, {art.from}. {art.lesson}
				{:else}{beltAsk(belt)}{/if}
			</p>
		{/if}
	</div>
	<div class="do">
		<!-- One button all along, so the keyboard keeps its place. -->
		<button class="go" class:is-off={!up} aria-disabled={!open && window_} onclick={() => (open ? onvisit() : unlock())}>{open ? 'See him on your page' : window_ ? 'Opening' : 'Unlock your Avatar'}</button>
		<button class="close" onclick={onclose}>Close</button>
	</div>
</dialog>

<style>
	dialog { position: fixed; inset: 0; width: 100%; max-width: none; height: 100dvh; max-height: none; padding: calc(16px + var(--sat)) 16px calc(16px + env(safe-area-inset-bottom, 0px)); border: 0; background: var(--bg); color: var(--ink); overflow: hidden auto; }
	dialog[open] { display: flex; flex-direction: column; align-items: center; justify-content: center; opacity: 1; transition: opacity 200ms var(--ease); }
	@starting-style { dialog[open] { opacity: 0; } }
	.stand { position: relative; flex: 0 1 560px; width: min(100%, 480px); min-height: 240px; }
	.won-card, .him, canvas, .him img, .shut { position: absolute; inset: 0; width: 100%; height: 100%; }
	.won-card { animation: rise 420ms var(--ease) both; }
	@keyframes rise { from { opacity: 0; transform: translateY(40px) scale(0.94); } }
	.him { visibility: hidden; opacity: 0; transition: opacity 200ms var(--ease); }
	.him.is-on { visibility: visible; opacity: 1; }
	/* His head and feet reach out of the window, so he comes with the opening and not before it. */
	canvas, .him img { opacity: 0; transition: opacity 260ms 420ms var(--ease); }
	.him img { object-fit: contain; }
	.is-open :is(canvas.is-drawn, img) { opacity: 1; }
	.words { min-height: 118px; padding: 0 8px; text-align: center; }
	.words p { text-wrap: balance; }
	.words > :global(*) { animation: say 300ms var(--ease) both; }
	@keyframes say { from { opacity: 0; transform: translateY(8px); } }
	h2 { margin: 6px 0; font-size: clamp(28px, 8vw, 36px); font-weight: 600; line-height: 1.1; text-wrap: balance; }
	.soft { font-weight: 400; }
	.do { display: grid; gap: 4px; width: min(100%, 360px); margin-top: 12px; }
	button { min-height: 48px; border: 0; border-radius: 99px; font-weight: 600; touch-action: manipulation; transition: transform 140ms var(--ease), opacity 200ms var(--ease); }
	.go { background: #f0b840; color: #171513; }
	.go[aria-disabled='true'] { opacity: 0.55; }
	.go.is-off { visibility: hidden; opacity: 0; }
	.close { background: none; color: var(--ink-soft); }
	button:active { transform: scale(0.97); }
	dialog:focus { outline: none; }
	button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
</style>
