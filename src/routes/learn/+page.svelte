<script lang="ts">
	import { COURSE, LESSONS, WEEKLY_POSTS } from '$lib/learn/course';
	import { TONES } from '$lib/learn/tones';
	import { onMount } from 'svelte';

	type Progress = { done: string[]; posted: string[]; xp: number; streak: number; todayXp: number; postedThisWeek: number; next: string | null };
	let { data }: { data: { progress: Progress | null } } = $props();

	const GOAL = 30;
	const progress = $derived(data.progress ?? { done: [], posted: [], xp: 0, streak: 0, todayXp: 0, postedThisWeek: 0, next: LESSONS[0]?.id ?? null });
	const done = $derived(new Set(progress.done));
	const total = LESSONS.length;
	// Zigzag like a trail: 0, right, 0, left.
	const swing = [0, 1, 0, -1];

	// Returning learners land on their next stop, not the top of the trail.
	onMount(() => {
		if (progress.done.length === 0) return;
		document.querySelector('.learn .node.is-current')?.scrollIntoView({ block: 'center' });
	});

	function state(id: string): 'done' | 'current' | 'locked' {
		if (done.has(id)) return 'done';
		return id === progress.next ? 'current' : 'locked';
	}
</script>

<main class="learn">
	<header class="learn-top">
		<div class="titles">
			<p class="kicker">Content quests · {progress.done.length} of {total}</p>
			<h1>Learn</h1>
		</div>
		<div class="stats" aria-label="Progress">
			<span class="stat" class:is-hot={progress.todayXp > 0} title="Days in a row">
				<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
					<path d="M8 1.5c.4 2.3 3.8 3.9 3.8 7.6A3.8 3.8 0 0 1 4.2 9.1c0-1.5.7-2.5 1.6-3.3.1 1.1.6 1.9 1.4 2.2C7 5.9 7.3 3.6 8 1.5Z" fill="currentColor" />
				</svg>
				{progress.streak}<span class="visually-hidden"> day streak</span>
			</span>
			<span class="stat" title="Total XP">
				<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
					<path d="M9.2 1.5 3.5 9h4l-.7 5.5L12.5 7h-4l.7-5.5Z" fill="currentColor" />
				</svg>
				{progress.xp}<span class="visually-hidden"> XP</span>
			</span>
		</div>
	</header>

	<div class="goal card" role="group" aria-label="Daily goal">
		<div class="goal-copy">
			<p class="guide-title">Daily goal</p>
			<p class="small muted">{Math.min(progress.todayXp, GOAL)} of {GOAL} XP today</p>
		</div>
		<div class="goal-bar" aria-hidden="true">
			<span style:width="{Math.min(100, (progress.todayXp / GOAL) * 100)}%"></span>
		</div>
	</div>

	<a class="card bank-link" href="/learn/bank">
		<div>
			<p class="guide-title">Posted this week: {Math.min(progress.postedThisWeek, WEEKLY_POSTS)} of {WEEKLY_POSTS}</p>
			<p class="small muted">Content bank · {progress.done.length - progress.posted.length} ready to post · +50 XP each</p>
			<div class="dots" aria-hidden="true">
				{#each Array(WEEKLY_POSTS) as _, i}<span class:is-on={i < progress.postedThisWeek}></span>{/each}
			</div>
		</div>
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M7 4l5 5-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</a>

	{#each COURSE as section, si (section.id)}
		<section class="course-section">
			<div class="band" style:--tone={TONES[section.units[0].tone].fill} style:--tone-edge={TONES[section.units[0].tone].edge}>
				<p class="band-kicker">Part {si + 1}</p>
				<h2>{section.title}</h2>
				<p class="band-sub">{section.subtitle}</p>
			</div>
			{#each section.units as unit (unit.id)}
				{@const tone = TONES[unit.tone]}
				<div class="unit">
					<div class="unit-head">
						<p class="guide-title">{unit.title}</p>
						<p class="small muted">{unit.goal}</p>
					</div>
					<ol class="trail" style:--tone={tone.fill} style:--tone-edge={tone.edge} style:--tone-tint={tone.tint}>
						{#each unit.lessons as lesson, li (lesson.id)}
							{@const s = state(lesson.id)}
							<li class="stop" style:--x={swing[li % swing.length]}>
								{#if s === 'current'}<span class="bubble" aria-hidden="true">Start</span>{/if}
								{#if s === 'locked'}
									<span class="node is-locked" aria-label="{lesson.title}, locked">
										<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
											<rect x="6" y="10.5" width="12" height="9" rx="2" fill="currentColor" />
											<path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" stroke-width="2" />
										</svg>
									</span>
								{:else}
									<a
										class="node"
										class:is-done={s === 'done'}
										class:is-current={s === 'current'}
										href="/learn/{lesson.id}"
										aria-label="{lesson.title}{s === 'done' ? ', done, practice again' : ', start'}"
									>
										{#if s === 'done'}
											<svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
												<path d="m5.5 12.5 4 4 9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
											</svg>
										{:else}
											<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
												<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7L12 3Z" fill="currentColor" />
											</svg>
										{/if}
									</a>
								{/if}
								<span class="stop-label" class:muted={s === 'locked'}>{lesson.title}<span class="stop-model">{lesson.model}</span></span>
							</li>
						{/each}
					</ol>
				</div>
			{/each}
		</section>
	{/each}

	{#if progress.next === null}
		<p class="lede finish">Course done. Replay any lesson to keep your streak.</p>
	{/if}
</main>

<style>
	.learn-top { display: flex; align-items: flex-end; gap: 12px; }
	.stats { display: flex; gap: 8px; padding-bottom: 4px; }
	.stat {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 32px;
		padding: 0 10px;
		border-radius: 999px;
		background: var(--fill);
		color: var(--muted);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.stat.is-hot { color: #d9382a; }

	.goal { display: flex; align-items: center; gap: 16px; margin-top: 20px; }
	.goal-copy { flex: 0 0 auto; }
	.goal-bar { flex: 1; height: 12px; border-radius: 999px; background: var(--fill); overflow: hidden; }
	.goal-bar span { display: block; height: 100%; border-radius: inherit; background: #d9382a; transition: width 400ms var(--ease); }

	.course-section { margin-top: 32px; }
	.band {
		padding: 16px 18px;
		border-radius: var(--radius-card);
		background: var(--tone);
		border-bottom: 4px solid var(--tone-edge);
		color: #fff;
	}
	.band-kicker { font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.78; }
	.band h2 { margin-top: 4px; color: #fff; }
	.band-sub { margin-top: 6px; font-size: 14px; line-height: 1.4; opacity: 0.86; }

	.unit { margin-top: 24px; }
	.unit-head { padding: 0 2px; }
	.trail { list-style: none; display: flex; flex-direction: column; align-items: center; gap: 56px; margin-top: 54px; }
	.stop {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		width: 132px;
		transform: translateX(calc(var(--x) * 64px));
	}
	.node {
		display: grid;
		place-items: center;
		width: 72px;
		height: 66px;
		border-radius: 50%;
		background: var(--tone);
		color: #fff;
		border-bottom: 6px solid var(--tone-edge);
		text-decoration: none;
		transition: transform 120ms var(--ease), border-bottom-width 120ms var(--ease);
	}
	.node.is-done { opacity: 0.92; }
	.node.is-current { outline: 4px solid var(--tone-tint); outline-offset: 5px; }
	.node:active { transform: translateY(4px); border-bottom-width: 2px; }
	.node:focus-visible { outline: 3px solid var(--ink); outline-offset: 4px; }
	.node.is-locked { background: var(--fill); color: var(--muted); border-bottom-color: var(--line); }
	.stop-label { display: flex; flex-direction: column; gap: 2px; font-size: 13px; line-height: 1.25; text-align: center; font-weight: 600; }
	.stop-model { font-size: 12px; font-weight: 400; color: var(--muted); }
	.bank-link { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; text-decoration: none; color: var(--muted); }
	.bank-link .guide-title { color: var(--ink); }
	.dots { display: flex; gap: 6px; margin-top: 10px; }
	.dots span { width: 28px; height: 8px; border-radius: 999px; background: var(--fill); }
	.dots span.is-on { background: #7931ff; }
	.bubble {
		position: absolute;
		top: -34px;
		padding: 5px 12px;
		border-radius: 10px;
		background: var(--card);
		border: 2px solid var(--tone);
		color: var(--ink);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.finish { margin-top: 28px; text-align: center; }

	@media (prefers-reduced-motion: reduce) {
		.node, .goal-bar span { transition: none; }
	}
</style>
