<script lang="ts">
	import { enhance } from '$app/forms';
	import ResultForm from '$lib/components/ResultForm.svelte';
	import Won from '$lib/components/Won.svelte';
	import { broughtLine, resultXp, type Brought } from '$lib/learn/results';

	let { data, form } = $props();
	let won = $state<{ clients: number; xp: number } | null>(null);

	const day = (iso: string) =>
		new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
	const short = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const range = $derived(`${short(data.from)} to ${short(data.to)}`);
	const t = $derived(data.review.totals);

	// A client from a post is the win this whole game is for, so it gets the full-screen moment.
	function saved(brought: Brought, first: boolean) {
		if (first && brought.clients > 0) won = { clients: brought.clients, xp: resultXp(brought) };
	}
</script>

<svelte:head><title>Sunday review · Pokedex</title></svelte:head>

<main class="step">
	<a class="back-btn" href="/learn/bank" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Back
	</a>
	<h1 style="margin-top: 16px">Sunday review <span class="soft">{range}</span></h1>
	<p class="lede" style="margin-top: 12px">Posting is half the game. This is the other half: what each post brought, so next week repeats what worked.</p>

	<div class="lstats" role="group" aria-label="This week">
		<div class="lstat"><b>{data.week.length}</b><span>{data.week.length === 1 ? 'post' : 'posts'} · {data.review.logged} logged</span></div>
		<div class="lstat" class:is-hot={t.convos > 0}><b>{t.convos}</b><span>{t.convos === 1 ? 'chat' : 'chats'}</span></div>
		<div class="lstat" class:is-hot={t.clients > 0}><b>{t.clients}</b><span>{t.clients === 1 ? 'client' : 'clients'}</span></div>
	</div>

	{#if data.week.length === 0}
		<p class="lede" style="margin-top: 32px">No posts in the last 7 days. Open the Bank or the Roadmap and send one out first.</p>
		<a class="pill-btn" style="margin-top: 16px" href="/learn/bank"><span>Open the Bank</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
	{/if}

	{#if data.review.open.length}
		<section class="section">
			<h2>Log what they brought · {data.review.open.length}</h2>
			<div class="stack">
				{#each data.review.open as post (post.id)}
					<article class="card">
						<p class="guide-title">{post.title}</p>
						<p class="small muted" style="margin-top: 2px">Posted {day(post.day)}</p>
						<ResultForm {post} onsaved={saved} />
					</article>
				{/each}
			</div>
		</section>
	{/if}

	{#if data.review.top.length}
		<section class="section">
			<h2>Do more of this</h2>
			<ol class="rows">
				{#each data.review.top as post, i (post.id)}
					<li class="row">
						<span class="row-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
						<div class="row-main">
							<p class="row-title">{post.title}</p>
							<p class="row-sub">{broughtLine(post.brought)}{post.result_note ? ` · ${post.result_note}` : ''}</p>
						</div>
					</li>
				{/each}
			</ol>
		</section>
	{:else if data.review.logged}
		<section class="section">
			<h2>Do more of this</h2>
			<p class="lede">Nothing brought a chat yet. That is normal early on: keep the rhythm, and ask a question at the end of the next post.</p>
		</section>
	{/if}

	{#if data.review.bottom.length}
		<section class="section">
			<h2>Change or drop</h2>
			<ol class="rows">
				{#each data.review.bottom as post (post.id)}
					<li class="row">
						<div class="row-main">
							<p class="row-title">{post.title}</p>
							<p class="row-sub">{broughtLine(post.brought)}</p>
						</div>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	{#if data.week.length}
		<section class="section">
			<h2>Next week</h2>
			{#if form?.planned}
				<p class="lede">Sent to Claude. Next week's posts land in the <a href="/roadmap">Roadmap</a> after its next update.</p>
			{:else}
				<p class="lede">Tell Claude what to post next week. It reads these numbers too, and writes the posts into the Roadmap.</p>
				<form method="POST" action="?/plan" use:enhance style="margin-top: 16px">
					<label class="sr-only" for="plan">What to post next week</label>
					<textarea id="plan" class="field" name="text" required maxlength="3900" placeholder="More like the top post. Drop the format that brought nothing. One post about…"></textarea>
					<button class="pill-btn" style="margin-top: 16px"><span>Send to Claude</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
					{#if form?.message}<p class="small is-hot" style="margin-top: 8px">{form.message}</p>{/if}
				</form>
			{/if}
		</section>
	{/if}

	{#if data.older.length}
		<section class="section">
			<h2>Earlier, still waiting · {data.older.length}</h2>
			<p class="lede">Clients often come weeks after a post. Log these when they do.</p>
			<ul class="log">
				{#each data.older as post (post.id)}
					<li>
						<details>
							<summary><span class="guide-title">{post.title}</span><span class="small muted">{day(post.day)}</span></summary>
							<ResultForm {post} onsaved={saved} />
						</details>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</main>

{#if won}<Won tag="+{won.xp} XP" sub="A post brought {won.clients === 1 ? 'a client' : `${won.clients} clients`}" onclose={() => (won = null)}>Content that <em class="serif">pays</em></Won>{/if}

<style>
	.lstats { margin-top: 24px; }
	.lstat.is-hot b { color: var(--accent); }
	ol.rows, ul.log { list-style: none; padding: 0; }
	.log li { border-bottom: 1px solid var(--line); }
	.log summary { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 16px 0; cursor: pointer; list-style: none; }
	.log summary::-webkit-details-marker { display: none; }
	.log details[open] { padding-bottom: 16px; }
	.is-hot { color: var(--accent); }
	.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
