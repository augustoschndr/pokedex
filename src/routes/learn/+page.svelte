<script lang="ts">
	import { COURSE, LESSONS, LETTER_ID, phaseOn, START_DAY, WEEKLY_JOURNAL, WEEKLY_LETTERS, WEEKLY_POSTS } from '$lib/learn/course';
	import { TONES } from '$lib/learn/tones';
	import { onMount } from 'svelte';

	import type { LearnProgress } from '$lib/server/learn';

	let { data }: { data: { progress: LearnProgress | null } } = $props();

	const GOAL = 30;
	const empty: LearnProgress = { done: [], ready: 0, xp: 0, streak: 0, todayXp: 0, today: '', week: { posts: 0, letters: 0, journal: 0 }, decided: [], next: LESSONS[0]?.id ?? null };
	const progress = $derived(data.progress ?? empty);
	const now = $derived(progress.today ? phaseOn(progress.today) : null);
	const decided = (q: string) => progress.decided.some((line) => line.includes(q));
	const date = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const done = $derived(new Set(progress.done));
	const total = LESSONS.length;
	// Zigzag like a trail: 0, right, 0, left.
	const swing = [0, 1, 0, -1];

	// Returning learners land on their next stop, not the top of the trail.
	onMount(() => {
		if (progress.done.length === 0) return;
		document.querySelector('.learn .node.is-current')?.scrollIntoView({ block: 'center' });
	});

	function state(id: string): 'done' | 'current' | 'open' | 'locked' {
		if (done.has(id)) return 'done';
		if (id === LETTER_ID) return 'open';
		return id === progress.next ? 'current' : 'locked';
	}
</script>

