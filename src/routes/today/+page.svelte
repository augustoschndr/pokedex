<script lang="ts">
	import { onDestroy } from 'svelte';
	import DecisionCard from '$lib/components/DecisionCard.svelte';
	import PostThumb from '$lib/components/PostThumb.svelte';
	import DayBoard from '$lib/components/DayBoard.svelte';
	import WeekGoal from '$lib/components/WeekGoal.svelte';
	import WeekStrip from '$lib/components/WeekStrip.svelte';
	import WornCard from '$lib/components/WornCard.svelte';
	import { daysTo, diffDays } from '$lib/calendar';
	import Tags from '$lib/components/Tags.svelte';
	import { WEEKLY_POSTS } from '$lib/learn/course';
	import { scriptReader } from '$lib/script-reader';

	let { data } = $props();
	const screen = $derived(data.screen);
	const focus = $derived(screen?.focus ?? null);
	const coach = $derived(data.coach);
	// One tile is 10 XP, capped so a huge day does not break the chart.
	const tiles = (xp: number) => Math.min(8, Math.ceil(xp / 10));
	const letter = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { weekday: 'narrow', timeZone: 'UTC' });
	const mostOpen = $derived(Math.max(1, ...data.brands.map((b: { open: number }) => b.open)));
	const areaName = { decide: 'Decide', create: 'Create', do: 'Do' } as const;

	onDestroy(() => scriptReader.set(null));
</script>

