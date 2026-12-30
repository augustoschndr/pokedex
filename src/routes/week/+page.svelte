<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import PostThumb from '$lib/components/PostThumb.svelte';
	import WeekStrip from '$lib/components/WeekStrip.svelte';
	import { WEEKLY_LETTERS, WEEKLY_POSTS, WEEKLY_QUESTS, WEEKLY_TREES } from '$lib/learn/course';

	let { data } = $props();
	// Trees and quests join from the first whole week with a list.
	const from = $derived(data.rhythm.fullFrom);
	const full = $derived(from !== null && data.today >= from);
	const rhythm = $derived([
		...(full ? [{ name: 'Trees', one: 'Tree', many: 'Trees', have: Math.min(data.rhythm.trees, data.rhythm.ask.trees), want: data.rhythm.ask.trees, href: '/today' }] : []),
		{ name: 'Posts', one: 'post', many: 'posts', have: Math.min(data.rhythm.posts, WEEKLY_POSTS), want: WEEKLY_POSTS, href: '/roadmap' },
		{ name: 'Letter', one: 'Letter', many: 'Letters', have: Math.min(data.rhythm.letters, WEEKLY_LETTERS), want: WEEKLY_LETTERS, href: '/learn/q-letter' },
		{ name: 'Journal days', one: 'journal day', many: 'journal days', have: Math.min(data.rhythm.journal, data.rhythm.ask.journal), want: data.rhythm.ask.journal, href: '/learn/journal' },
		...(full ? [{ name: 'Quests', one: 'quest', many: 'quests', have: Math.min(data.rhythm.quests, WEEKLY_QUESTS), want: WEEKLY_QUESTS, href: '/learn' }] : [])
	]);
	const missing = $derived(rhythm.filter((r) => r.have < r.want).map((r) => `${r.want - r.have} ${r.want - r.have === 1 ? r.one : r.many}`));
	const ask = $derived(missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0]);
	const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });
	const busy = $derived(data.days.filter((d) => d.posts.length || d.tasks.length));
</script>

