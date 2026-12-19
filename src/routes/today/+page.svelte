<script lang="ts">
	import { onDestroy } from 'svelte';
	import DecisionCard from '$lib/components/DecisionCard.svelte';
	import Tags from '$lib/components/Tags.svelte';
	import { WEEKLY_JOURNAL, WEEKLY_LETTERS, WEEKLY_POSTS } from '$lib/learn/course';
	import { scriptReader } from '$lib/script-reader';

	let { data } = $props();
	const screen = $derived(data.screen);
	const focus = $derived(screen?.focus ?? null);
	const coach = $derived(data.coach);

	onDestroy(() => scriptReader.set(null));
</script>

<main>
	<p class="page-head"><span>(01)</span><span>{screen?.dateLabel ?? 'Today'}</span></p>
	<div class="dash">
	<div class="dash-lead">
	<div class="hero-card">
		<p class="hero-lead">{coach.lead}</p>
		<h1>{coach.title}</h1>
		<p class="hero-body">{coach.body}</p>
		<a class="pill-btn" href={coach.url}>
			{coach.cta}
			<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
		</a>
	</div>

	<a class="lstats week-strip" href="/week">
		<div class="lstat"><b>{Math.min(data.rhythm.posts, WEEKLY_POSTS)}<small> / {WEEKLY_POSTS}</small></b><span>posts this week</span></div>
		<div class="lstat"><b>{Math.min(data.rhythm.letters, WEEKLY_LETTERS)}<small> / {WEEKLY_LETTERS}</small></b><span>Letter</span></div>
		<div class="lstat"><b>{Math.min(data.rhythm.journal, WEEKLY_JOURNAL)}<small> / {WEEKLY_JOURNAL}</small></b><span>journal days</span></div>
	</a>
	</div>

	<div class="dash-rest">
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
			{#if item.summary}<p class="meta" style="margin-top: 12px">{item.summary}</p>{/if}
			{#if item.steps.length}
				<ol class="steps">
					{#each item.steps as step, index}
						<li>
							<span class="step-n" aria-hidden="true">{index + 1}</span>
							<div class="step-body">
								<p class="guide-title">{step.title}</p>
								{#if step.detail}<p class="small" style="margin-top: 4px">{step.detail}</p>{/if}
							</div>
						</li>
					{/each}
				</ol>
			{/if}
			<div class="stack" style="margin-top: 16px">
				{#if item.script}
					{@const script = item.script}
					<button class="pill secondary full" type="button" onclick={() => scriptReader.set({ title: item.title, text: script })}>
						Read the script
					</button>
					<a class="text-btn" href={item.href} style="text-align: center">All the details</a>
				{:else}
					<a class="pill secondary full" href={item.href}>All the details</a>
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
			<a class="row" href="/learn/journal">
				<div class="row-main">
					<p class="row-title">Journal</p>
					<p class="row-sub">{coach.journaledToday ? 'Written today' : 'Two lines on what happened today'}</p>
				</div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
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
	</div>
	</div>
</main>

<style>
	.week-strip { margin-top: 24px; color: inherit; text-decoration: none; border-bottom: 1px solid var(--line); padding-bottom: 8px; }
	.brief-title { margin-top: 8px; font-size: 22px; line-height: 1.15; letter-spacing: -0.025em; }
</style>
