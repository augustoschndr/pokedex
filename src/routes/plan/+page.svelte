<script lang="ts">
	import { daysTo, formatShort } from '$lib/calendar';
	import PageHead from '$lib/components/PageHead.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import { frameStage, phaseLabel } from '$lib/frame';

	let { data } = $props();
	const points = $derived((data.plan?.phases ?? []).flatMap((p) => p.milestones.map((m) => ({ ...m, href: `/plan/${encodeURIComponent(p.id)}#plan-${m.id}` }))));
	const reached = $derived(points.filter((p) => p.reached_on).sort((a, b) => (b.reached_on ?? '').localeCompare(a.reached_on ?? '')));
	const open = $derived(points.filter((p) => !p.reached_on).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')));
	const next = $derived(open[0]);
	const soon = $derived(open.slice(1).filter((p) => p.due).slice(0, 5));
	const later = $derived(open.slice(1).filter((p) => !soon.includes(p)));
</script>

<svelte:head><title>Missions · Pokedex</title></svelte:head>

{#snippet row(point: (typeof points)[number])}
	<a class="row" class:done={point.reached_on} href={point.href}>
		<div class="row-main">
			<p class="row-title">{point.title}</p>
			<p class="row-sub">{[point.reached_on ? `Reached ${formatShort(point.reached_on)}` : point.due ? formatShort(point.due) : 'No date yet', !point.reached_on && point.total ? `${point.done} of ${point.total} ${point.total === 1 ? 'task' : 'tasks'}` : ''].filter(Boolean).join(' · ')}</p>
		</div>
		{#if !point.reached_on && point.due}<span class="row-end" class:is-late={point.due < data.today}>{daysTo(data.today, point.due)}</span>{/if}
	</a>
{/snippet}

<main>
	<PageHead n="03" text={points.length ? `${reached.length} of ${points.length} reached` : 'The plan'} />
	<Segments tab="/you" at="/plan" />
	<h1>Missions <span class="soft">{data.plan ? 'where the tasks lead' : 'none yet'}</span></h1>

	{#if !data.plan}
		<p class="lede" style="margin-top: 16px">When a brief brings a plan, its results and their deadlines land here.</p>
	{:else}
		<div class="dash">
			<div>
				{#if next}
					<div class="hero-card">
						<p class="hero-lead">Next checkpoint{next.due ? ` · ${daysTo(data.today, next.due)}` : ''}</p>
						<h2>{next.title}</h2>
						<p class="hero-body">{[next.due ? formatShort(next.due) : 'No date yet', next.total ? `${next.done} of ${next.total} tasks done` : ''].filter(Boolean).join(' · ')}</p>
						<a class="pill-btn" href={next.href}>Open the mission <span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
					</div>
				{/if}
				{#if soon.length}<section class="section"><h2>After that</h2><div class="rows">{#each soon as point (point.id)}{@render row(point)}{/each}</div></section>{/if}
				{#if later.length}<details class="fold-done"><summary>Later · {later.length}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary><div class="rows">{#each later as point (point.id)}{@render row(point)}{/each}</div></details>{/if}
				{#if reached.length}<details class="fold-done"><summary>Reached · {reached.length}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary><div class="rows">{#each reached as point (point.id)}{@render row(point)}{/each}</div></details>{/if}
			</div>
			<section class="section">
				<h2>The whole plan · {data.plan.done} of {data.plan.total} tasks</h2>
				<div class="rows">
					{#each data.plan.phases as phase (phase.id)}
						{@const frame = frameStage(phase.title)}
						<a class="row" href="/plan/{encodeURIComponent(phase.id)}">
							<div class="row-main">
								<p class="row-title">{frame ? phaseLabel(phase.title) : phase.title}</p>
								{#if frame || !phase.total}<p class="row-sub">{frame || 'No tasks yet'}</p>{/if}
								{#if phase.total}<span class="bar" aria-hidden="true"><i style:width="{(phase.done / phase.total) * 100}%"></i></span>{/if}
							</div>
							<span class="row-end">{phase.total ? `${phase.done}/${phase.total}` : ''}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
						</a>
					{/each}
				</div>
			</section>
		</div>
	{/if}
</main>

<style>
	.hero-card { margin-top: 24px; }
	.hero-card h2 { margin-top: 16px; font-size: 30px; line-height: 1.06; font-weight: 400; letter-spacing: -0.035em; color: inherit; overflow-wrap: anywhere; }
	@media (min-width: 820px) { .hero-card { margin-top: 0; } }
	.is-late { color: var(--danger); }
	.bar { display: block; height: 4px; margin-top: 10px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.bar i { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
</style>
