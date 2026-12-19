<script lang="ts">
	import { enhance } from '$app/forms';
	import { NEXT_STEPS, POST_XP, SPOKEN } from '$lib/learn/course';
	import { scriptReader } from '$lib/script-reader';

	let { data } = $props();
	let copied = $state<string | null>(null);

	// Posting for real is the win the whole game points at, so it gets the one big moment.
	let won = $state<string | null>(null);
	let wonTimer: ReturnType<typeof setTimeout>;
	const bits = Array.from({ length: 16 }, (_, i) => ({
		x: Math.round(Math.cos((i / 16) * Math.PI * 2) * (90 + (i % 3) * 34)),
		y: Math.round(Math.sin((i / 16) * Math.PI * 2) * (90 + (i % 3) * 34)) - 40,
		r: (i * 47) % 360,
		c: ['var(--accent)', 'var(--story)', 'var(--ink)'][i % 3]
	}));
	function celebrate(title: string) {
		won = title;
		clearTimeout(wonTimer);
		wonTimer = setTimeout(() => (won = null), 2600);
	}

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

<main class="step">
	<a class="back-btn" href="/learn" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Back
	</a>
	<h1 style="margin-top: 16px">Bank <span class="soft">written and waiting to go out</span></h1>
	{#if data.pieces.length === 0}
		<p class="lede" style="margin-top: 12px">Nothing waiting. Run any format on the trail again and the new piece lands here.</p>
	{:else}
		<p class="lede" style="margin-top: 12px">Everything you wrote, assembled. Post it for real, then mark it here: +{POST_XP} XP, the biggest win in the game.</p>
		<div class="stack" style="margin-top: 24px">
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
								if (result.type === 'success') celebrate(piece.title);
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
						<summary><span class="guide-title">{post.title}</span><span class="small muted">{day(post.day)}</span></summary>
						<pre class="bank-text">{post.text}</pre>
					</details>
				</li>
			{/each}
		</ul>
	{/if}
</main>

{#if won}
	<button class="won" onclick={() => (won = null)} aria-label="Close">
		<span class="won-card" role="status">
			<span class="burst" aria-hidden="true">
				{#each bits as bit}<i style:--x="{bit.x}px" style:--y="{bit.y}px" style:--r="{bit.r}deg" style:background={bit.c}></i>{/each}
			</span>
			<span class="seal" aria-hidden="true">
				<svg width="34" height="34" viewBox="0 0 24 24" fill="none"><path d="m5.5 12.5 4 4 9-9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</span>
			<span class="tag">+{POST_XP} XP</span>
			<span class="won-title title-light">Posted for <em class="serif">real</em></span>
			<span class="small muted">{won}</span>
		</span>
	</button>
{/if}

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
	.won {
		position: fixed;
		inset: 0;
		z-index: 60;
		display: grid;
		place-items: center;
		border: 0;
		background: color-mix(in srgb, var(--bg) 96%, transparent);
		animation: fade 200ms var(--ease) both;
	}
	.won-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px; text-align: center; }
	.won-title { font-size: 40px; line-height: 1; }
	.seal {
		display: grid;
		place-items: center;
		width: 76px;
		height: 76px;
		margin-bottom: 14px;
		border-radius: 50%;
		background: var(--accent);
		color: #fff;
		animation: pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}
	.seal svg { stroke-dasharray: 24; stroke-dashoffset: 24; animation: draw 320ms 260ms var(--ease) forwards; }
	.burst { position: absolute; top: 62px; left: 50%; }
	.burst i { position: absolute; width: 8px; height: 14px; border-radius: 2px; opacity: 0; animation: fly 900ms 120ms var(--ease) both; }
	@keyframes fly {
		from { opacity: 1; transform: translate(0, 0) rotate(0); }
		to { opacity: 0; transform: translate(var(--x), var(--y)) rotate(var(--r)); }
	}
	@keyframes pop { from { opacity: 0; transform: scale(0.5); } }
	@keyframes draw { to { stroke-dashoffset: 0; } }
	@keyframes fade { from { opacity: 0; } }
	.bank-actions .chip { text-decoration: none; border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
</style>
