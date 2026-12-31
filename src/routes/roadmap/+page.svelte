<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import PostThumb from '$lib/components/PostThumb.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import { addDays, diffDays, formatShort, startOfWeek, whenOf } from '$lib/calendar';

	let { data } = $props();
	const posted = $derived(data.pieces.filter((p) => p.posted_day).length);
	const next = $derived(data.pieces.find((p) => p.id === data.due) ?? data.pieces.find((p) => !p.posted_day) ?? null);
	type Piece = (typeof data.pieces)[number];
	const thisWeek = $derived(startOfWeek(data.today));
	const weekOf = (p: Piece) => ((day) => (day ? startOfWeek(day) : ''))(p.post_on ?? p.posted_day);
	// Seven days at a time, Monday first. A week that is all out folds away under Out, and what is far stays under Later.
	const weeks = $derived([...new Set(data.pieces.map(weekOf))].map((week) => ({ week, pieces: data.pieces.filter((p) => weekOf(p) === week) })));
	const over = $derived(weeks.filter((g) => g.pieces.every((p) => p.posted_day) && g.week !== thisWeek));
	const near = $derived(weeks.filter((g) => !over.includes(g) && g.week && diffDays(thisWeek, g.week) <= 7));
	const far = $derived(weeks.filter((g) => !over.includes(g) && !near.includes(g)));
	const sum = (groups: typeof weeks) => groups.reduce((all, g) => all + g.pieces.length, 0);
	const day = (iso: string) => formatShort(iso).split(', ')[1];
	const name = (week: string) => {
		if (!week) return 'No day yet';
		const away = diffDays(thisWeek, week);
		return away === 0 ? 'This week' : away === 7 ? 'Next week' : away === -7 ? 'Last week' : `${day(week)} to ${day(addDays(week, 6))}`;
	};
	const late = (p: Piece) => !p.posted_day && !p.goes_at && p.id !== data.due && !!p.post_on && p.post_on < data.today;
	const weekday = (iso: string) => formatShort(iso).split(',')[0];
</script>

{#snippet weekOfPosts(group: (typeof weeks)[number])}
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
						{#if piece.goes_at}{`${weekday(piece.goes_at.slice(0, 10))} ${piece.goes_at.slice(11)}`}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" role="img" aria-label={piece.posted_day ? piece.reminds ? 'Posted, and reminds you again then' : 'Posted, and goes out again then' : piece.reminds ? 'Reminds you to post it' : 'Goes out by itself'}><circle cx="8" cy="8" r="5.75" stroke="currentColor" stroke-width="1.5" /><path d="M8 5v3.2l2 1.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
						{:else if piece.posted_day}<svg class="tick" width="20" height="20" viewBox="0 0 20 20" fill="none" role="img" aria-label="Posted"><path d="M4.5 10.5l3.7 3.7 7.3-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
						{:else}{piece.id === data.due ? 'Today' : late(piece) ? 'Late' : piece.post_on ? weekday(piece.post_on) : ''}{/if}
					</span>
				</a>
			{/each}
		</div>
	</section>
{/snippet}

<main>
	<PageHead n="04" text="{posted} of {data.pieces.length} out" />
	<Segments tab="/roadmap" at="/roadmap" />
	<h1>Roadmap <span class="soft">what you built, told in posts</span></h1>

	{#if data.pieces.length === 0}
		<p class="lede" style="margin-top: 12px">Nothing here yet. When a piece of work is finished, Claude writes the post and it waits here with its day.</p>
	{/if}

	{#if next}
		<div class="hero-card next">
			{#if next.cover}<img class="cover" src="/api/v1/media/{next.cover}" alt="" width="1000" height="563" />{/if}
			<div class="words">
			<p class="hero-lead">{next.id === data.due ? 'Post today' : next.goes_at ? `${next.reminds ? 'Reminds you' : 'Goes out'} ${whenOf(next.goes_at)}` : next.post_on ? `Next · ${formatShort(next.post_on)}` : 'Next'}</p>
			<h2>{next.title}</h2>
			<p class="hero-body">{[next.brand, next.channel, next.count > 1 ? `${next.count} posts` : 'One post'].filter(Boolean).join(' · ')}</p>
			<a class="pill-btn" href="/roadmap/{next.id}">
				Open the post
				<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			</div>
		</div>
	{/if}

	{#if data.bank}
		<a class="row bank" href="/learn/bank"><div class="row-main"><p class="row-title">{data.bank === 1 ? '1 post of yours waits' : `${data.bank} posts of yours wait`} in the Bank</p><p class="row-sub">Film it, then give it a day here</p></div><span class="row-end is-hot">Open</span></a>
	{/if}

	<div class="weeks">
		{#each near as group (group.week)}{@render weekOfPosts(group)}{/each}
	</div>
	{#if far.length}
		<details class="fold-done" open={!near.length}>
			<summary>Later · {sum(far)}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
			<div class="weeks">{#each far as group (group.week)}{@render weekOfPosts(group)}{/each}</div>
		</details>
	{/if}
	{#if over.length}
		<details class="fold-done">
			<summary>Out · {sum(over)}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
			<div class="weeks">{#each [...over].reverse() as group (group.week)}{@render weekOfPosts(group)}{/each}</div>
		</details>
	{/if}
</main>

<style>
	.bank { margin-top: 16px; border-top: 1px solid var(--line); }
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
	@media (min-width: 1000px) { .weeks { columns: 2; column-gap: 40px; } .weeks > .section { break-inside: avoid; margin: 0 0 32px; } .weeks { margin-top: 24px; } }
	.section > h2 { display: flex; justify-content: space-between; }
	.count { font-variant-numeric: tabular-nums; }
	.is-out .row-title { color: var(--muted); }
	.is-late { color: var(--danger); }
	.tick { color: var(--accent); }
</style>
