<script lang="ts">
	import { WEEK_GOAL, WEEKLY_JOURNAL, WEEKLY_LETTERS, WEEKLY_POSTS } from '$lib/learn/course';

	let { data } = $props();
	const width = $derived(data.total ? Math.round((data.done / data.total) * 100) : 0);
	const rhythm = $derived([
		['Posts', data.rhythm.posts, WEEKLY_POSTS, '/learn/bank'],
		['Letter', data.rhythm.letters, WEEKLY_LETTERS, '/learn/q-letter'],
		['Journal days', data.rhythm.journal, WEEKLY_JOURNAL, '/learn/journal']
	] as const);
</script>

<main class="cols">
	<p class="page-head"><span>(03)</span><span>{data.dateLabel || 'Week'}</span></p>
	<h1>
		This week
		{#if data.phase}<span class="soft">{data.phase.daysLeft} {data.phase.daysLeft === 1 ? 'day' : 'days'} left in {data.phase.title}</span>{/if}
	</h1>

	<section class="section">
		<h2>Rhythm · {data.xp} of {WEEK_GOAL} XP</h2>
		<div class="meter" role="img" aria-label="{data.xp} of {WEEK_GOAL} XP this week"><span style:width="{Math.min(100, (data.xp / WEEK_GOAL) * 100)}%"></span></div>
		<div class="rows">
			{#each rhythm as [name, have, want, href] (name)}
				<a class="row" {href}>
					<div class="row-main"><p class="row-title">{name}</p></div>
					<span class="pips" aria-hidden="true">
						{#each Array(want) as _, i}<i class:is-on={i < have}></i>{/each}
					</span>
					<span class="row-end">{Math.min(have, want)} / {want}</span>
				</a>
			{/each}
		</div>
	</section>

	<section class="section">
		<h2>Shot list</h2>
		{#if data.intro}<p class="meta" style="margin-top: 8px">{data.intro}</p>{/if}
		{#if data.total === 0}
			<p class="meta" style="margin-top: 8px">Nothing from the brief this week.</p>
		{:else}
			<div class="meter" role="img" aria-label="{data.done} of {data.total} done">
				<span style:width="{width}%"></span>
			</div>
			<div class="rows">
				{#each data.items as item (item.kind + item.id)}
					<a class="row" class:done={item.done} href={item.href}>
						<span class="day">{item.dateLabel}</span>
						<div class="row-main">
							<p class="row-title">{item.title}</p>
							{#if item.slipped && item.movedFrom}<p class="row-sub">Moved from {item.movedFrom}</p>{/if}
						</div>
						<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
					</a>
				{/each}
			</div>
		{/if}
	</section>

	<section class="section">
		<h2>The longer view</h2>
		<div class="rows">
			<a class="row" href="/plan">
				<div class="row-main"><p class="row-title">Missions</p><p class="row-sub">The plan, and what each part needs</p></div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			<a class="row" href="/learn">
				<div class="row-main"><p class="row-title">Deadlines and decisions</p><p class="row-sub">On the Learn trail</p></div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
		</div>
	</section>
</main>

<style>
	.pips { display: flex; gap: 4px; }
	.pips i { width: 16px; height: 6px; border-radius: 99px; background: var(--fill); }
	.pips i.is-on { background: var(--accent); }
	.day { flex: none; width: 48px; font-size: 13px; color: var(--muted); }
</style>
