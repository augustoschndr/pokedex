<script lang="ts">
	import PostThumb from '$lib/components/PostThumb.svelte';
	import { addDays, diffDays, formatShort, startOfWeek } from '$lib/calendar';

	let { data } = $props();
	const posted = $derived(data.pieces.filter((p) => p.posted_day).length);
	const next = $derived(data.pieces.find((p) => p.id === data.due) ?? data.pieces.find((p) => !p.posted_day) ?? null);
	// Seven days at a time, Monday first. Late ones stay in their own week, and pieces without a day come last.
	const weeks = $derived([...new Set(data.pieces.map((p) => (p.post_on ? startOfWeek(p.post_on) : '')))].map((week) => ({ week, pieces: data.pieces.filter((p) => (p.post_on ? startOfWeek(p.post_on) : '') === week) })));
	const thisWeek = $derived(startOfWeek(data.today));
	const day = (iso: string) => formatShort(iso).split(', ')[1];
	const name = (week: string) => {
		if (!week) return 'No day yet';
		const away = diffDays(thisWeek, week);
		return away === 0 ? 'This week' : away === 7 ? 'Next week' : away === -7 ? 'Last week' : `${day(week)} to ${day(addDays(week, 6))}`;
	};
	const late = (p: (typeof data.pieces)[number]) => !p.posted_day && p.id !== data.due && !!p.post_on && p.post_on < data.today;
	const weekday = (iso: string) => formatShort(iso).split(',')[0];
</script>

<svelte:head><title>Roadmap · Pokedex</title></svelte:head>

<main class="cols">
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
			{#if next.cover}<img class="cover" src="/api/v1/media/{next.cover}" alt="" width="1000" height="563" />{/if}
			<div class="words">
			<p class="hero-lead">{next.id === data.due ? 'Post today' : next.post_on ? `Next · ${formatShort(next.post_on)}` : 'Next'}</p>
			<h2>{next.title}</h2>
			<p class="hero-body">{[next.brand, next.channel, next.count > 1 ? `${next.count} posts` : 'One post'].filter(Boolean).join(' · ')}</p>
			<a class="pill-btn" href="/roadmap/{next.id}">
				Open the post
				<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			</div>
		</div>
	{/if}

	{#each weeks as group (group.week)}
		<section class="section">
			<h2>{name(group.week)}<span class="count">{group.pieces.filter((p) => p.posted_day).length}/{group.pieces.length}</span></h2>
			<div class="rows">
				{#each group.pieces as piece (piece.id)}
					<a class="row" class:is-out={piece.posted_day} href="/roadmap/{piece.id}">
						<PostThumb thumb={piece.thumb} channel={piece.channel} size={60} />
						<div class="row-main">
							<p class="row-title">{piece.title}</p>
							<p class="row-sub">{[piece.channel, piece.count > 1 ? `${piece.count} posts` : ''].filter(Boolean).join(' · ')}</p>
						</div>
						<span class="row-end" class:is-hot={piece.id === data.due} class:is-late={late(piece)}>
							{#if piece.posted_day}<svg class="tick" width="20" height="20" viewBox="0 0 20 20" fill="none" role="img" aria-label="Posted"><path d="M4.5 10.5l3.7 3.7 7.3-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
							{:else}{piece.id === data.due ? 'Today' : late(piece) ? 'Late' : piece.post_on ? weekday(piece.post_on) : ''}{/if}
						</span>
					</a>
				{/each}
			</div>
		</section>
	{/each}
</main>

<style>
	.next { margin-top: 24px; }
	.next h2 { margin-top: 16px; font-size: 26px; line-height: 1.1; }
	.cover { display: block; width: calc(100% + 24px); max-width: none; height: auto; aspect-ratio: 16 / 9; margin: -12px -12px 20px; border-radius: 14px; object-fit: cover; }
	@media (min-width: 744px) {
		.next { display: flex; align-items: stretch; gap: 28px; margin: 20px 0 16px; padding: 12px; }
		.cover { flex: 1 1 56%; width: 0; min-width: 0; margin: 0; }
		.words { flex: 1 1 44%; display: flex; flex-direction: column; min-width: 0; padding: 16px 16px 12px 0; }
		.words:first-child { padding-left: 16px; }
		.words .pill-btn { margin-top: auto; }
		.words .hero-body { margin-bottom: 20px; }
	}
	.section > h2 { display: flex; justify-content: space-between; }
	.count { font-variant-numeric: tabular-nums; }
	.is-out .row-title { color: var(--muted); }
	.is-late { color: var(--danger); }
	.tick { color: var(--accent); }
</style>
