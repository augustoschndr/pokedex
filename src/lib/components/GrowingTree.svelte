<script lang="ts">
	import { onMount } from 'svelte';
	import { treeShape } from '$lib/learn/tree';

	// The approved tree in three layers (medal, trunk, crown). They only move and scale, so it costs no 3D on Today.
	// It moves with Reduce Motion on too: Baltha asked for that.
	let { points, won, day }: { points: number; won: boolean; day: string } = $props();

	// svelte-ignore state_referenced_locally
	let shown = $state({ points, won });
	/** False until the start is in place, so the first drawing doesn't move. */
	let live = $state(false);
	let inView = $state(false);
	let burst = $state(0);
	let box: HTMLElement, plant: HTMLElement;

	const shape = $derived(treeShape(shown.points, shown.won));
	const KEY = 'pokedex-tree';

	onMount(() => {
		// Start from what you saw last, so points earned elsewhere (a quest, the journal) grow when you come back.
		let last = { day: '', points: 0, won: false };
		try { last = { ...last, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* starts from the earth */ }
		if (last.day !== day) last = { day, points: 0, won: false };
		if (last.points < points || (won && !last.won)) shown = { points: last.points, won: last.won };
		let seen = false, open = false;
		// It grows in front of you: on screen, above the menu, with the opening gone.
		const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (open) inView = seen; }, { threshold: 0.4, rootMargin: matchMedia('(min-width: 744px)').matches ? '0px' : '0px 0px -88px 0px' });
		sight.observe(box);
		const wait = setInterval(() => {
			live = true;
			open = !document.getElementById('boot');
			if (!open) return;
			inView = seen;
			clearInterval(wait);
		}, 120);
		return () => { clearInterval(wait); sight.disconnect(); };
	});

	$effect(() => {
		if (!inView) return;
		try { localStorage.setItem(KEY, JSON.stringify({ day, points, won })); } catch { /* it grows again next time */ }
		if (shown.points === points && shown.won === won) return;
		const grew = points > shown.points || (won && !shown.won);
		const wins = won && !shown.won;
		shown = { points, won };
		if (!grew) return;
		if (wins) burst++;
		const by = wins ? 1.8 : 1;
		plant.animate(
			[
				// No first frame: a second tick carries on from where the last one was.
				{ transform: `scale(${1 + 0.05 * by}, ${1 - 0.05 * by})`, offset: 0.22 },
				{ transform: `scale(${1 - 0.03 * by}, ${1 + 0.05 * by})`, offset: 0.52 },
				{ transform: `scale(${1 + 0.012 * by}, ${1 - 0.015 * by})`, offset: 0.78 },
				{ transform: 'scale(1)' }
			],
			{ duration: wins ? 900 : 620, easing: 'ease-in-out' }
		);
	});

	const PUFFS = [[-17, 5], [17, 6], [3, -11]];
	/** Where each leaf flies, in % of the picture, and how it lies. */
	const LEAVES = [[-46, -8, -200], [-34, -30, 160], [-14, -40, -120], [10, -42, 180], [32, -28, -160], [47, -6, 220], [-40, 22, 140], [40, 24, -180]];
</script>

<span class="tree" class:is-live={live} class:is-won={shown.won} aria-hidden="true" bind:this={box}>
	<img class="base" src="/cards/tree-base.webp" alt="" />
	<span class="plant" bind:this={plant}>
		<svg class="sprout" class:is-off={!shape.sprout.on} viewBox="0 0 100 100" style:transform="scale({shape.sprout.on ? shape.sprout.scale : 0.5})">
			<path d="M50 84C50.6 79 50 75 50 70" fill="none" stroke="#7a9a3c" stroke-width="2.6" stroke-linecap="round" />
			<path d="M50 71C45 72 36 69 34 60C43 58 50 63 50 71Z" fill="#76a63f" />
			<path d="M50 71C53 64 60 58 69 61C67 69 58 73 50 71Z" fill="#8bbb4b" />
		</svg>
		<img class="trunk" class:is-off={!shape.trunk.on} src="/cards/tree-trunk.webp" alt="" style:transform="scale({shape.trunk.x}, {shape.trunk.y})" />
		<span class="crown" class:is-off={!shape.crown.on} style:transform="translateY({shape.crown.drop}%) scale({shape.crown.scale})">
			{#each shape.puffs as grown, i}<img class="puff" class:is-off={!grown} src="/cards/tree-crown.webp" alt="" style:transform="translate({PUFFS[i][0]}%, {PUFFS[i][1]}%) scale({0.3 + grown * 0.28})" />{/each}
			<img src="/cards/tree-crown.webp" alt="" style:transform="scale({shape.crown.middle})" />
		</span>
	</span>
	{#key burst}{#if burst}
		{#each LEAVES as [x, y, turn], i}<i class="leaf" style="--x: {x}%; --y: {y}%; animation-delay: {i * 30}ms"><svg viewBox="0 0 12 12" style:transform="rotate({turn}deg)"><path d="M1 11C0 5 4 1 11 1C11 8 7 12 1 11Z" fill={i % 2 ? '#8bbb4b' : '#5f9237'} /></svg></i>{/each}
	{/if}{/key}
</span>

<style>
	.tree { position: relative; flex: none; display: block; width: clamp(104px, 32vw, 128px); aspect-ratio: 1; margin: -10px 0 -6px -12px; }
	.tree img, .sprout, .plant, .crown { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
	.plant, .trunk, .sprout { transform-origin: 50% 83%; }
	.crown, .crown img { transform-origin: 50% 51%; }
	/* The medal turns to gold when the tree is yours. */
	.base { filter: grayscale(1) brightness(1.08) opacity(0.75); }
	.is-won .base { filter: none; }
	.is-off { opacity: 0; }
	/* easeOutBack: it goes a little past its size and settles. */
	.is-live :is(.trunk, .crown, .crown img, .sprout) { transition: transform 700ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 260ms var(--ease); }
	.is-live .base { transition: filter 600ms var(--ease); }
	.leaf { position: absolute; inset: 0; pointer-events: none; opacity: 0; animation: fly 1300ms var(--ease) both; }
	.leaf svg { position: absolute; left: 47%; top: 38%; width: 8%; height: 8%; }
	@keyframes fly {
		0% { opacity: 0; transform: translate(0, 0); }
		12% { opacity: 1; }
		55% { opacity: 1; transform: translate(var(--x), var(--y)); }
		100% { opacity: 0; transform: translate(calc(var(--x) * 1.15), calc(var(--y) + 26%)); }
	}
	@media (min-width: 744px) { .tree { width: 144px; } }
</style>
