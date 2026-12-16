<script lang="ts">
	import { scriptReader } from '$lib/script-reader';

	let { data } = $props();
	let copied = $state<string | null>(null);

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

<main class="step">
	<a class="back-btn" href="/learn">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Learn
	</a>
	<h1 style="margin-top: 12px">Content bank</h1>
	{#if data.pieces.length === 0}
		<p class="lede" style="margin-top: 8px">Finish a quest and its post lands here, ready for the Teleprompter.</p>
	{:else}
		<p class="lede" style="margin-top: 8px">Everything you wrote, assembled. Replay a quest to edit it.</p>
		<div class="stack" style="margin-top: 20px">
			{#each data.pieces as piece (piece.id)}
				<article class="card">
					<p class="guide-title">{piece.title}</p>
					<p class="small muted" style="margin-top: 2px">{piece.format} · modeled on {piece.model}</p>
					<pre class="bank-text">{piece.text}</pre>
					<div class="bank-actions">
						<button class="chip" onclick={() => scriptReader.set({ title: piece.title, text: piece.text })}>Teleprompter</button>
						<button class="chip" onclick={() => copy(piece.id, piece.text)}>{copied === piece.id ? 'Copied' : 'Copy'}</button>
						<a class="chip" href="/learn/{piece.id}">Edit</a>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</main>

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
	.bank-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
	.bank-actions .chip { text-decoration: none; border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
</style>
