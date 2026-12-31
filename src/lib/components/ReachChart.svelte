<script lang="ts">
	import { ceiling, metricWord, ORDER, type Metric, type reach } from '$lib/reach';
	import { compact, PLATFORM_NAME } from '$lib/social';
	import PlatformIcon from './PlatformIcon.svelte';

	/** Views, likes or replies on top, posts below, on the same days: how much went out, and what it brought. */
	let { columns, unit, by }: { columns: ReturnType<typeof reach>['columns']; unit: 'day' | 'week' | 'month'; by: Metric } = $props();

	const tallest = $derived(columns.reduce((best, c, i) => ((c.count ?? 0) - (columns[best].count ?? 0) || c.posts - columns[best].posts) > 0 ? i : best, 0));
	// Starts on the best one. The page makes a new chart for another range or channel.
	let picked = $derived(tallest);
	const at = $derived(columns[picked] ?? columns[0]);
	const top = $derived(ceiling(Math.max(...columns.map((c) => c.count ?? 0))));
	const most = $derived(Math.max(1, ...columns.map((c) => c.posts)));
	const shown = $derived(ORDER.filter((platform) => columns.some((c) => c.parts.some((p) => p.platform === platform))));
	const every = $derived(unit === 'month' ? 1 : unit === 'week' ? 4 : 7);
	const title = $derived(at.best?.text.split('\n').find((line) => line.trim()) ?? 'Without words');
	const posts = (n: number) => `${n} ${n === 1 ? 'post' : 'posts'}`;

	function pick(event: PointerEvent & { currentTarget: HTMLElement }) {
		// A mouse picks as it passes, a finger when it touches or drags.
		const { left, width } = event.currentTarget.getBoundingClientRect();
		picked = Math.max(0, Math.min(columns.length - 1, Math.floor(((event.clientX - left) / width) * columns.length)));
	}
</script>

<div class="now">
	<p class="when"><span>{at.name}</span>{#if picked === tallest && at.count}<span class="tag">Best {unit}</span>{/if}</p>
	<p class="sum">{#if at.count === null}No {by} given yet for {posts(at.posts)}{:else}<b>{compact(at.count)}</b> {metricWord(by, at.count)} from {posts(at.posts)}{/if}</p>
	{#if at.best}
		<a class="best" href="/published/{at.best.platform}/{at.best.id}"><PlatformIcon platform={at.best.platform} size={14} /><span class="title">{title}</span>{#if at.best.count !== null}<span class="n">{compact(at.best.count)}</span>{/if}</a>
	{:else}
		<p class="best is-empty">{at.unknown ? 'No posts known this far back.' : 'Nothing went out.'}</p>
	{/if}
</div>

<div class="chart">
	<!-- The slider below does the same for a keyboard and a screen reader. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="plot" data-drag class:is-month={unit === 'month'} style:--n={columns.length} onpointerdown={pick} onpointermove={pick}>
		<div class="lines" aria-hidden="true"><span>{compact(top)}</span><span>{compact(top / 2)}</span></div>
		{#each columns as column, i (column.name)}
			<div class="col" class:is-on={i === picked} aria-hidden="true">
				<div class="stack views">{#each column.parts as part (part.platform)}{#if part.count}<i style:height="{(part.count / top) * 100}%" style:background="var(--c-{part.platform})"></i>{/if}{/each}</div>
				<div class="stack posts">{#each column.parts as part (part.platform)}<i style:height="{(part.posts / most) * 100}%" style:background="var(--c-{part.platform})"></i>{/each}</div>
				<span class="tick">{(columns.length - 1 - i) % every === 0 ? column.tick : ''}</span>
			</div>
		{/each}
		<span class="row-name is-posts" aria-hidden="true">Posts, up to {most} a {unit}</span>
	</div>
	<input class="visually-hidden" type="range" min="0" max={columns.length - 1} step="1" bind:value={picked} aria-label="Pick a {unit}" aria-valuetext="{at.name}: {at.count ?? 'unknown'} {metricWord(by, at.count ?? 0)} from {posts(at.posts)}{at.parts.map((p) => `, ${PLATFORM_NAME[p.platform]} ${p.count} ${metricWord(by, p.count)} from ${p.posts}`).join('')}" />
</div>

{#if shown.length > 1}
	<ul class="key" aria-label="Channels">
		{#each shown as platform (platform)}<li><i style:background="var(--c-{platform})"></i>{PLATFORM_NAME[platform]}</li>{/each}
	</ul>
{/if}

<style>
	/* Every line keeps its height, so the chart stays still while you move over it. */
	.now { margin-top: 24px; }
	.when { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 20px; font-size: 14px; color: var(--muted); white-space: nowrap; }
	.when .tag { color: var(--accent); }
	.sum { margin-top: 2px; font-size: 16px; font-variant-numeric: tabular-nums; }
	.sum b { font-weight: 600; }
	.best { display: flex; align-items: center; gap: 8px; height: 44px; border-bottom: 1px solid var(--line); color: var(--ink); font-size: 14px; text-decoration: none; }
	.best .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.best .n { color: var(--muted); font-variant-numeric: tabular-nums; }
	.best.is-empty { color: var(--muted); }
	a.best:active { opacity: 0.55; }
	.chart { position: relative; margin-top: 20px; border-radius: 8px; }
	.chart:has(input:focus-visible) { outline: 3px solid var(--accent); outline-offset: 6px; }
	.plot { --views: 168px; --posts: 44px; position: relative; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); touch-action: pan-y; user-select: none; -webkit-user-select: none; cursor: crosshair; }
	.lines { position: absolute; inset: 0 0 auto; height: var(--views); border-bottom: 1px solid var(--line); pointer-events: none; }
	.lines span { position: absolute; left: 0; right: 0; top: 0; padding-top: 3px; border-top: 1px solid var(--line-soft); font-family: var(--mono); font-size: 11px; line-height: 1; color: var(--muted); }
	.lines span + span { top: 50%; }
	.col { position: relative; display: grid; grid-template-rows: var(--views) 28px var(--posts) 24px; justify-items: center; border-radius: 6px; }
	.col.is-on { background: color-mix(in srgb, var(--ink) 7%, transparent); }
	/* The last one is the first platform, at the baseline. A gap in the page's colour parts them. */
	.stack { display: flex; flex-direction: column-reverse; gap: 2px; width: min(20px, 72%); height: 100%; }
	.stack.posts { grid-row: 3; }
	.stack i { flex: none; min-height: 2px; }
	.stack i:last-child { border-radius: 4px 4px 0 0; }
	.tick { position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); font-family: var(--mono); font-size: 11px; line-height: 1; color: var(--muted); white-space: nowrap; }
	/* The first and last dates stay inside the chart. */
	.plot:not(.is-month) .col:nth-of-type(2) .tick { left: 0; transform: none; }
	.plot:not(.is-month) .col:last-of-type .tick { left: auto; right: 0; transform: none; }
	.row-name { position: absolute; left: 0; top: calc(var(--views) + 9px); font-family: var(--mono); font-size: 11px; line-height: 1; color: var(--muted); pointer-events: none; }
	.key { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 16px; list-style: none; font-size: 13px; }
	.key li { display: flex; align-items: center; gap: 8px; }
	.key i { width: 10px; height: 10px; border-radius: 3px; }
	@media (min-width: 1100px) { .now { margin-top: 12px; } .plot { --views: 136px; } }
</style>
