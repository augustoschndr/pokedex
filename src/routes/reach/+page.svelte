<script lang="ts">
	import { formatShort } from '$lib/calendar';
	import PageHead from '$lib/components/PageHead.svelte';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import ReachChart from '$lib/components/ReachChart.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import { RANGES } from '$lib/reach';
	import { compact, PLATFORM_NAME, WORDS } from '$lib/social';

	let { data } = $props();
	const link = (days: number, on: string | null = null) => `/reach?${new URLSearchParams({ days: String(days), ...(on && { on }) })}`;
	const change = (n: number | null) => (n === null ? '' : `${n > 0 ? '+' : ''}${n}%`);
	const before = $derived(`on the ${data.range.label} before`);
	const share = (n: number) => `${Math.round(n * 100)}%`;
	const said = (n: number) => (n > 0 && n < 0.005 ? '<1%' : share(n));
	const head = (text: string, day: string) => text.split('\n').find((line) => line.trim()) ?? `Post of ${formatShort(day)}`;
	const known = $derived(data.since.flatMap((s) => { const n = data.names.find((n) => n.key === s.key); return n ? `${n.handle} on ${PLATFORM_NAME[n.platform]} starts on ${formatShort(s.day)}` : []; }).join('; '));
	const best = $derived(data.formats[0]?.typical || 1);
</script>

<svelte:head><title>Reach · Pokedex</title></svelte:head>

{#snippet arrow()}<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>{/snippet}

<main>
	<PageHead n="04" text={data.range.label} />
	<Segments tab="/roadmap" at="/reach" />
	<div class="top">
		<h1>Reach <span class="soft">{data.on ? `${data.on.handle} on ${PLATFORM_NAME[data.on.platform]}` : 'on all your channels'}</span></h1>
		{#if data.names.length}
			<nav class="ranges" aria-label="Time">
				{#each RANGES as range (range.days)}
					<a class="chip" href={link(range.days, data.on?.key)} aria-current={range.days === data.range.days ? 'page' : undefined} data-sveltekit-noscroll data-sveltekit-replacestate>{range.label}</a>
				{/each}
			</nav>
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
				<div class="figures">
					<div class="big"><b>{data.views === null ? '?' : compact(data.views)}</b><span>{data.views === null ? 'views not given' : 'views'}</span>{#if data.viewsChange !== null}<small>{change(data.viewsChange)} {before}</small>{/if}</div>
					<div><b>{data.posts}</b><span>{data.posts === 1 ? 'post' : 'posts'}</span>{#if data.postsChange !== null}<small>{change(data.postsChange)}</small>{/if}</div>
					{#if data.typical !== null}<div><b>{compact(Math.round(data.typical))}</b><span>typical post</span></div>{/if}
				</div>
				{#if data.posts}{#key `${data.range.days} ${data.on?.key}`}<ReachChart columns={data.columns} unit={data.range.unit} />{/key}{:else}<p class="lede empty">Nothing went out in this time.</p>{/if}
			</section>

			{#if data.tip}
				<div class="hero-card">
					<p class="hero-lead">Do more of this</p>
					<h2>{data.tip.title}</h2>
					<p class="hero-body">{data.tip.body}</p>
					<dl class="versus" aria-label="Views of a typical post, last 12 months">
						{#each data.tip.versus as v (v.platform)}
							<div><dt>{PLATFORM_NAME[v.platform]}</dt><dd>{compact(Math.round(v.typical))} a post</dd><span class="track"><i style:width="{Math.max(1, (v.typical / data.tip.versus[0].typical) * 100)}%"></i></span></div>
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
					{#if data.on}<a class="all" href={link(data.range.days)} data-sveltekit-noscroll data-sveltekit-replacestate>Show all channels</a>{:else}<p class="meta hint">What you put in, and the views it brought. Tap one to see it alone.</p>{/if}
					<ul class="rows">
						{#each data.channels as c (c.key)}
							<li>
								<a class="row channel" href={link(data.range.days, c.key)} aria-current={data.on?.key === c.key ? 'true' : undefined} data-sveltekit-noscroll data-sveltekit-replacestate>
									<span class="line"><span class="row-title"><PlatformIcon platform={c.platform} />{c.account}</span><span class="row-end">{#if c.typical !== null}{compact(Math.round(c.typical))} a post{/if}</span></span>
									<span class="pair"><span>{c.posts} {c.posts === 1 ? 'post' : 'posts'}</span><span class="track"><i style:width={share(c.postShare)}></i></span><span class="pct">{said(c.postShare)}</span></span>
									{#if c.views === null}<span class="row-sub">Its views are not given</span>{:else}<span class="pair"><span>{compact(c.views)} views</span><span class="track"><i style:width={share(c.viewShare)} style:background="var(--c-{c.platform})"></i></span><span class="pct">{said(c.viewShare)}</span></span>{/if}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if data.formats.length}
				<section class="section">
					<h2>What works</h2>
					<p class="meta hint">Views of a typical post, by format.</p>
					<ol class="rows">
						{#each data.formats as f (f.key)}
							<li class="row format">
								<span class="line"><span class="row-title"><PlatformIcon platform={f.platform} /><span class="cap">{WORDS[f.kind]}</span></span><b>{compact(Math.round(f.typical))}</b></span>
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
									<span class="row-end score"><b>{compact(post.views ?? 0)}</b>{#if post.times && post.times >= 1.5}<span class="is-hot">{post.times.toFixed(1)}× usual</span>{/if}</span>
								</a>
							</li>
						{/each}
					</ol>
				</section>
			{/if}

			{#if (data.claude && !data.on) || data.lines.length}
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
		<p class="small muted note">Views are counted on the day the post went out, and each channel has its own way to count one. The same person can be in there more than once.{#if known}{' '}Older posts are not known here: {known}.{/if}</p>
	{/if}
</main>

<style>
	.ranges { display: flex; gap: 8px; margin-top: 20px; }
	.ranges .chip { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 500; text-decoration: none; white-space: nowrap; }
	.ranges .chip[aria-current] { background: var(--ink); color: var(--bg); }
	.panel { margin-top: 28px; }
	.figures { display: flex; align-items: flex-start; gap: 24px; }
	.figures > div { display: grid; }
	.figures .big { flex: 1; }
	.figures b { font-size: 26px; font-weight: 400; line-height: 48px; letter-spacing: -0.035em; }
	.figures .big b { font-size: 56px; letter-spacing: -0.05em; }
	.figures span { margin-top: 6px; font-family: var(--mono); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
	.figures small { margin-top: 6px; font-size: 13px; color: var(--muted); }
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
	.all { display: inline-flex; align-items: center; min-height: 44px; font-size: 14px; font-weight: 500; color: var(--accent); }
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
	@media (max-width: 359px) { .ranges .chip { padding: 0 12px; } .figures { gap: 16px; } .figures .big b { font-size: 44px; } }
	@media (min-width: 744px) {
		.panel, .more > .section { border: var(--hairline) solid var(--line); border-radius: 20px; background: var(--card); padding: 24px; }
		.panel, .hero-card { margin-top: 0; }
		.top { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px 24px; }
		.ranges { margin-top: 0; }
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
</style>
