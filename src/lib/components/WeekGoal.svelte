<script lang="ts">
	import { daysTo, diffDays, weekLeft } from '$lib/calendar';
	import { WEEK_GOAL } from '$lib/learn/course';

	let { xp, today, next }: { xp: number; today: string; next: { title: string; due: string | null; phase_id: string; id: string } | null } = $props();
	const left = $derived(weekLeft(today));
</script>

<div class="week-goal">
	<a href="/week">
		<span class="line"><span class="next"><small>This week</small><b>{xp} / {WEEK_GOAL} XP</b></span><span>{xp >= WEEK_GOAL ? 'Goal reached' : left === 1 ? 'Last day' : `${left} days left`}</span></span>
		<span class="goal-bar" aria-hidden="true"><i style:width="{Math.min(100, (xp / WEEK_GOAL) * 100)}%"></i></span>
	</a>
	{#if next?.due}
		<a href="/plan/{encodeURIComponent(next.phase_id)}#plan-{next.id}">
			<span class="line"><span class="next"><small>Next checkpoint</small><b>{next.title}</b></span><span class:is-late={diffDays(today, next.due) < 0}>{daysTo(today, next.due)}</span></span>
		</a>
	{/if}
</div>

<style>
	.week-goal { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
	a { display: block; color: inherit; text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); }
	a:active { opacity: 0.55; }
	.line { display: flex; align-items: end; justify-content: space-between; gap: 16px; font-size: 14px; line-height: 1.35; font-variant-numeric: tabular-nums; }
	.line > :last-child { flex: none; color: var(--muted); }
	.line > .is-late { color: var(--danger); }
	b { font-weight: 500; }
	.next { min-width: 0; overflow-wrap: anywhere; }
	small { display: block; font-size: 13px; color: var(--muted); }
	.goal-bar { display: block; height: 6px; margin-top: 8px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.goal-bar i { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
	@media (min-width: 744px) { .week-goal { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 32px; } }
</style>
