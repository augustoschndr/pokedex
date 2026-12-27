<script lang="ts">
	import { enhance } from '$app/forms';
	import { daysTo, formatShort } from '$lib/calendar';
	import { keepForm } from '$lib/keep-form';
	import { CHECKPOINT_XP } from '$lib/learn/course';
	import Won from '$lib/components/Won.svelte';
	import Tags from '$lib/components/Tags.svelte';
	import { frameStage, phaseLabel } from '$lib/frame';
	import type { PlanPhaseView } from '$lib/server/content';

	let { phase, today }: { phase: PlanPhaseView; today: string } = $props();
	// Saved by a button, because a date typed on a keyboard passes through other real dates on the way.
	let changed = $state<Record<string, string>>({});
	let won = $state<string | null>(null);
	let failed = $state<string | null>(null);
	const frame = $derived(frameStage(phase.title));

	function href(kind: 'todo' | 'week', id: string) {
		return kind === 'todo' ? `/you/${encodeURIComponent(id)}` : `/week/${encodeURIComponent(id)}`;
	}
</script>

<article class="card" id="plan-{phase.id}">
	<div class="week-top">
		<h2>{frame ? phaseLabel(phase.title) : phase.title}</h2>
		<span class="chip count">{phase.done} of {phase.total}</span>
	</div>
	{#if phase.detail}<p class="meta" style="margin-top: 6px">{phase.detail}</p>{/if}
	<div class="meter" aria-hidden="true">
		<span style:width="{phase.total ? Math.round((phase.done / phase.total) * 100) : 0}%"></span>
	</div>
	{#if phase.tasks.length}
		<div class="stack" style="margin-top: 12px">
			{#each phase.tasks as task (task.kind + task.id)}
				<div class="plan-row">
					<a class="plan-task" class:done={task.done} href={href(task.kind, task.id)}>{task.title}</a>
					<Tags phase={task.phase} frame={task.frame} />
				</div>
			{/each}
		</div>
	{/if}
	{#each phase.milestones as milestone (milestone.id)}
		<div class="milestone" id="plan-{milestone.id}">
			<div class="week-top">
				<p class="guide-title">{milestone.title}</p>
				{#if milestone.total}<span class="small muted count">{milestone.done} of {milestone.total}</span>{/if}
			</div>
			{#if milestone.detail}<p class="small" style="margin-top: 4px">{milestone.detail}</p>{/if}
			{#if milestone.tasks.length}
				<div class="stack" style="margin-top: 8px">
					{#each milestone.tasks as task (task.kind + task.id)}
						<div class="plan-row">
							<a class="plan-task" class:done={task.done} href={href(task.kind, task.id)}>{task.title}</a>
							<Tags phase={task.phase} frame={task.frame} />
						</div>
					{/each}
				</div>
			{/if}
			{#if milestone.reached_on}
				<form class="checkpoint" method="POST" action="?/reached" use:enhance={keepForm((end) => (failed = end === 'offline' ? milestone.id : null))}>
					<input type="hidden" name="id" value={milestone.id} />
					<p class="small">🚩 Reached {formatShort(milestone.reached_on)}</p>
					<button class="text-btn" name="reached" value="0">Not yet after all</button>
				</form>
			{:else}
				<div class="checkpoint">
					<form method="POST" action="?/due" use:enhance={keepForm((end) => { if (end === 'saved') delete changed[milestone.id]; failed = end === 'saved' ? null : milestone.id; })}>
						<input type="hidden" name="id" value={milestone.id} />
						<div class="due"><label><span>Deadline{#if milestone.due}{' '}<b class:is-late={milestone.due < today}>· {daysTo(today, milestone.due)}</b>{/if}</span>
							<input class="field" type="date" name="due" value={changed[milestone.id] ?? milestone.due ?? ''} oninput={(event) => (changed[milestone.id] = event.currentTarget.value)} />
						</label>{#if milestone.id in changed}<button class="pill secondary">Save</button>{/if}</div>
					</form>
					<form method="POST" action="?/reached" use:enhance={keepForm((end) => { won = end === 'saved' ? milestone.title : null; failed = end === 'saved' ? null : milestone.id; })}>
						<input type="hidden" name="id" value={milestone.id} />
						<button class="pill secondary" name="reached" value="1">We did it · +{CHECKPOINT_XP} XP</button>
					</form>
				</div>
			{/if}
			{#if failed === milestone.id}<p class="error" role="alert">Not saved. Try once more.</p>{/if}
		</div>
	{/each}
</article>

{#if won}<Won tag="+{CHECKPOINT_XP} XP" sub={won} onclose={() => (won = null)}>Checkpoint <em class="serif">reached</em></Won>{/if}

<style>
	.checkpoint { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 12px 16px; margin-top: 16px; }
	.due { display: flex; align-items: end; gap: 8px; }
	label span { display: block; margin-bottom: 8px; font-size: 13px; color: var(--muted); }
	label b { font-weight: 400; }
	.is-late { color: var(--danger); }
	input[type="date"] { width: 170px; appearance: none; -webkit-appearance: none; }
</style>