<main class="cols week">
	<PageHead n="02" text={data.dateLabel || 'Week'} />
	<h1>
		This week
		{#if data.phase}<span class="soft">{data.phase.daysLeft} {data.phase.daysLeft === 1 ? 'day' : 'days'} left in {data.phase.title}</span>{/if}
	</h1>

	<div class="strip"><WeekStrip days={data.days} today={data.today} /></div>
	{#if from}<a class="text-btn" href="/today/off">Days off</a>{/if}

	<section class="hero-card dragon" aria-label="Rhythm">
		<div class="dragon-top">
			<div>
				<p class="hero-lead">The week’s challenge</p>
				<h2>{missing.length ? 'This week’s dragon' : 'The dragon is yours'}</h2>
				<p class="hero-body">{missing.length ? `${ask} to go.` : 'Everything the week asked for, done.'}</p>
				{#if from && !full}<p class="hero-body">From {weekday(from)} {Number(from.slice(8))} it also takes {WEEKLY_TREES} Trees and {WEEKLY_QUESTS} quests.</p>{/if}
			</div>
			<img class:is-asleep={missing.length} src="/cards/dragon-big.webp" alt="" width="128" height="128" />
		</div>
		<div class="beats">
			{#each rhythm as r (r.name)}
				<a class="beat" href={r.href}>
					<span class="pips" aria-hidden="true">{#each Array(r.want) as _, i}<i class:is-on={i < r.have}></i>{/each}</span>
					<span class="beat-line"><span>{r.name}</span><b>{r.have}/{r.want}</b></span>
				</a>
			{/each}
		</div>
	</section>

	<section class="section days">
		<h2>Day by day</h2>
		{#if data.intro && !busy.length}<p class="meta" style="margin-top: 8px">{data.intro}</p>{/if}
		{#each busy as d (d.day)}
			<div class="day" class:is-today={d.day === data.today} class:is-past={d.day < data.today}>
				<p class="date"><b>{Number(d.day.slice(8))}</b><span>{d.day === data.today ? 'Today' : weekday(d.day)}</span></p>
				<div class="items">
					{#each d.posts as post (post.id)}
						<a class="item" href="/roadmap/{post.id}">
							<PostThumb thumb={post.thumb} channel={post.channel} />
							<div class="row-main"><p class="row-title">{post.title}</p><p class="row-sub">{post.channel ?? 'Post'}{post.posted ? ' · posted' : d.day < data.today ? ' · late' : ''}</p></div>
							{#if post.posted}<svg class="tick" width="20" height="20" viewBox="0 0 20 20" fill="none" role="img" aria-label="Done"><path d="M4.5 10.5l3.7 3.7 7.3-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
							{:else if post.due}<span class="now">Post it</span>{/if}
						</a>
					{/each}
					{#each d.tasks as task (task.kind + task.id)}
						<a class="item task" class:done={task.done} href={task.href}>
							<span class="dot" aria-hidden="true"></span>
							<div class="row-main"><p class="row-title">{task.title}{#if task.done}<span class="visually-hidden">, done</span>{/if}</p>{#if task.slipped && task.movedFrom}<p class="row-sub">Moved from {task.movedFrom}</p>{/if}</div>
						</a>
					{/each}
				</div>
			</div>
		{:else}
			<p class="meta" style="margin-top: 8px">No posts or tasks have a day this week.</p>
		{/each}
	</section>

	<section class="section">
		<h2>The longer view</h2>
		<div class="rows">
			<a class="row" href="/plan">
				<div class="row-main"><p class="row-title">Missions</p><p class="row-sub">The plan, and what each part needs</p></div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
			<a class="row" href="/learn">
				<div class="row-main"><p class="row-title">Deadlines and decisions</p><p class="row-sub">On the Learn trail</p></div>
				<span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</a>
		</div>
	</section>
</main>

<style>
	.strip { margin-top: 24px; }
	.dragon { margin-top: 24px; padding-bottom: 12px; }
	/* The week itself on the left, what is in it on the right. */
	@media (min-width: 820px) {
		.week { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); grid-template-rows: repeat(4, auto) 1fr; column-gap: 24px; align-items: start; columns: auto; }
		.week > :global(.page-head), .week > h1 { grid-column: 1 / -1; }
		.week > .strip { margin-top: 0; }
		.week > .days { grid-column: 2; grid-row: 3 / span 3; }
		.dragon { margin-bottom: 16px; }
	}
	.dragon-top { display: flex; align-items: center; gap: 12px; }
	.dragon-top > div { flex: 1; min-width: 0; }
	.dragon h2 { margin-top: 12px; font-family: var(--font); font-size: 26px; font-weight: 400; line-height: 1.08; letter-spacing: -0.035em; }
	.dragon-top img { flex: none; width: 128px; height: 128px; margin: -12px -12px -8px 0; }
	/* Asleep until the week is whole: the same figure in stone. */
	.is-asleep { filter: grayscale(1) brightness(0.8) contrast(0.92); }
	@media (max-width: 359px) { .dragon-top img { width: 96px; height: 96px; } }
	.beats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 20px; margin-top: 20px; }
	.beat:first-child { grid-column: 1 / -1; }
	.beat { display: block; min-height: 44px; padding-top: 4px; color: inherit; text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); }
	.beat:active, .item:active { opacity: 0.55; }
	.pips { display: flex; gap: 4px; }
	.pips i { flex: 1; height: 6px; border-radius: 99px; background: color-mix(in srgb, var(--bg) 22%, transparent); }
	.pips i.is-on { background: #a9c5f0; }
	:global([data-theme='dark']) .pips i.is-on { background: #2443c9; }
	.beat-line { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 6px; margin-top: 8px; font-size: 13px; line-height: 1.35; }
	.beat-line span { opacity: 0.78; white-space: nowrap; }
	.beat-line b { font-weight: 500; font-variant-numeric: tabular-nums; }
	.day { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.day:last-child { border-bottom: 0; }
	.date { flex: none; width: 48px; padding-top: 6px; }
	.date b { display: block; font-size: 28px; font-weight: 400; line-height: 1; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
	.date span { display: block; margin-top: 6px; font-family: var(--mono); font-size: 11px; text-transform: uppercase; color: var(--muted); }
	.is-today .date, .is-today .date span { color: var(--accent); }
	.is-past .date { color: var(--muted); }
	.items { flex: 1; min-width: 0; }
	.item { display: flex; align-items: center; gap: 12px; min-height: 60px; color: inherit; text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); }
	.item.task { min-height: 48px; }
	.tick { flex: none; color: var(--accent); }
	.now { flex: none; padding: 6px 12px; border-radius: 99px; background: var(--accent); color: var(--bg); font-size: 14px; font-weight: 500; }
	.dot { flex: none; width: 8px; height: 8px; margin: 0 27px; border-radius: 50%; background: color-mix(in srgb, var(--ink) 28%, transparent); }
	.item.done .dot { background: var(--accent); }
	.item.done .row-title { color: var(--ink-soft); text-decoration: line-through; text-decoration-thickness: 1px; }
	.item + .item { margin-top: 6px; }
</style>
