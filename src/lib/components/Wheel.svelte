<script lang="ts">
	/** One column of an iOS picker. The scrolling, its momentum and the snap are the phone's own; this only bends the rows into a drum. */
	let { value = $bindable(), max, label }: { value: number; max: number; label: string } = $props();

	const ROW = 40;
	let typed = '';
	let typedAt = 0;

	function drum(el: HTMLElement) {
		const rows = el.children;
		let shown: HTMLElement[] = [];
		const bend = () => {
			const at = el.scrollTop / ROW;
			const middle = Math.round(at);
			for (const row of shown) row.style.cssText = '';
			shown = [];
			for (let i = Math.max(0, middle - 4); i <= Math.min(max, middle + 4); i++) {
				const row = rows[i].firstElementChild as HTMLElement; // Not the row: the snap measures that one.
				const turn = (i - at) * 20;
				// Rows sit on a circle, so the outer ones move in towards the middle as they tilt away.
				const lift = 115 * Math.sin((turn * Math.PI) / 180) - (i - at) * ROW;
				row.style.transform = `translateY(${lift}px) rotateX(${-turn}deg)`;
				row.style.opacity = String(Math.max(0, 1 - Math.abs(i - at) * 0.27));
				shown.push(row);
			}
			value = Math.min(max, Math.max(0, middle));
		};
		// The sheet has to be open before there is anything to scroll.
		queueMicrotask(() => {
			el.scrollTop = value * ROW;
			bend();
			el.addEventListener('scroll', bend, { passive: true });
		});
		return () => el.removeEventListener('scroll', bend);
	}

	function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		// From the wheel itself: with fast presses `value` is still a frame behind.
		const at = Math.round(event.currentTarget.scrollTop / ROW);
		const step: Record<string, number> = { ArrowUp: at + 1, ArrowDown: at - 1, PageUp: at + 10, PageDown: at - 10, Home: 0, End: max };
		let next = step[event.key];
		if (/^\d$/.test(event.key)) {
			typed = event.timeStamp - typedAt < 1000 ? typed + event.key : event.key;
			typedAt = event.timeStamp;
			next = Number(typed);
		}
		if (next === undefined) return;
		event.preventDefault();
		event.currentTarget.scrollTop = Math.min(max, Math.max(0, next)) * ROW;
	}

	/** A tap on a row above or below brings it to the middle, as on the phone. */
	function onclick(event: MouseEvent & { currentTarget: HTMLElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		const by = Math.round((event.clientY - box.top - box.height / 2) / ROW);
		if (by) event.currentTarget.scrollTo({ top: (value + by) * ROW, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
	}
</script>

<div class="wheel" role="spinbutton" tabindex="0" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} {onkeydown} {onclick} {@attach drum}>
	{#each { length: max + 1 }, n}<div class="n" aria-hidden="true"><span>{n}</span></div>{/each}
</div>

<style>
	/* Five rows and a little of the next: 40 px each, the same as ROW. */
	.wheel { height: 216px; padding: 88px 0; overflow-y: scroll; overscroll-behavior: contain; scroll-snap-type: y mandatory; touch-action: pan-y; cursor: ns-resize; outline: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
	.n { height: 40px; scroll-snap-align: center; font-size: 24px; line-height: 40px; text-align: center; font-variant-numeric: tabular-nums; }
	.n span { display: block; }
	.wheel:focus-visible { border-radius: 14px; box-shadow: inset 0 0 0 2px var(--accent); }
</style>