<main class="learn">
	<header class="learn-top gridded">
		<p class="page-head"><span>(02)</span><span>Quests · {progress.done.length} of {total}</span></p>
		<h1 class="title-light hero">Post like the greats, in <em class="serif">your</em> story</h1>
	</header>

	<div class="lstats" role="group" aria-label="Progress">
		<div class="lstat" class:is-hot={progress.todayXp > 0}>
			<b>{progress.streak}</b>
			<span>day streak</span>
		</div>
		<div class="lstat">
			<b>{progress.xp}</b>
			<span>XP · {Math.min(progress.todayXp, GOAL)} of {GOAL} today</span>
		</div>
		<div class="lstat">
			<b>{progress.ready}</b>
			<span>ready to post</span>
		</div>
	</div>
	<div class="goal-bar" role="progressbar" aria-label="Daily goal" aria-valuemin="0" aria-valuemax={GOAL} aria-valuenow={Math.min(progress.todayXp, GOAL)}>
		<span style:width="{Math.min(100, (progress.todayXp / GOAL) * 100)}%"></span>
	</div>

	<section class="week" aria-label="This week">
		<p class="tag">This week, every week</p>
		<ul class="rhythm">
			{#each [['Posts', progress.week.posts, WEEKLY_POSTS], ['Letter', progress.week.letters, WEEKLY_LETTERS], ['Journal days', progress.week.journal, WEEKLY_JOURNAL]] as [name, have, want] (name)}
				<li>
					<span class="rhythm-name">{name}</span>
					<span class="pips" aria-hidden="true">{#each Array(want) as _, i}<i class:is-on={i < Number(have)}></i>{/each}</span>
					<span class="rhythm-count">{Math.min(Number(have), Number(want))} / {want}</span>
				</li>
			{/each}
		</ul>
		<div class="two">
			<a class="pill-btn" href="/learn/journal"><span>Journal</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
			<a class="pill-btn" href="/learn/bank"><span>Bank · {progress.ready}</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
		</div>
	</section>

	{#if now}
		<section class="deadline" aria-label="Deadline and decisions">
			{#if now.section?.ends}
				<p class="tag">{progress.today < START_DAY ? 'Starts Dec 21' : `Week ${now.week}`} · {now.section.title.split(' · ').pop()}</p>
				<p class="title-light due"><em class="serif">{now.daysLeft}</em> {now.daysLeft === 1 ? 'day' : 'days'} to {date(now.section.ends)}</p>
				<p class="tag decide-tag">Decide before then</p>
				<ul class="decide">
					{#each now.section.decisions ?? [] as q (q)}
						<li>
							{#if decided(q)}
								<span class="decided"><span class="tick" aria-hidden="true">✓</span>{q}<span class="visually-hidden"> (decided)</span></span>
							{:else}
								<a href="/learn/journal?start={encodeURIComponent(`Decision: ${q}. I choose `)}">{q}<span class="go" aria-hidden="true">↗</span></a>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="tag">Week {now.week} · past the March checkpoint</p>
				<p class="title-light due">Keep the <em class="serif">rhythm</em></p>
				<p class="small muted" style="margin-top: 8px">Every format on the trail runs again, as often as you like.</p>
			{/if}
		</section>
	{/if}

	{#each COURSE as section, si (section.id)}
		<section class="course-section">
			<div class="band" style:--tone={TONES[section.units[0].tone].fill}>
				<p class="tag"><i class="dot" aria-hidden="true"></i>Part {si + 1}</p>
				<h2 class="title-light">{section.title}</h2>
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
										aria-label="{lesson.title}{s === 'done' ? ', done, make another' : ', start'}"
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
		<p class="lede finish">Every format is open. Run one again each week: a new piece, a new post.</p>
	{/if}
</main>

<style>
	.learn-top { padding-top: 4px; }
	.hero { margin-top: 12px; font-size: 34px; line-height: 1.02; max-width: 12ch; }
	.hero em { font-size: 1.08em; margin-left: 0.06em; }
	.lstats { margin-top: 24px; }
	.lstat.is-hot b { color: var(--accent); }
	.goal-bar { height: 3px; margin-top: 16px; background: var(--line); overflow: hidden; }
	.goal-bar span { display: block; height: 100%; background: var(--accent); transition: width 500ms var(--ease); }
	.week { margin-top: 32px; padding-top: 16px; border-top: 1px solid var(--ink); }
	.rhythm { list-style: none; margin-top: 8px; }
	.rhythm li { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.rhythm-name { flex: 1; font-weight: 500; }
	.rhythm-count { min-width: 44px; text-align: right; color: var(--muted); font-variant-numeric: tabular-nums; }
	.pips { display: flex; gap: 4px; }
	.pips i { width: 20px; height: 6px; border-radius: 99px; background: var(--fill); }
	.pips i.is-on { background: var(--accent); }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 24px; }
	.two .pill-btn { --h: 48px; padding-left: 16px; font-size: 15px; }
	.deadline { margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--ink); }
	.due { margin-top: 8px; font-size: 28px; line-height: 1.05; }
	.due em { font-size: 1.2em; }
	.decide-tag { margin-top: 24px; }
	.decide { list-style: none; margin-top: 8px; }
	.decide li { border-bottom: 1px solid var(--line); }
	.decide a, .decided { display: block; padding: 12px 0; line-height: 1.4; text-decoration: none; }
	.decided { color: var(--muted); }
	.go { margin-left: 6px; color: var(--muted); }
	.tick { margin-right: 8px; color: var(--accent); }

	.course-section { margin-top: 48px; }
	.band { padding-top: 16px; border-top: 1px solid var(--ink); }
	.band .tag { display: flex; align-items: center; gap: 8px; }
	.dot { width: 8px; height: 8px; border-radius: 2px; background: var(--tone); }
	.band h2 { margin-top: 8px; font-size: 28px; line-height: 1.05; }
	.band-sub { margin-top: 8px; font-size: 15px; line-height: 1.4; color: var(--muted); max-width: 34ch; }

	.unit { margin-top: 24px; }
	.unit-head { padding: 0; }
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
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		touch-action: manipulation;
		transition: transform 120ms var(--ease), border-bottom-width 120ms var(--ease);
	}
	.node.is-done { opacity: 0.92; }
	.node.is-current { outline: 4px solid var(--tone-tint); outline-offset: 5px; animation: breathe 2.4s ease-in-out infinite; }
	@keyframes breathe { 50% { outline-offset: 9px; } }
	.node:active { transform: translateY(4px); border-bottom-width: 2px; }
	.node:focus-visible { outline: 3px solid var(--ink); outline-offset: 4px; }
	.node.is-locked { background: var(--fill); color: var(--muted); border-bottom-color: var(--line); }
	.stop-label { display: flex; flex-direction: column; gap: 2px; font-size: 13px; line-height: 1.25; text-align: center; font-weight: 600; }
	.stop-model { font-size: 12px; font-weight: 400; color: var(--muted); }
	.bubble {
		position: absolute;
		top: -36px;
		padding: 5px 12px;
		border-radius: 99px;
		background: var(--ink);
		color: var(--bg);
		font-size: 12px;
		font-weight: 500;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		animation: bob 1.6s ease-in-out infinite;
	}
	@keyframes bob { 50% { transform: translateY(-4px); } }
	.finish { margin-top: 28px; text-align: center; }
</style>
