<script lang="ts">
	import { enhance } from '$app/forms';
	import ResultForm from '$lib/components/ResultForm.svelte';
	import Won from '$lib/components/Won.svelte';
	import { broughtLine } from '$lib/learn/results';
	import { NEXT_STEPS, POST_XP, SPOKEN } from '$lib/learn/course';
	import { scriptReader } from '$lib/script-reader';

	let { data } = $props();
	let copied = $state<string | null>(null);

	let won = $state<string | null>(null);

	const day = (iso: string) =>
		new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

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

<main class="step is-wide">
	<a class="back-btn" href="/learn" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Back
	</a>
	<h1 style="margin-top: 16px">Bank <span class="soft">written and waiting to go out</span></h1>
	<a class="row review-link" href="/learn/review"><div class="row-main"><p class="row-title">Sunday review</p><p class="row-sub">What each post brought</p></div><span class="row-end" class:is-hot={data.open > 0}>{data.open ? `${data.open} to log` : 'Open'}</span></a>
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
								if (result.type === 'success') won = piece.title;
							}}
						>
							<input type="hidden" name="id" value={piece.id} />
							<button class="pill-btn posted-btn"><span>I posted it · +{POST_XP} XP</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
						</form>
				</article>
			{/each}
		</div>
	{/if}

	{#if data.log.length}
		<p class="tag log-tag" id="posted">Posted · {data.log.length}</p>
		<ul class="log">
			{#each data.log as post (post.id)}
				<li>
					<details>
						<summary>
							<span class="guide-title">{post.title}</span>
							<span class="small" class:muted={post.brought} class:is-hot={!post.brought}>{post.brought ? broughtLine(post.brought) : 'Log results'} · {day(post.day)}</span>
						</summary>
						<pre class="bank-text">{post.text}</pre>
						<ResultForm {post} connected={data.connected} />
					</details>
				</li>
			{/each}
		</ul>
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
	.log-tag { margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--ink); }
	.log { list-style: none; }
	.log li { border-bottom: 1px solid var(--line); }
	.log summary { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 16px 0; cursor: pointer; list-style: none; }
	.log summary::-webkit-details-marker { display: none; }
	.log .bank-text { margin: 0 0 16px; max-height: none; }
	.posted-btn { margin-top: 16px; }
	.review-link { margin-top: 16px; border-top: 1px solid var(--line); }
	.log details[open] { padding-bottom: 16px; }
	.is-hot { color: var(--accent); font-weight: 600; }
	.bank-actions .chip { text-decoration: none; border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
</style>
