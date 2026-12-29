<script lang="ts">
	import { COURSE, LESSONS, LETTER_ID, phaseOn, START_DAY } from '$lib/learn/course';
	import { TONES } from '$lib/learn/tones';

	import { BOARD_POINTS as GOAL } from '$lib/learn/board';
	import type { LearnProgress } from '$lib/server/learn';

	type Trail = Omit<LearnProgress, 'belt' | 'followers' | 'trees' | 'dragons' | 'badges'>;
	let { data }: { data: { progress: Trail | null } } = $props();

	const empty: Trail = { done: [], ready: 0, xp: 0, streak: 0, todayXp: 0, days: [], board: null, today: '', worked: [], rest: { today: false, left: 0, spent: [] }, week: { posts: 0, letters: 0, journal: 0, quests: 0, trees: 0, fullFrom: null, ask: { trees: 6, journal: 5 } }, decided: [], next: LESSONS[0]?.id ?? null };
	const progress = $derived(data.progress ?? empty);
	const points = $derived(progress.board?.points ?? 0);
	const now = $derived(progress.today ? phaseOn(progress.today) : null);
	const decided = (q: string) => progress.decided.some((line) => line.includes(q));
	const date = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const done = $derived(new Set(progress.done));
	const nextLesson = $derived(LESSONS.find((l) => l.id === progress.next) ?? null);
	const total = LESSONS.length;
	// Zigzag like a trail: 0, right, 0, left.
	const swing = [0, 1, 0, -1];

	function state(id: string): 'done' | 'current' | 'open' | 'locked' {
		if (done.has(id)) return 'done';
		if (id === LETTER_ID) return 'open';
		return id === progress.next ? 'current' : 'locked';
	}
</script>

<main class="learn">
	<p class="page-head"><span>(02)</span><span>Quests · {progress.done.length} of {total}</span></p>
	<h1>Learn <span class="soft">post like the greats, in your story</span></h1>

	<div class="dash">
	<div class="dash-lead">
	<div class="hero-card">
		<p class="hero-lead">{nextLesson ? 'Next quest' : 'Every quest is open'}</p>
		<h2>{nextLesson ? nextLesson.title : 'Run a format again'}</h2>
		<p class="hero-body">{nextLesson ? `${nextLesson.format}. Modelled on ${nextLesson.model}.` : 'A new piece each week keeps the rhythm.'}</p>
		<a class="pill-btn" href={nextLesson ? `/learn/${nextLesson.id}` : '#trail'}>
			{nextLesson ? 'Start the quest' : 'Pick one below'}
			<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
		</a>
	</div>

	<div class="lstats" role="group" aria-label="Progress">
		<div class="lstat" class:is-hot={progress.todayXp > 0}>
			<b>{progress.streak}</b>
			<span>day streak</span>
		</div>
		<div class="lstat">
			<b>{progress.xp}</b>
			<span>XP · +{progress.todayXp} today</span>
		</div>
		<div class="lstat">
			<b>{progress.ready}</b>
			<span>ready to post</span>
		</div>
	</div>
	<div class="goal-bar" role="progressbar" aria-label="Today’s points" aria-valuemin="0" aria-valuemax={GOAL} aria-valuenow={points}>
		<span style:width="{(points / GOAL) * 100}%"></span>
	</div>

	<section class="section">
		<h2>Your writing</h2>
		<div class="rows">
			<a class="row" href="/learn/journal">
				<span class="row-n" aria-hidden="true">01</span>
				<div class="row-main"><p class="row-title">Journal</p><p class="row-sub">{progress.week.journal} of {progress.week.ask.journal} days this week</p></div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			<a class="row" href="/learn/bank">
				<span class="row-n" aria-hidden="true">02</span>
				<div class="row-main"><p class="row-title">Bank</p><p class="row-sub">Written and waiting to go out</p></div>
				<span class="row-end" class:is-hot={progress.ready > 0}>{progress.ready} ready</span>
			</a>
			<a class="row" href="/learn/formats">
				<span class="row-n" aria-hidden="true">03</span>
				<div class="row-main"><p class="row-title">Formats</p><p class="row-sub">Structures to copy on X, Instagram and YouTube</p></div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
		</div>
	</section>

	{#if now}
		<section class="section deadline" aria-label="Deadline and decisions">
			{#if now.section?.ends}
				<h2>{progress.today < START_DAY ? 'Starts Dec 21' : `Week ${now.week}`} · {now.section.title.split(' · ').pop()}</h2>
				<p class="due">{now.daysLeft} {now.daysLeft === 1 ? 'day' : 'days'} <span class="soft">to {date(now.section.ends)}</span></p>
				<p class="tag decide-tag">Decide before then</p>
				<ul class="decide">
					{#each now.section.decisions ?? [] as q, qi (q)}
						<li>
							<span class="row-n" aria-hidden="true">{String(qi + 1).padStart(2, '0')}</span>
							{#if decided(q)}
								<span class="decided"><span class="tick" aria-hidden="true">✓</span>{q}<span class="visually-hidden"> (decided)</span></span>
							{:else}
								<a href="/learn/journal?start={encodeURIComponent(`Decision: ${q}. I choose `)}">{q}<span class="go" aria-hidden="true">↗</span></a>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<h2>Week {now.week} · past the March checkpoint</h2>
				<p class="due">Keep the rhythm</p>
				<p class="small muted" style="margin-top: 8px">Every format on the trail runs again, as often as you like.</p>
			{/if}
		</section>
	{/if}
	</div>

	<div class="dash-rest">
	{#each COURSE as section, si (section.id)}
		<section class="course-section" id={si === 0 ? 'trail' : undefined}>
			<div class="band" style:--tone={TONES[section.units[0].tone].fill}>
				<p class="tag"><i class="dot" aria-hidden="true"></i>Part {String(si + 1).padStart(2, '0')}</p>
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
	</div>
	</div>
</main>

<style>
	.hero-card { margin-top: 24px; }
	.hero-card h2 { margin-top: 16px; font-size: 30px; line-height: 1.06; font-weight: 400; letter-spacing: -0.035em; color: inherit; }
	@media (min-width: 820px) { .hero-card { margin-top: 0; } }
	.lstats { margin-top: 24px; }
	.lstat.is-hot b { color: var(--accent); }
	.goal-bar { height: 3px; margin-top: 16px; background: var(--line); overflow: hidden; }
	.goal-bar span { display: block; height: 100%; background: var(--accent); transition: width 500ms var(--ease); }
	.due { margin-top: 8px; font-size: 34px; line-height: 1.04; letter-spacing: -0.035em; }
	.due .soft { color: color-mix(in srgb, var(--ink) 38%, transparent); }
	.decide-tag { margin-top: 24px; }
	.decide { list-style: none; margin-top: 8px; }
	.decide li { display: flex; align-items: baseline; border-bottom: 1px solid var(--line); }
	.decide a, .decided { flex: 1; display: block; padding: 12px 0; line-height: 1.4; text-decoration: none; }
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
