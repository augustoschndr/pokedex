<script lang="ts">
	import { afterNavigate, goto } from '$app/navigation';
	import { navigating } from '$app/state';
	import { formatShort } from '$lib/calendar';
	import PageHead from '$lib/components/PageHead.svelte';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import ReachChart from '$lib/components/ReachChart.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import { metricWord, RANGES } from '$lib/reach';
	import { compact, PLATFORM_NAME, WORDS } from '$lib/social';

	let { data } = $props();
	/** What is picked. While a change loads, already the new view, so a second quick tap adds to it. */
	const view = $derived.by(() => {
		const to = navigating.to?.url;
		if (to?.pathname !== '/reach' || !to.search) return { days: data.range.days as number, on: data.on, by: data.by, kind: data.kind };
		const on = to.searchParams.getAll('on');
		return { days: Number(to.searchParams.get('days')), on: on.length ? on : null, by: to.searchParams.get('by') as typeof data.by, kind: to.searchParams.get('kind') as typeof data.kind };
	});
	/** The address of this view with one thing changed. */
	function link(change: Partial<typeof view> = {}) {
		const { days, on, by, kind } = { ...view, ...change };
		return `/reach?${new URLSearchParams([['days', String(days)], ['by', by], ...(kind ? [['kind', kind]] : []), ...(on ?? []).map((key) => ['on', key])])}`;
	}
	/** From all to one, then one more or one less. */
	const toggled = (key: string) => (view.on?.includes(key) ? view.on.filter((k) => k !== key) : [...(view.on ?? []), key]);
	/** Your handle is the same on most channels, so the only account on a platform goes by the platform's name. X's icon is its name. */
	const alone = (platform: string) => data.picks.filter((n) => n.platform === platform).length === 1;
	const where = $derived.by(() => {
		const some = data.names.filter((n) => data.on?.includes(n.key));
		if (!some.length) return 'on all your channels';
		return some.length === 1 ? `${some[0].handle} on ${PLATFORM_NAME[some[0].platform]}` : `on ${some.length} of your channels`;
	});
	/** The channels fade out where the row goes on, and the picked one is in sight when the page opens. */
	function row(node: HTMLElement) {
		const fade = () => {
			node.style.setProperty('--l', `${Math.min(48, Math.max(0, node.scrollLeft))}px`);
			node.style.setProperty('--r', `${Math.min(48, Math.max(0, node.scrollWidth - node.clientWidth - node.scrollLeft))}px`);
		};
		const on = node.querySelector<HTMLElement>('[aria-current]');
		if (on) node.scrollLeft = on.offsetLeft - node.offsetLeft - (node.clientWidth - on.offsetWidth) / 2;
		const size = new ResizeObserver(fade);
		size.observe(node);
		node.addEventListener('scroll', fade, { passive: true });
		return () => {
			size.disconnect();
			node.removeEventListener('scroll', fade);
		};
	}
	// Here and not on the server, as a link you only hover is loaded there too.
	afterNavigate(({ to }) => {
		if (to?.url.pathname === '/reach' && to.url.search) document.cookie = `pokedex_reach=${encodeURIComponent(to.url.search.slice(1))}; Path=/reach; Max-Age=31536000; SameSite=Lax`;
	});
	const before = $derived(`on the ${data.range.label} before`);
	const share = (n: number) => `${Math.round(n * 100)}%`;
	const said = (n: number) => (n > 0 && n < 0.005 ? '<1%' : share(n));
	const head = (text: string, day: string) => text.split('\n').find((line) => line.trim()) ?? `Post of ${formatShort(day)}`;
	const known = $derived(data.since.flatMap((s) => { const n = data.names.find((n) => n.key === s.key); return n ? `${n.handle} on ${PLATFORM_NAME[n.platform]} starts on ${formatShort(s.day)}` : []; }).join('; '));
	const WORD = { views: 'Views', likes: 'Likes', replies: 'Replies' };
	const best = $derived(data.formats[0]?.typical || 1);
