<script lang="ts">
	import { formatShort } from '$lib/calendar';
	import ResultForm from '$lib/components/ResultForm.svelte';
	import { compact, PLATFORM_NAME } from '$lib/social';

	let { data } = $props();
	const post = $derived(data.post);
	const numbers = $derived(
		[
			{ name: post.views === 1 ? 'view' : 'views', n: post.views },
			{ name: post.likes === 1 ? 'like' : 'likes', n: post.likes },
			{ name: post.replies === 1 ? 'reply' : 'replies', n: post.replies }
		].filter((i) => i.n !== null)
	);
	const against = $derived(post.times === null ? '' : post.times >= 1.15 ? `${post.times.toFixed(1)} times your usual views on this account.` : post.times <= 0.85 ? `Below your usual views on this account (${Math.round(post.times * 100)}%).` : 'About your usual views on this account.');
</script>

<svelte:head><title>{PLATFORM_NAME[post.platform]} post · Pokedex</title></svelte:head>

<main>
	<a class="back-btn" href="/published" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Posts
	</a>
	<h1 class="who">{post.account} <span class="soft">{PLATFORM_NAME[post.platform]}, {formatShort(post.day)}</span></h1>

	<article class:has-picture={post.picture}>
		{#if post.picture}<a class="picture" href={post.url} target="_blank" rel="noreferrer" aria-label="Open on {PLATFORM_NAME[post.platform]}"><img src="/api/v1/media/{post.picture}" alt="" /></a>{/if}
		<div>
		<div class="lstats" role="group" aria-label="Numbers">
			{#each numbers as item (item.name)}<div class="lstat"><b>{compact(item.n!)}</b><span>{item.name}</span></div>{/each}
		</div>
		{#if against}<p class="against">{against}</p>{/if}
		{#if post.text}<p class="text">{post.text}</p>{/if}
		<a class="pill secondary open" href={post.url} target="_blank" rel="noreferrer">Open on {PLATFORM_NAME[post.platform]}</a>
		</div>
	</article>

	{#if data.log}
		<ResultForm post={data.log} preview={false} />
	{:else if !post.postId}
		<p class="small muted unlogged">This one is not in Posted, so there is nowhere to log its chats and clients yet. If it is, open it there and paste this post's link.</p>
	{/if}
</main>

<style>
	.who { margin-top: 16px; overflow-wrap: anywhere; }
	.picture { display: block; margin-top: 24px; }
	.picture img { display: block; max-width: 100%; max-height: 70vh; border-radius: 16px; }
	.lstats { margin-top: 24px; }
	@media (min-width: 820px) { .has-picture { display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); gap: 32px; align-items: start; margin-top: 24px; } .has-picture .picture, .has-picture .lstats { margin-top: 0; } }
	.against { margin-top: 16px; font-weight: 600; }
	.text { margin-top: 16px; font-size: 16px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
	.open { margin-top: 16px; }
	.unlogged { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
</style>
