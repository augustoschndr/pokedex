<script lang="ts">
	import { enhance } from '$app/forms';
	import { POST_XP } from '$lib/learn/course';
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
		<p class="lede" style="margin-top: 8px">Everything you wrote, assembled. Post it for real, then mark it here: +{POST_XP} XP, the biggest win in the game.</p>
		<div class="stack" style="margin-top: 20px">
			{#each data.pieces as piece (piece.id)}
				<article class="card">
					<div class="bank-head">
						<p class="guide-title">{piece.title}</p>
						{#if piece.posted}<span class="badge">Posted</span>{/if}
					</div>
					<p class="small muted" style="margin-top: 2px">{piece.format} · modeled on {piece.model}</p>
					<pre class="bank-text">{piece.text}</pre>
					<div class="bank-actions">
						<button class="chip" onclick={() => scriptReader.set({ title: piece.title, text: piece.text })}>Teleprompter</button>
						<button class="chip" onclick={() => copy(piece.id, piece.text)}>{copied === piece.id ? 'Copied' : 'Copy'}</button>
						<a class="chip" href="/learn/{piece.id}">Edit</a>
					</div>
					{#if !piece.posted}
						<form method="POST" action="?/posted" use:enhance>
							<input type="hidden" name="id" value={piece.id} />
							<button class="posted-btn">I posted it · +{POST_XP} XP</button>
						</form>
					{/if}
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
	.bank-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.badge { padding: 3px 10px; border-radius: 999px; background: #7931ff; color: #fff; font-size: 12px; font-weight: 700; }
	.posted-btn {
		width: 100%;
		height: 48px;
		margin-top: 12px;
		border: 0;
		border-radius: 14px;
		background: #7931ff;
		border-bottom: 4px solid #5219c4;
		color: #fff;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.posted-btn:active { transform: translateY(3px); border-bottom-width: 1px; }
	.bank-actions .chip { text-decoration: none; border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
</style>
