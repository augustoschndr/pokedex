<script lang="ts">
	import Wheel from '$lib/components/Wheel.svelte';
	import { LIMITS, type Brought } from '$lib/learn/results';

	/** The wheels, in a sheet from the bottom. Nothing changes until Done. */
	let { fields, values, at, ondone, onclose }: { fields: { key: keyof Brought; label: string }[]; values: Brought; /** The wheel you tapped. */ at: keyof Brought; ondone: (values: Brought) => void; onclose: () => void } = $props();

	// svelte-ignore state_referenced_locally
	let draft = $state<Brought>({ ...values });
	let sheet: HTMLDialogElement;
	let leaving = $state(false);

	function leave() {
		if (leaving) return;
		leaving = true;
		// With Reduce Motion it fades where your finger left it.
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!still) sheet.style.transform = '';
		setTimeout(onclose, still ? 150 : 320);
	}

	function open(el: HTMLDialogElement) {
		sheet = el;
		el.showModal();
		el.querySelector<HTMLElement>(`[data-key="${at}"] [role]`)?.focus({ preventScroll: true });
		// The app underneath listens for swipes between tabs and from the edge. Those are not for it while this is open.
		const keep = (event: Event) => event.stopPropagation();
		el.addEventListener('pointerdown', keep);
		el.addEventListener(
			'touchstart',
			(event) => {
				event.stopPropagation();
				// Keeps the phone's own swipe back from the edge from leaving the page with the numbers half picked.
				if (event.touches[0]?.clientX <= 20 && !(event.target as Element).closest('button')) event.preventDefault();
			},
			{ passive: false }
		);
		return () => el.close();
	}

	/** Pulls the sheet down by its top bar: past a third, or with a flick, it closes. */
	function pull(bar: HTMLElement) {
		let from: number | null = null;
		let y = 0;
		let last = 0;
		let speed = 0;
		const down = (event: PointerEvent) => {
			if (event.button !== 0 || leaving || (event.target as Element).closest('button')) return;
			from = event.clientY;
			y = speed = 0;
			last = event.timeStamp;
			bar.setPointerCapture(event.pointerId);
			sheet.style.transition = 'none';
		};
		const move = (event: PointerEvent) => {
			if (from === null) return;
			const to = event.clientY - from;
			speed = (to - y) / Math.max(1, event.timeStamp - last);
			last = event.timeStamp;
			y = to;
			sheet.style.transform = `translateY(${y > 0 ? y : y * 0.15}px)`;
		};
		const up = (event: PointerEvent) => {
			if (from === null) return;
			from = null;
			sheet.style.transition = '';
			const flick = event.timeStamp - last > 50 ? 0 : speed;
			if (event.type === 'pointerup' && flick > -0.2 && (y > sheet.offsetHeight / 3 || flick > 0.5)) leave();
			else sheet.style.transform = '';
		};
		bar.addEventListener('pointerdown', down);
		bar.addEventListener('pointermove', move);
		bar.addEventListener('pointerup', up);
		bar.addEventListener('pointercancel', up);
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	class="sheet"
	class:leaving
	aria-labelledby="result-sheet"
	oncancel={(event) => { event.preventDefault(); leave(); }}
	onclick={(event) => event.target === event.currentTarget && leave()}
	{@attach open}
>
	<div class="inside">
		<div class="top" {@attach pull}>
			<span class="grab" aria-hidden="true"></span>
			<button type="button" onclick={leave}>Cancel</button>
			<h2 id="result-sheet">What it brought</h2>
			<button type="button" class="done" onclick={() => { ondone($state.snapshot(draft)); leave(); }}>Done</button>
		</div>
		<div class="labels" aria-hidden="true">{#each fields as field (field.key)}<span>{field.label}</span>{/each}</div>
		<div class="wheels">
			{#each fields as field (field.key)}
				<div data-key={field.key}><Wheel bind:value={draft[field.key]} max={LIMITS[field.key]} label={field.label} /></div>
			{/each}
		</div>
	</div>
</dialog>

<style>
	.sheet { position: fixed; inset: auto 0 0; width: 100%; max-width: 480px; max-height: none; margin: 0 auto; padding: 0; border: 0; border-radius: 24px 24px 0 0; background: var(--card); color: var(--ink); box-shadow: var(--shadow); overflow: visible; transition: transform 420ms cubic-bezier(0.32, 0.72, 0, 1); }
	/* Pulled up past its top, it must not lift off the bottom of the screen. */
	.sheet::after { content: ''; position: absolute; top: 100%; left: 0; right: 0; height: 60px; background: inherit; }
	.sheet::backdrop { background: rgb(0 0 0 / 0.4); transition: opacity 300ms; }
	@starting-style { .sheet { transform: translateY(100%); } .sheet::backdrop { opacity: 0; } }
	.sheet.leaving { transform: translateY(100%); transition-duration: 320ms; }
	.sheet.leaving::backdrop { opacity: 0; }
	.inside { padding: 0 16px calc(24px + var(--sab)); }
	.top { position: relative; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding-top: 16px; touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; }
	.grab { position: absolute; top: 6px; left: 50%; width: 36px; height: 5px; margin-left: -18px; border-radius: 5px; background: var(--ink); opacity: 0.18; }
	.top h2 { margin: 0; font-family: var(--font); font-size: 17px; font-weight: 600; letter-spacing: 0; text-transform: none; color: var(--ink); }
	.top button { justify-self: start; min-width: 44px; min-height: 48px; padding: 0 4px; border: 0; background: none; color: var(--ink-soft); font: inherit; font-size: 17px; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
	.top .done { justify-self: end; color: var(--accent); font-weight: 600; }
	.top button:active { opacity: 0.5; }
	.labels, .wheels { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.labels { margin-top: 12px; font-size: 13px; font-weight: 500; text-align: center; color: var(--muted); }
	.wheels { position: relative; }
	/* The one band across all three, as in the iPhone's timer. */
	.wheels::before { content: ''; position: absolute; inset: 88px 0; border-radius: 10px; background: var(--fill); }
	.wheels > div { position: relative; }
	@media (min-width: 744px) {
		.sheet { inset: 0; margin: auto; height: fit-content; border-radius: 24px; }
		.sheet::after, .grab { display: none; }
		.sheet.leaving { transform: translateY(16px); opacity: 0; }
		.sheet { transition: transform 200ms var(--ease), opacity 200ms; }
		@starting-style { .sheet { transform: translateY(16px); opacity: 0; } }
	}
	@media (prefers-reduced-motion: reduce) {
		.sheet, .sheet.leaving { transition: opacity 150ms; }
		.sheet.leaving { transform: none; opacity: 0; }
		@starting-style { .sheet { transform: none; opacity: 0; } }
	}
</style>
