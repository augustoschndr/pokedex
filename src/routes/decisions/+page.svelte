<script lang="ts">
	import { untrack } from 'svelte';
	import DecisionCard from '$lib/components/DecisionCard.svelte';
	import NextUp from '$lib/components/NextUp.svelte';
	import PageHead from '$lib/components/PageHead.svelte';
	import Segments from '$lib/components/Segments.svelte';

	let { data } = $props();
	// One question at a time. The one you are on stays while the list behind it gets shorter.
	let at = $state(0);
	let answered = $state(false);
	const waiting = $derived(data.decisions.filter((d) => d.status === 'pending'));
	const settled = $derived(data.decisions.filter((d) => d.status !== 'pending'));
	const index = $derived(waiting.length ? at % waiting.length : 0);
	const now = $derived(waiting[index]);
	const rest = $derived(waiting.filter((d) => d !== now));

	function done() {
		answered = true;
		at = index;
	}
</script>

<svelte:head><title>Decide · Pokedex</title></svelte:head>

<main>
	<PageHead n="03" text={waiting.length ? `${index + 1} of ${waiting.length}` : settled.length ? 'All answered' : 'Nothing yet'} />
	<Segments tab="/you" at="/decisions" />
	<h1>Decide <span class="soft">{waiting.length ? 'one at a time' : 'nothing is waiting on you'}</span></h1>

	{#if now}
		<div class="split">
			<div class="now">
				{#key now.id}
					<!-- The answered card is gone, so the next one takes the focus. -->
					<div class="asked" tabindex="-1" {@attach (el) => { if (untrack(() => answered || at > 0)) el.focus({ preventScroll: true }); }}><DecisionCard item={now} onanswer={done} /></div>
				{/key}
				{#if rest.length}<button class="text-btn" type="button" onclick={() => (at = index + 1)}>Skip for now</button>{/if}
			</div>
			{#if rest.length}
				<section class="section">
					<h2>Also waiting</h2>
					<div class="rows">
						{#each rest as item (item.id)}
							<button class="row" type="button" onclick={(event) => { at = waiting.indexOf(item); event.currentTarget.closest('.pane')?.scrollTo({ top: 0, behavior: 'smooth' }); }}>
								<span class="row-main row-title">{item.title}</span>
								<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
							</button>
						{/each}
					</div>
				</section>
			{/if}
		</div>
	{:else if answered}
		<NextUp />
	{:else if !settled.length}
		<p class="lede" style="margin-top: 16px">When Claude needs a yes or a no from you, the question waits here.</p>
	{/if}

	{#if settled.length}
		<details class="fold-done" open={!waiting.length && !answered}>
			<summary>Answered · {settled.length}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
			<div class="decide-grid">
				{#each settled as item (item.id)}<DecisionCard {item} />{/each}
			</div>
		</details>
	{/if}
</main>

<style>
	.now { margin-top: 24px; }
	.now .text-btn { width: 100%; min-height: 44px; margin-top: 8px; }
	.asked { outline: 0; animation: asked 240ms var(--ease); }
	@keyframes asked { from { opacity: 0; translate: 16px 0; } }
	button.row:active { opacity: 0.55; }
	button.row { touch-action: manipulation; transition: opacity 110ms var(--ease); width: 100%; border-width: 0 0 1px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
	.fold-done { margin-top: 32px; }
	.decide-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 12px; align-items: start; margin-top: 12px; }
	@media (min-width: 1000px) {
		.split { display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); gap: 40px; align-items: start; margin-top: 24px; }
		.split > :global(*) { margin-top: 0; }
		.split > :only-child { grid-column: 1 / -1; max-width: 640px; }
	}
</style>
