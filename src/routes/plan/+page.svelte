<script lang="ts">
	import { frameStage, phaseLabel } from '$lib/frame';

	let { data } = $props();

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
	<h1>Plan{#if data.plan} <span class="soft">{data.plan.done} of {data.plan.total} done</span>{/if}</h1>

	{#if !data.plan}
		<p class="lede">No plan has been posted yet.</p>
	{:else}
		<div class="stack" style="margin-top: 16px">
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
	{/if}
</main>
