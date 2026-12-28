<script lang="ts">
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import PostStats from '$lib/components/PostStats.svelte';
	import { PLATFORM_NAME } from '$lib/social';
	import type { SeenLink } from '$lib/server/published';

	/** The real post in one row: its picture, its words and its numbers. Before its first read there is only a link. */
	let { link }: { link: SeenLink } = $props();
	const known = $derived(link.kind !== null);
</script>

<a class="seen" href={known ? `/published/${link.platform}/${link.id}` : link.url} target={known ? undefined : '_blank'} rel={known ? undefined : 'noreferrer'}>
	{#if link.picture}<img src="/api/v1/media/{link.picture}" alt="" width="56" height="70" loading="lazy" decoding="async" />{/if}
	<span class="words">
		<span class="where"><PlatformIcon platform={link.platform} size={12} named />{PLATFORM_NAME[link.platform]}</span>
		<span class="text">{link.text || 'See the post'}</span>
		<PostStats post={link} />
	</span>
</a>

<style>
	.seen { display: flex; gap: 12px; padding: 8px; border-radius: 14px; background: var(--fill); color: var(--ink); text-decoration: none; }
	img { flex: none; width: 56px; height: 70px; border-radius: 8px; object-fit: cover; }
	.words { display: grid; align-content: center; gap: 4px; min-width: 0; padding: 4px; }
	.where { display: flex; align-items: center; gap: 6px; font-family: var(--mono); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
	.text { overflow: hidden; font-size: 14px; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
</style>
