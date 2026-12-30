<script lang="ts">
	import { formatShort } from '$lib/calendar';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import PageHead from '$lib/components/PageHead.svelte';
	import PostStats from '$lib/components/PostStats.svelte';
	import ResultForm from '$lib/components/ResultForm.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import { broughtLine } from '$lib/learn/results';
	import { compact, PLATFORM_NAME } from '$lib/social';

	let { data } = $props();
	const m = $derived(data.month);
</script>

<svelte:head><title>Posted · Pokedex</title></svelte:head>

<main>
	<PageHead n="04" text="{data.log.length} posted" />
	<Segments tab="/roadmap" at="/published" />
	<h1>Posted <span class="soft">and what it brought</span></h1>

	{#if data.log.length}
		<a class="row review" href="/learn/review"><div class="row-main"><p class="row-title">Sunday review</p><p class="row-sub">What worked, and what to post next week</p></div><span class="row-end" class:is-hot={data.open > 0}>{data.open ? `${data.open} to log` : ''}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
	{/if}

	{#if !data.names.length}
		<p class="lede" style="margin-top: 12px">Connect X, Instagram or YouTube and every post you published shows here, with its picture and its numbers.</p>
		<a class="pill connect" href="/settings/accounts">Connect accounts</a>
	{:else}
		{#if data.names.length > 1}
			<nav class="on" aria-label="Account">
				<a class="chip" href="/published" aria-current={data.picked ? undefined : 'page'} data-sveltekit-noscroll data-sveltekit-replacestate>All</a>
				{#each data.names as name (name.key)}
					<a class="chip" href="/published?on={encodeURIComponent(name.key)}" aria-current={data.picked === name.key ? 'page' : undefined} data-sveltekit-noscroll data-sveltekit-replacestate><PlatformIcon platform={name.platform} />{name.handle}</a>
				{/each}
			</nav>
		{/if}

		{#each data.names.filter((n) => n.problem) as name (name.key)}
			<p class="error" role="alert">{name.handle} on {PLATFORM_NAME[name.platform]} is not being read: {name.problem}. <a href="/settings/accounts">Fix it in Accounts</a></p>
		{/each}

		<div class="lstats" role="group" aria-label="Last 30 days">
			<div class="lstat"><b>{compact(m.hasViews ? m.views : m.replies)}</b><span>{m.hasViews ? 'views' : 'replies'} on 30 days of posts</span></div>
			<div class="lstat" class:is-hot={m.chats > 0}><b>{m.chats}</b><span>{m.chats === 1 ? 'chat' : 'chats'}</span></div>
			<div class="lstat" class:is-hot={m.clients > 0}><b>{m.clients}</b><span>{m.clients === 1 ? 'client' : 'clients'}</span></div>
		</div>

		{#if (data.claude && !data.picked) || data.lines.length}
			<section class="section">
				<h2>Reading</h2>
				{#if data.claude && !data.picked}
					<p class="claude">{data.claude.text}</p>
					<p class="small muted by">Claude, {formatShort(data.claude.day)}</p>
				{/if}
				{#if data.lines.length}
					<ul class="lines">{#each data.lines as line (line)}<li>{line}</li>{/each}</ul>
				{/if}
			</section>
		{/if}

		<section class="section">
			<h2>{data.posts.length} {data.posts.length === 1 ? 'post' : 'posts'}</h2>
			{#if data.posts.length}
				<ul class="grid">
					{#each data.posts as post (`${post.platform}:${post.id}`)}
						<li>
							<a href="/published/{post.platform}/{post.id}">
								<span class="tile" class:is-words={!post.picture}>
									{#if post.picture}<img src="/api/v1/media/{post.picture}" alt={post.text.slice(0, 120) || `Post of ${formatShort(post.day)}`} loading="lazy" decoding="async" />{:else}<span class="words">{post.text || `Post of ${formatShort(post.day)}`}</span>{/if}
									{#if !data.picked && data.names.length > 1}<span class="from"><PlatformIcon platform={post.platform} size={14} /></span>{/if}
									{#if post.picture && post.kind === 'video'}
										<svg class="kind" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M6 4.2v9.6l7.6-4.8L6 4.2Z" fill="#fff" /></svg>
									{:else if post.picture && post.kind === 'carousel'}
										<svg class="kind" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M6 3h8a1 1 0 0 1 1 1v8h-1.6V4.6H6V3Zm-3 4a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z" fill="#fff" /></svg>
									{/if}
									{#if post.times && post.times >= 1.5}<span class="times">{post.times.toFixed(1)}×<span class="visually-hidden"> your usual</span></span>{/if}
								</span>
								<PostStats {post} />
							</a>
						</li>
					{/each}
				</ul>
				{#if data.posts.some((p) => p.times && p.times >= 1.5)}<p class="small muted by">The × says how many times your usual views a post got.</p>{/if}
			{:else}
				<p class="lede">Nothing read yet. Open <a href="/settings/accounts">Accounts</a> and tap Count now.</p>
			{/if}
		</section>
	{/if}

	{#if data.log.length}
		<section class="section" id="posted">
			<h2>Your log · {data.log.length}</h2>
			<ul class="log">
				{#each data.log as post (post.id)}
					<li>
						<details>
							<summary>
								<span class="row-main"><span class="row-title">{post.title}</span><span class="row-sub">{formatShort(post.day)}</span></span>
								<span class="row-end" class:is-hot={!post.brought}>{post.brought ? broughtLine(post.brought) : 'Log results'}</span>
							</summary>
							<pre>{post.text}</pre>
							<ResultForm {post} connected={data.names.length > 0} />
						</details>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

<style>
	.review { margin-top: 20px; border-top: 1px solid var(--line); }
	.log { margin: 0; padding: 0; list-style: none; }
	.log li { border-bottom: 1px solid var(--line); }
	.log summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 64px; padding: 12px 0; cursor: pointer; list-style: none; }
	.log summary::-webkit-details-marker { display: none; }
	.log :is(.row-title, .row-sub) { display: block; }
	.log details[open] { padding-bottom: 16px; }
	.log pre { margin: 0 0 16px; font-family: var(--font); font-size: 15px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
	.connect { margin-top: 16px; }
	.on { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
	.on .chip { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 500; text-decoration: none; overflow-wrap: anywhere; }
	.on .chip[aria-current] { background: var(--ink); color: var(--bg); }
	.lstats { margin-top: 24px; }
	.is-hot b { color: var(--accent); }
	.section > h2 { margin-bottom: 12px; }
	.claude { font-size: 20px; line-height: 1.4; letter-spacing: -0.01em; white-space: pre-line; overflow-wrap: anywhere; text-wrap: pretty; }
	.by { margin-top: 12px; }
	.lines { margin: 0; padding: 0; list-style: none; }
	.lines li { padding: 12px 0; border-bottom: 1px solid var(--line); font-size: 16px; line-height: 1.4; overflow-wrap: anywhere; }
	.by + .lines { margin-top: 16px; border-top: 1px solid var(--line); }
	.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px 6px; margin: 0; padding: 0; list-style: none; }
	.grid a { display: grid; gap: 8px; color: var(--ink); text-decoration: none; }
	.tile { position: relative; display: block; aspect-ratio: 4 / 5; overflow: hidden; border-radius: 10px; background: var(--fill); }
	.tile img { width: 100%; height: 100%; object-fit: cover; }
	.words { display: -webkit-box; margin: 12px 10px; overflow: hidden; font-size: 13px; line-height: 1.35; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 6; line-clamp: 6; }
	.from { position: absolute; top: 6px; left: 6px; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: rgb(0 0 0 / 0.55); color: #fff; }
	.is-words .from { position: static; margin: 8px 0 0 8px; width: auto; height: auto; justify-content: start; background: none; color: var(--muted); }
	.is-words { display: flex; flex-direction: column-reverse; justify-content: flex-end; }
	.is-words .words { margin-top: 8px; -webkit-line-clamp: 5; line-clamp: 5; }
	.kind { position: absolute; top: 6px; right: 6px; filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.5)); }
	.times { position: absolute; left: 6px; bottom: 6px; padding: 3px 7px; border-radius: 999px; background: var(--accent); color: #fff; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
	/* Three columns on a phone leave room for two numbers: likes wait for the post itself. */
	.grid :global(.stats) { gap: 2px 8px; font-size: 12px; }
	@media (max-width: 743px) { .grid :global(.stats:has(.views) .likes) { display: none; } }
	@media (max-width: 360px) { .words { margin: 8px; font-size: 12px; -webkit-line-clamp: 5; line-clamp: 5; } .is-words .words { -webkit-line-clamp: 4; line-clamp: 4; } }
	@media (min-width: 744px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px 10px; } .words { font-size: 14px; -webkit-line-clamp: 8; line-clamp: 8; } }
	@media (min-width: 1100px) { .words { margin: 20px; font-size: 18px; } }
</style>
