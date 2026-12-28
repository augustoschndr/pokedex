<script lang="ts">
	import { daysTo, formatShort } from '$lib/calendar';
	import { frameStage, phaseLabel } from '$lib/frame';

	let { data } = $props();
	const points = $derived(
		(data.plan?.phases ?? [])
			.flatMap((p) => p.milestones.map((m) => ({ ...m, phase: p.id })))
			.sort((a, b) => Number(Boolean(a.reached_on)) - Number(Boolean(b.reached_on)) || (a.due ?? '9').localeCompare(b.due ?? '9'))
	);
	const reached = $derived(points.filter((p) => p.reached_on).length);

	function nextTask(phase: {
		tasks: { title: string; done: boolean }[];
		milestones: { tasks: { title: string; done: boolean }[] }[];
	}) {
		const tasks = [...phase.tasks, ...phase.milestones.flatMap((milestone) => milestone.tasks)];
		return tasks.find((task) => !task.done) ?? null;
	}
</script>

<main>
	<a class="back-btn" href="/more">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Library
	</a>
	<p class="kicker" style="margin-top: 12px">Operating plan</p>
	<h1>Missions{#if data.plan} <span class="soft">{data.plan.done} of {data.plan.total} done</span>{/if}</h1>

	{#if !data.plan}
		<p class="lede">No missions yet.</p>
	{:else}
		<div class="dash">
		{#if points.length}<section class="section deadlines">
			<h2>Checkpoints · {reached} of {points.length} reached</h2>
			<div class="rows">
				{#each points as point (point.id)}
					<a class="row" class:done={point.reached_on} href="/plan/{encodeURIComponent(point.phase)}#plan-{point.id}">
						<div class="row-main">
							<p class="row-title">{point.title}</p>
							<p class="row-sub">{point.reached_on ? `Reached ${formatShort(point.reached_on)}` : point.due ? formatShort(point.due) : 'No date yet'}</p>
						</div>
						{#if !point.reached_on && point.due}<span class="row-end" class:is-late={point.due < data.today}>{daysTo(data.today, point.due)}</span>{/if}
					</a>
				{/each}
			</div>
		</section>{/if}
		<div class="stack phases">
			{#each data.plan.phases as phase (phase.id)}
				{@const next = nextTask(phase)}
				{@const frame = frameStage(phase.title)}
				<a class="card prep-link" href="/plan/{phase.id}">
					<div class="week-top">
						<h2>{frame ? phaseLabel(phase.title) : phase.title}</h2>
						<span class="chip count">{phase.done} of {phase.total}</span>
					</div>
					{#if frame}<div class="chips"><span class="chip">{frame}</span></div>{/if}
					<div class="meter" aria-hidden="true">
						<span style:width="{phase.total ? Math.round((phase.done / phase.total) * 100) : 0}%"></span>
					</div>
					{#if next}<p class="small" style="margin-top: 10px">{next.title}</p>{/if}
				</a>
			{/each}
		</div>
		</div>
	{/if}
</main>

<style>
	.deadlines { margin-top: 24px; }
	.phases { margin-top: 32px; }
	@media (min-width: 820px) { .deadlines, .phases { margin-top: 0; } }
	.is-late { color: var(--danger); }
</style>
