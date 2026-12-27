<script lang="ts">
	import { formatShort } from '$lib/calendar';

	let { data } = $props();
	const posted = $derived(data.pieces.filter((p) => p.posted_day).length);
	const next = $derived(data.pieces.find((p) => p.id === data.due) ?? data.pieces.find((p) => !p.posted_day) ?? null);
	const parts = $derived([...new Set(data.pieces.map((p) => p.part ?? 'Posts'))].map((name) => ({ name, pieces: data.pieces.filter((p) => (p.part ?? 'Posts') === name) })));
</script>

<svelte:head><title>Roadmap · Pokedex</title></svelte:head>

<main>
	<a class="back-btn" href="/more">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Library
	</a>
	<h1 style="margin-top: 16px">Roadmap <span class="soft">{data.pieces.length ? `${posted} of ${data.pieces.length} posted` : 'what you built, told in posts'}</span></h1>

	{#if data.pieces.length === 0}
		<p class="lede" style="margin-top: 12px">Nothing here yet. When a piece of work is finished, Claude writes the post and it waits here with its day.</p>
	{:else}
		<div class="meter" role="img" aria-label="{posted} of {data.pieces.length} posted"><span style:width="{(posted / data.pieces.length) * 100}%"></span></div>
	{/if}

	{#if next}
		<div class="hero-card next">
			<p class="hero-lead">{next.id === data.due ? 'Post today' : next.post_on ? `Next · ${formatShort(next.post_on)}` : 'Next'}</p>
			<h2>{next.title}</h2>
			<p class="hero-body">{[next.brand, next.channel, next.count > 1 ? `${next.count} posts` : 'One post'].filter(Boolean).join(' · ')}</p>
			<a class="pill-btn" href="/roadmap/{next.id}">
				Open the post
				<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
		</div>
	{/if}

	{#each parts as part (part.name)}
		<section class="section">
			<h2>{part.name}</h2>
			<div class="rows">
				{#each part.pieces as piece (piece.id)}
					<a class="row" href="/roadmap/{piece.id}">
						<span class="mark" class:is-out={piece.posted_day} class:is-due={piece.id === data.due} aria-hidden="true">
							{#if piece.posted_day}<svg width="14" height="14" viewBox="0 0 14 14"><path d="M2.5 7.2l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" /></svg>{/if}
						</span>
						<div class="row-main">
							<p class="row-title">{piece.title}</p>
							<p class="row-sub">{[piece.brand, piece.channel].filter(Boolean).join(' · ')}</p>
						</div>
						<span class="row-end" class:is-hot={piece.id === data.due}>{piece.posted_day ? 'Posted' : piece.id === data.due ? 'Today' : piece.post_on ? formatShort(piece.post_on) : ''}</span>
					</a>
				{/each}
			</div>
		</section>
	{/each}
</main>

<style>
	.next { margin-top: 24px; }
	.next h2 { margin-top: 16px; font-size: 26px; line-height: 1.1; }
	.mark { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border: var(--hairline) solid var(--line); border-radius: 50%; }
	.mark.is-due { border: 2px solid var(--accent); }
	.mark.is-out { border: 0; background: var(--accent); color: #fff; }
</style>
