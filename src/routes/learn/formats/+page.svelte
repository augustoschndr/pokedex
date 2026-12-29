<script lang="ts">
	import { page } from '$app/state';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import { CHANNELS } from '$lib/learn/formats';

	let { data } = $props();
	const wanted = $derived(page.url.hash.slice(1));
</script>

<svelte:head><title>Formats · Pokedex</title></svelte:head>

<main class="step is-wide">
	<a class="back-btn" href="/learn">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Learn
	</a>
	<h1 class="head">Formats <span class="soft">copy the structure, tell your story</span></h1>

	<nav class="jump" aria-label="Channels">
		{#each CHANNELS as c (c.platform)}
			<a href="#{c.platform}"><PlatformIcon platform={c.platform} named />{c.name}</a>
		{/each}
	</nav>

	{#each CHANNELS as c (c.platform)}
		<section class="section channel" id={c.platform}>
			<div class="intro">
				<h2 class="name">{c.name}</h2>
				<p class="signal">{c.signal}</p>
				<a class="out" href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.name}<span aria-hidden="true">↗</span></a>
			</div>
			<div>
				{#each c.formats as f, i (f.id)}
					{@const stories = data.stories.filter((s) => s.format === f.id)}
					<details class="format" id={f.id} open={wanted === f.id || (i === 0 && !c.formats.some((x) => x.id === wanted))}>
						<summary>
							<span class="row-main"><h3 class="format-name">{f.name}</h3><span class="when">{f.when}</span></span>
							<svg class="chev" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
						</summary>
						<ol class="parts">
							{#each f.parts as [name, what] (name)}
								<li><b>{name}</b><span>{what}</span></li>
							{/each}
						</ol>
						{#if f.watch}
						<p class="tag">Watch how it’s done</p>
						<a class="row" href={f.watch.url} target="_blank" rel="noopener noreferrer">
							<span class="row-main"><span class="row-title">{f.watch.title}</span><span class="row-sub">{f.watch.by}. {f.watch.steal}</span></span>
							<span class="row-end" aria-hidden="true">↗</span>
						</a>
						{/if}
						{#if stories.length}
							<p class="tag">Your stories in this shape</p>
							{#each stories as s (s.id)}
								<a class="row" href="/roadmap/{s.id}">
									<span class="row-main row-title">{s.title}</span>
									<span class="row-end">{s.posted ? 'Posted' : ''}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
								</a>
							{/each}
						{/if}
					</details>
				{/each}
			</div>
		</section>
	{/each}
</main>

<style>
	.head { margin-top: 16px; }
	.jump { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 24px; }
	.jump a { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 1px solid var(--line); border-radius: 999px; background: var(--card); color: inherit; font-size: 14px; font-weight: 500; text-decoration: none; }
	.channel { scroll-margin-top: 16px; }
	.section > .intro > .name { font-size: 24px; line-height: 1.15; }
	.signal { margin-top: 8px; max-width: 44ch; line-height: 1.45; text-wrap: pretty; }
	.out { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; color: var(--muted); font-size: 14px; }
	.format { scroll-margin-top: 16px; border-bottom: 1px solid var(--line); }
	.format summary { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 14px 0; cursor: pointer; list-style: none; }
	.format summary::-webkit-details-marker { display: none; }
	.format-name { display: block; font-size: 17px; font-weight: 600; line-height: 1.3; }
	.when { display: block; margin-top: 2px; color: var(--muted); font-size: 14px; line-height: 1.4; }
	.chev { flex: none; color: var(--muted); }
	.format[open] .chev { transform: rotate(180deg); }
	.parts { display: grid; gap: 12px; margin: 4px 0 24px; padding: 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); list-style: none; }
	.parts b { display: block; font-size: 13px; font-weight: 600; }
	.parts span { display: block; margin-top: 2px; color: var(--ink-soft); font-size: 15px; line-height: 1.4; }
	.format > .row:last-child { border-bottom: 0; }
	.format[open] { padding-bottom: 12px; }
	.format .tag { margin-top: 24px; }
	.format .row-title, .format .row-sub { display: block; }
	@media (min-width: 820px) {
		.channel { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 40px; }
		.intro { position: sticky; top: 16px; align-self: start; }
		.parts li { display: grid; grid-template-columns: 130px 1fr; gap: 12px; align-items: baseline; }
	}
</style>