<main class="today">
	<p class="page-head"><span>(01)</span><span>{screen?.dateLabel ?? 'Today'}</span></p>
	<div class="board-top">
	<div class="hero-card">
		<p class="hero-lead">{coach.lead}</p>
		<h1>{coach.title}</h1>
		{#if coach.body}<p class="hero-body">{coach.body}</p>{/if}
		<a class="pill-btn" href={coach.url}>
			{coach.cta}
			<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
		</a>
	</div>

	<div class="board-card wide-only"><WornCard belt={data.belt} trees={data.trees} dragons={data.dragons} /></div>

	<section class="xp-card wide-only" aria-label="XP">
		<div class="xp-side">
			<p class="xp-label">Earned</p>
			<p class="xp-big">{data.xp}<small> XP</small></p>
			<p class="xp-delta"><b>+{data.todayXp}</b> today</p>
			<dl class="xp-stats">
				<div><dt>Streak</dt><dd>{data.streak}<small> {data.streak === 1 ? 'day' : 'days'}</small></dd></div>
				<div><dt>Posts</dt><dd>{Math.min(data.rhythm.posts, WEEKLY_POSTS)}<small> / {WEEKLY_POSTS}</small></dd></div>
				<div><dt>Open</dt><dd>{data.open}</dd></div>
				<div><dt>Ready</dt><dd class:is-hot={data.ready > 0}>{data.ready}</dd></div>
			</dl>
		</div>
		<div class="xp-chart">
			<p class="xp-head"><b>XP by day</b><span>1 tile is 10 XP</span></p>
			<ol class="xp-days" aria-label="XP earned on each of the last 14 days">
				{#each data.days as d, i (d.day)}
					<li class:is-today={i === data.days.length - 1} aria-label="{d.day}: {d.xp} XP">
						<span class="xp-col" aria-hidden="true">{#each Array(Math.max(1, tiles(d.xp))) as _}<i class:is-empty={d.xp === 0}></i>{/each}</span>
						<span class="xp-day" aria-hidden="true">{letter(d.day)}</span>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<div class="board-card wide-only">
		<a class="week-link" href="/week" aria-label="Your week"><WeekStrip days={data.weekDays} today={data.date} /></a>
		<WeekGoal trees={data.rhythm.trees} want={data.rhythm.ask.trees} today={data.date} next={data.checkpoint} />
	</div>
	</div>

	{#if data.due && coach.url !== `/roadmap/${encodeURIComponent(data.due.id)}`}
		<a class="row due" href="/roadmap/{data.due.id}">
			<PostThumb thumb={data.due.thumb} channel={data.due.channel} />
			<div class="row-main"><p class="row-title">{data.due.title}</p><p class="row-sub">{data.due.channel ?? 'Post'} · its day is here</p></div>
			<span class="row-end is-hot">Post it</span>
		</a>
	{/if}

	<div class="belt-row narrow-only"><WornCard belt={data.belt} trees={data.trees} dragons={data.dragons} /></div>
	<a class="week-strip narrow-only" href="/week">
		<WeekStrip days={data.weekDays} today={data.date} />
		<span class="week-line"><span>{Math.min(data.rhythm.trees, data.rhythm.ask.trees)} of {data.rhythm.ask.trees} Trees this week</span><span>{Math.min(data.rhythm.posts, WEEKLY_POSTS)} of {WEEKLY_POSTS} posts</span></span>
	</a>

	<DayBoard board={data.board} rest={data.rest} />

	<div class="board-rest">
	{#if focus}
		{@const item = focus}
		<section class="section">
			<h2>{item.when === 'today' ? 'From the brief' : `Up next · ${item.dateLabel}`}</h2>
			{#if coach.url !== item.href}<p class="brief-title">{item.title}</p>{/if}
			<Tags phase={item.phase} frame={item.frame} />
			<div class="chips">
				{#if item.duration}<span class="chip">{item.duration}</span>{/if}
				{#if item.meta}<span class="chip">{item.meta}</span>{/if}
				{#if item.done}<span class="chip">Done</span>{/if}
			</div>
			{#if item.slipped && item.movedFrom}
				<p class="slipped">Moved from {item.movedFrom}</p>
			{/if}
			{#if item.steps.length && !item.done}
				<div class="first">
					<span class="step-n" aria-hidden="true">1</span>
					<div class="step-body">
						<p class="guide-title">{item.steps[0].title}</p>
						{#if item.steps[0].detail}<p class="small" style="margin-top: 4px">{item.steps[0].detail}</p>{/if}
					</div>
				</div>
			{:else if item.summary}<p class="meta" style="margin-top: 12px">{item.summary}</p>{/if}
			<div class="stack" style="margin-top: 16px">
				{#if item.script}
					{@const script = item.script}
					<button class="pill secondary full" type="button" onclick={() => scriptReader.set({ title: item.title, text: script })}>
						Read the script
					</button>
					<a class="text-btn" href={item.href} style="text-align: center">All the details</a>
				{:else}
					<a class="pill secondary full" href={item.href}>{item.done ? 'All the details' : item.steps.length > 1 ? `Start, ${item.steps.length} steps` : 'Open the task'}</a>
				{/if}
			</div>
		</section>
	{/if}

	{#if screen?.mode === 'prep' && focus?.when !== 'today' && screen.countdown}
		<section class="section">
			<h2>Next brief</h2>
			<p class="countdown">{screen.countdown}</p>
			{#if screen.upcomingTitle}<p class="meta" style="margin-top: 6px">{screen.upcomingTitle}</p>{/if}
		</section>
	{/if}

	{#if screen && screen.decisions.length}
		<section class="section">
			<h2>Decide</h2>
			<div class="stack" style="margin-top: 12px">
				{#each screen.decisions as item (item.id)}
					<DecisionCard {item} />
				{/each}
			</div>
		</section>
	{/if}

	<section class="section">
		<h2>Also today</h2>
		<div class="rows">
			{#if screen}
				{#each screen.also as item (item.kind + item.id)}
					<a class="row" class:done={item.done} href={item.href}>
						<div class="row-main">
							<p class="row-title">{item.title}</p>
							{#if item.slipped && item.movedFrom}<p class="row-sub">Moved from {item.movedFrom}</p>{/if}
						</div>
						<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
					</a>
				{/each}
			{/if}
			{#if data.checkpoint?.due}
				<a class="row narrow-only" href="/plan/{encodeURIComponent(data.checkpoint.phase_id)}#plan-{data.checkpoint.id}">
					<div class="row-main"><p class="row-title">{data.checkpoint.title}</p><p class="row-sub">Next checkpoint</p></div>
					<span class="row-end" class:is-late={diffDays(data.date, data.checkpoint.due) < 0}>{daysTo(data.date, data.checkpoint.due)}</span>
				</a>
			{/if}
			{#if coach.question}
				<a class="row" href="/learn">
					<div class="row-main"><p class="row-title">{coach.question}</p><p class="row-sub">Still to decide in this phase</p></div>
					<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
				</a>
			{/if}
			<a class="row" href="/learn/journal">
				<div class="row-main">
					<p class="row-title">Journal</p>
					<p class="row-sub">{coach.journaledToday ? 'Written today' : 'Two lines, or a photo of your page'}</p>
				</div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			<a class="row" href="/talk">
				<div class="row-main">
					<p class="row-title">Claude</p>
					<p class="row-sub">Say what changed or what is stuck</p>
				</div>
				<span class="row-end" class:is-hot={data.unread > 0}>{data.unread ? `${data.unread} new` : ''} <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			<a class="row" href="/learn/bank">
				<div class="row-main">
					<p class="row-title">Bank</p>
					<p class="row-sub">Pieces written and waiting to go out</p>
				</div>
				<span class="row-end" class:is-hot={data.ready > 0}>{data.ready} ready <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
		</div>
	</section>
	{#if data.open > 0}
		<section class="section wide-only">
			<h2>Open tasks</h2>
			<div class="kinds">
				{#each data.areas as a (a.area)}
					<a href="/you"><b>{a.open}</b><span>{areaName[a.area as keyof typeof areaName]}</span></a>
				{/each}
			</div>
			{#each data.brands as brand (brand.name)}
				<a class="bar-row" href="/you">
					<span class="bar-name">{brand.name}</span><span class="bar-n">{brand.open}</span>
					<span class="bar" aria-hidden="true"><i style:width="{(brand.open / mostOpen) * 100}%"></i></span>
				</a>
			{/each}
		</section>
	{/if}
	</div>
</main>

<style>
	.belt-row { margin-top: 32px; }
	.due { margin-top: 12px; }
	.is-late { color: var(--danger); }
	.week-strip { margin-top: 28px; }
	.week-strip, .week-link { display: block; color: inherit; text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); }
	.week-strip:active, .week-link:active { opacity: 0.55; }
	.week-line { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.first { display: flex; gap: 12px; margin-top: 16px; }
	.brief-title { margin-top: 8px; font-size: 22px; line-height: 1.15; letter-spacing: -0.025em; }
</style>
