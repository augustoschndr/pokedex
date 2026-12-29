<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import NextUp from '$lib/components/NextUp.svelte';
	import PageHead from '$lib/components/PageHead.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import Won from '$lib/components/Won.svelte';
	import { NEXT_STEPS, POST_XP, SPOKEN } from '$lib/learn/course';
	import { scriptReader } from '$lib/script-reader';

	let { data } = $props();
	let copied = $state<string | null>(null);

	let won = $state<string | null>(null);
	let sent = $state(false);

	// The log moved to Posted; an old link to it still arrives here.
	onMount(() => {
		if (location.hash === '#posted') void goto('/published', { replaceState: true });
	});

	async function copy(id: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = id;
		} catch {
			copied = null;
		}
	}
</script>

<svelte:head><title>Content bank · Pokedex</title></svelte:head>

<main>
	<PageHead n="04" text="{data.pieces.length} ready" />
	<Segments tab="/roadmap" at="/learn/bank" />
	<h1>Bank <span class="soft">written and waiting to go out</span></h1>
	{#if sent}<NextUp />{/if}
	{#if data.due}
		<a class="row due" href="/roadmap/{data.due.id}"><div class="row-main"><p class="row-title">{data.due.title}</p><p class="row-sub">From the Roadmap, ready to post today</p></div><span class="row-end is-hot">Open</span></a>
	{/if}
	{#if data.pieces.length === 0 && data.due}
		<p class="lede" style="margin-top: 24px">Pieces you write in Learn land here too.</p>
	{:else if data.pieces.length === 0}
		<p class="lede" style="margin-top: 12px">Nothing waiting. Run any format on the trail again and the new piece lands here.</p>
	{:else}
		<p class="lede" style="margin-top: 12px">Everything you wrote, assembled. Post it for real, then mark it here: +{POST_XP} XP, the biggest win in the game.</p>
		<div class="stack card-grid" style="margin-top: 24px">
			{#each data.pieces as piece (piece.id)}
				<article class="card">
					<p class="guide-title">{piece.title}</p>
					<p class="small muted" style="margin-top: 2px">{piece.format} · modeled on {piece.model}</p>
					<p class="small" style="margin-top: 4px">{piece.where}</p>
					<pre class="bank-text">{piece.text}</pre>
					<div class="bank-actions">
						{#if SPOKEN.includes(piece.kind)}<button class="chip" onclick={() => scriptReader.set({ title: piece.title, text: piece.text })}>Teleprompter</button>{/if}
						<button class="chip" onclick={() => copy(piece.id, piece.text)}>{copied === piece.id ? 'Copied' : 'Copy'}</button>
						<a class="chip" href="/learn/{piece.id}">Edit</a>
					</div>
					<p class="tag next-tag">From draft to posted</p>
					<ol class="next">
						{#each NEXT_STEPS[piece.kind] as line}<li>{line}</li>{/each}
					</ol>
						<form
							method="POST"
							action="?/posted"
							use:enhance={() => async ({ update, result }) => {
								await update();
								if (result.type === 'success') {
									won = piece.title;
									sent = true;
								}
							}}
						>
							<input type="hidden" name="id" value={piece.id} />
							<button class="pill-btn posted-btn"><span>I posted it · +{POST_XP} XP</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
						</form>
				</article>
			{/each}
		</div>
	{/if}

</main>

{#if won}<Won tag="+{POST_XP} XP" sub={won} onclose={() => (won = null)}>Posted for <em class="serif">real</em></Won>{/if}

<style>
	.bank-text {
		margin: 12px 0 0;
		font-family: var(--font);
		font-size: 14px;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 220px;
		overflow-y: auto;
	}
	.due { margin-top: 16px; border-top: 1px solid var(--line); }
	.bank-actions { display: flex; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
	.next-tag { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
	.next { margin-top: 8px; padding-left: 20px; font-size: 14px; line-height: 1.5; color: var(--ink-soft); }
	.posted-btn { margin-top: 16px; }
	.bank-actions .chip { text-decoration: none; border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
</style>