</script>

<svelte:head><title>Reach · Pokedex</title></svelte:head>

{#snippet arrow()}<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>{/snippet}

<main>
	<PageHead n="04" text={data.range.label} />
	<div class="head">
		<Segments tab="/roadmap" at="/reach" />
		<h1>Reach <span class="soft">{where}</span></h1>
		{#if data.picks.length > 1}
			<nav class="channels" aria-label="Channels" data-drag {@attach row}>
				<a class="chip" href={link({ on: null })} aria-current={view.on ? undefined : 'true'} data-sveltekit-noscroll data-sveltekit-keepfocus data-sveltekit-replacestate>All</a>
				{#each data.picks as name (name.key)}
					<a class="chip" href={link({ on: toggled(name.key) })} aria-current={view.on?.includes(name.key) ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-keepfocus data-sveltekit-replacestate><PlatformIcon platform={name.platform} named={alone(name.platform) && name.platform !== 'x'} />{alone(name.platform) ? (name.platform === 'x' ? '' : PLATFORM_NAME[name.platform]) : name.handle}</a>
				{/each}
			</nav>
		{/if}
		{#if data.names.length}
			<div class="also">
				<nav class="ranges" aria-label="Time">
					{#each RANGES as range (range.days)}
						<a href={link({ days: range.days })} aria-label={range.label} aria-current={range.days === view.days ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-keepfocus data-sveltekit-replacestate>{range.short}</a>
					{/each}
				</nav>
				{#if data.kinds.length > 1}
					<label class="chip kind" class:is-on={view.kind}>
						<span class="visually-hidden">Format</span>
						<select value={view.kind ?? ''} onchange={(e) => goto(link({ kind: (e.currentTarget.value || null) as typeof data.kind }), { noScroll: true, replaceState: true, keepFocus: true })}>
							<option value="">All formats</option>
							{#each data.kinds as kind (kind)}<option value={kind}>{WORDS[kind][0].toUpperCase() + WORDS[kind].slice(1)}</option>{/each}
						</select>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6.5 8 10.5l4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
					</label>
				{/if}
			</div>
		{/if}
	</div>

	{#if !data.names.length}
		<p class="lede" style="margin-top: 12px">Connect X, Instagram, YouTube or TikTok, and this page shows how far your posts go and what to post more of.</p>
		<a class="pill" style="margin-top: 16px" href="/settings/accounts">Connect accounts</a>
	{:else}
		{#each data.names.filter((n) => n.problem) as name (name.key)}
			<p class="error" role="alert">{name.handle} on {PLATFORM_NAME[name.platform]} is not being read: {name.problem}. <a href="/settings/accounts">Fix it in Accounts</a></p>
		{/each}

		<div class="first" class:is-alone={!data.tip}>
			<section class="panel" aria-label="Views and posts">
				<nav class="figures" aria-label="What to count">
					{#each data.totals as t (t.by)}
						<a href={link({ by: t.by })} aria-current={t.by === view.by ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-keepfocus data-sveltekit-replacestate><b>{t.count === null ? '?' : compact(t.count)}</b><span>{metricWord(t.by, t.count ?? 0)}</span></a>
					{/each}
				</nav>
				{#if data.posts}<p class="sum"><b>{data.posts} {data.posts === 1 ? 'post' : 'posts'}</b>{#if data.typical !== null}, {compact(data.typical)} {metricWord(data.by, data.typical)} on a typical one{/if}.{#if data.countChange !== null}{' '}{WORD[data.by]} {data.countChange ? `${data.countChange < 0 ? 'down' : 'up'} ${Math.abs(data.countChange)}% ${before}` : `the same as in the ${data.range.label} before`}.{/if}</p>{/if}
				{#if data.posts}{#key [data.range.days, data.by, data.kind, data.on].join()}<ReachChart columns={data.columns} unit={data.range.unit} by={data.by} />{/key}{:else}<p class="lede empty">Nothing in this view. Try a longer time or another format.</p>{/if}
			</section>

			{#if data.tip}
				<div class="hero-card">
					<p class="hero-lead">Do more of this</p>
					<h2>{data.tip.title}</h2>
					<p class="hero-body">{data.tip.body}</p>
					<dl class="versus" aria-label="{WORD[data.by]} of a typical post, last 12 months">
						{#each data.tip.versus as v (v.platform)}
							<div><dt>{PLATFORM_NAME[v.platform]}</dt><dd>{compact(v.typical)} a post</dd><span class="track"><i style:width="{Math.max(1, (v.typical / data.tip.versus[0].typical) * 100)}%"></i></span></div>
						{/each}
					</dl>
					{#if data.tip.piece}
						<p class="waiting">Written and waiting: {data.tip.piece.title}</p>
						<a class="pill-btn" href="/roadmap/{data.tip.piece.id}">Open the post{@render arrow()}</a>
					{:else}
						<a class="pill-btn" href="/learn/formats#{data.tip.platform === 'tiktok' ? 'ig-reel' : data.tip.platform}">Pick a format{@render arrow()}</a>
					{/if}
				</div>
			{/if}
		</div>

		<div class="more">
			{#if data.channels.length > 1 || data.on}
				<section class="section">
					<h2>Channels</h2>
					<p class="meta hint">What you put in, and the {data.by} it brought. Tap one to see it alone.</p>
					<ul class="rows">
						{#each data.channels as c (c.key)}
							<li>
								<a class="row channel" href={link({ on: [c.key] })} aria-current={data.on?.includes(c.key) ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-keepfocus data-sveltekit-replacestate>
									<span class="line"><span class="row-title"><PlatformIcon platform={c.platform} />{c.account}</span><span class="row-end">{#if c.typical !== null}{compact(c.typical)} a post{/if}</span></span>
									<span class="pair"><span>{c.posts} {c.posts === 1 ? 'post' : 'posts'}</span><span class="track"><i style:width={share(c.postShare)}></i></span><span class="pct">{said(c.postShare)}</span></span>
									{#if c.count === null}<span class="row-sub">Its {data.by} are not given</span>{:else}<span class="pair"><span>{compact(c.count)} {metricWord(data.by, c.count)}</span><span class="track"><i style:width={share(c.share)} style:background="var(--c-{c.platform})"></i></span><span class="pct">{said(c.share)}</span></span>{/if}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if data.formats.length}
				<section class="section">
					<h2>What works</h2>
					<p class="meta hint">{WORD[data.by]} of a typical post, by format.</p>
					<ol class="rows">
						{#each data.formats as f (f.key)}
							<li class="row format">
								<span class="line"><span class="row-title"><PlatformIcon platform={f.platform} /><span class="cap">{WORDS[f.kind]}</span></span><b>{compact(f.typical)}</b></span>
								<span class="track"><i style:width="{Math.max(1, (f.typical / best) * 100)}%" style:background="var(--c-{f.platform})"></i></span>
								<span class="row-sub">{f.posts} posts, last on {formatShort(f.last)}</span>
							</li>
						{/each}
					</ol>
				</section>
			{/if}

			{#if data.top.length}
				<section class="section">
					<h2>Best posts</h2>
					<ol class="rows">
						{#each data.top as post, i (`${post.platform}:${post.id}`)}
							<li>
								<a class="row" href="/published/{post.platform}/{post.id}">
									<span class="row-n" aria-hidden="true">{i + 1}</span>
									<span class="shot">{#if post.picture}<img src="/api/v1/media/{post.picture}" alt="" loading="lazy" decoding="async" />{:else}<PlatformIcon platform={post.platform} size={18} named />{/if}</span>
									<span class="row-main"><span class="row-title clamp">{head(post.text, post.day)}</span><span class="row-sub">{PLATFORM_NAME[post.platform]}, {formatShort(post.day)}</span></span>
									<span class="row-end score"><b>{compact(post.count ?? 0)}</b>{#if data.by === 'views' && post.times && post.times >= 1.5}<span class="is-hot">{post.times.toFixed(1)}× usual</span>{/if}</span>
								</a>
							</li>
						{/each}
					</ol>
				</section>
			{/if}

			{#if !data.kind && data.by === 'views' && ((data.claude && !data.on) || data.lines.length)}
				<section class="section">
					<h2>Reading</h2>
					{#if data.claude && !data.on}
						<p class="claude">{data.claude.text}</p>
						<p class="small muted by">Claude, {formatShort(data.claude.day)}</p>
					{/if}
					{#if data.lines.length}
						<ul class="facts">{#each data.lines as line (line)}<li>{line}</li>{/each}</ul>
					{/if}
				</section>
			{/if}
		</div>
		<p class="small muted note">Everything is counted on the day the post went out, and each channel has its own way to count a view. The same person can be in there more than once.{#if known}{' '}Older posts are not known here: {known}.{/if}</p>
	{/if}
</main>

<style>
	.head { display: grid; grid-template-columns: minmax(0, 1fr); }
	.head h1 { overflow-wrap: anywhere; }
	/* One row that slides sideways, on a phone out to the edge of the screen. The 4px keep the focus ring whole. */
	.channels { display: flex; gap: 8px; margin: 16px calc(var(--pad) * -1) -4px; padding: 4px var(--pad); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; mask-image: linear-gradient(to right, transparent, #000 var(--l, 0px), #000 calc(100% - var(--r, 0px)), transparent); }
	.channels::-webkit-scrollbar { display: none; }
	.channels .chip, .kind { flex: none; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; transition: opacity 110ms var(--ease); }
	.channels .chip[aria-current], .kind.is-on { background: var(--ink); color: var(--bg); }
	.also { display: flex; justify-content: space-between; gap: 8px; margin-top: 12px; }
	.ranges { display: flex; padding: 0 3px; border-radius: 999px; background: var(--fill); }
	.ranges a { display: grid; place-items: center; min-width: 48px; min-height: 44px; border-radius: 999px; background-clip: content-box; padding: 3px 0; color: var(--ink); font-size: 14px; font-weight: 500; text-decoration: none; transition: opacity 110ms var(--ease); }
	.ranges a[aria-current] { background-color: var(--card); font-weight: 600; }
	.kind { position: relative; padding: 0; }
	.kind select { appearance: none; min-height: 44px; margin: 0; padding: 0 36px 0 16px; border: 0; border-radius: 999px; background: none; color: inherit; font: inherit; font-size: 16px; }
	.kind option { background: var(--card); color: var(--ink); }
	.kind svg { position: absolute; right: 14px; pointer-events: none; }
	.channels a:active, .ranges a:active, .figures a:active { opacity: 0.55; }
	.panel { margin-top: 28px; }
	.figures { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin: 0 -12px; }
	.figures a { display: grid; padding: 10px 12px; border-radius: 14px; color: var(--ink); text-decoration: none; transition: opacity 110ms var(--ease); }
	.figures a[aria-current] { background: var(--fill); }
	.figures b { font-size: 34px; font-weight: 400; line-height: 40px; letter-spacing: -0.045em; font-variant-numeric: tabular-nums; }
	.figures span { margin-top: 2px; font-family: var(--mono); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
	.sum { margin-top: 12px; font-size: 14px; line-height: 1.4; color: var(--muted); }
	.sum b { font-weight: 600; color: var(--ink); }
	.empty { margin-top: 24px; }
	.hero-card { margin-top: 28px; }
	.hero-card h2 { margin-top: 16px; font-size: 30px; line-height: 1.06; letter-spacing: -0.035em; color: inherit; }
	.versus { display: grid; gap: 14px; margin: 24px 0 0; font-size: 14px; }
	.versus div { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
	.versus dd { margin: 0; font-variant-numeric: tabular-nums; }
	.versus .track { grid-column: 1 / -1; background: color-mix(in srgb, currentColor 16%, transparent); }
	.versus .track i { background: currentColor; }
	.waiting { margin-top: 16px; padding-top: 16px; border-top: 1px solid color-mix(in srgb, currentColor 20%, transparent); font-size: 14px; line-height: 1.4; overflow-wrap: anywhere; }
	.hint { margin: 8px 0 0; }
	li:last-child > .row, li.row:last-child { border-bottom: 0; }
	.channel, .format { display: grid; gap: 8px; padding: 16px 0; }
	.channel[aria-current] .row-title { color: var(--accent); }
	.line { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.line .row-title { display: flex; align-items: center; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
	.line b, .score b { font-weight: 500; font-variant-numeric: tabular-nums; }
	.cap::first-letter { text-transform: uppercase; }
	.cap { display: inline-block; }
	.pair { display: grid; grid-template-columns: 88px minmax(0, 1fr) 36px; align-items: center; gap: 12px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
	.pct { text-align: right; }
	.track { display: block; height: 8px; border-radius: 2px 4px 4px 2px; background: var(--fill); overflow: hidden; }
	.track i { display: block; height: 100%; min-width: 2px; border-radius: 0 4px 4px 0; background: color-mix(in srgb, var(--ink) 45%, transparent); }
	.shot { flex: none; display: grid; place-items: center; width: 44px; height: 55px; overflow: hidden; border-radius: 8px; background: var(--fill); color: var(--muted); }
	.shot img { width: 100%; height: 100%; object-fit: cover; }
	.row-title, .row-sub { display: block; }
	.clamp { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; }
	.score { flex-direction: column; align-items: flex-end; gap: 2px; font-size: 13px; }
	.score b { font-size: 16px; color: var(--ink); }
	.is-hot { color: var(--accent); }
	.claude { margin-top: 12px; font-size: 18px; line-height: 1.45; letter-spacing: -0.01em; white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty; }
	.by { margin-top: 12px; }
	.facts { margin-top: 12px; list-style: none; }
	.facts li { padding: 12px 0; border-bottom: 1px solid var(--line); line-height: 1.4; overflow-wrap: anywhere; }
	.facts li:last-child { border-bottom: 0; }
	.by + .facts { border-top: 1px solid var(--line); }
	.note { margin-top: 24px; max-width: 60ch; }
	@media (min-width: 744px) {
		.panel, .more > .section { border: var(--hairline) solid var(--line); border-radius: 20px; background: var(--card); padding: 24px; }
		.panel, .hero-card { margin-top: 0; }
		.head { grid-template: 'views also' 'title title' 'channels channels' / minmax(0, 1fr) auto; column-gap: 24px; }
		.head > :global(.segments) { grid-area: views; }
		.head h1 { grid-area: title; }
		.channels { grid-area: channels; justify-self: start; max-width: calc(100% + 8px); margin-inline: -4px; padding: 4px; }
		.also { grid-area: also; align-self: start; margin: 4px 0 0; }
		.first { display: grid; gap: 16px; margin-top: 20px; }
		.more { margin-top: 16px; }
		.more > .section { margin: 0 0 16px; }
	}
	@media (min-width: 820px) {
		.first:not(.is-alone) { grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); }
		.hero-card { display: flex; flex-direction: column; }
		.hero-card .pill-btn { margin-top: 0; }
		.versus { margin: auto 0; padding: 24px 0; }
		.hero-card .waiting { margin: 0 0 24px; }
		.more { columns: 2; column-gap: 16px; }
		.more > .section { break-inside: avoid; }
	}
	@media (min-width: 1100px) {
		.head { column-gap: 16px; grid-template: 'views views also' 'title channels channels' / minmax(0, auto) minmax(0, 1fr) auto; }
		.channels { align-self: end; justify-self: end; gap: 6px; }
		.channels .chip { padding: 0 14px; }
	}
	@media (pointer: fine) { .kind select { font-size: 14px; } }
	@media (max-width: 359px) { .ranges a { min-width: 40px; } .kind select { padding-left: 12px; } }
</style>
