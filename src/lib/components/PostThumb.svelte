<script lang="ts">
	let { thumb, channel, size = 52 }: { thumb: string | null; channel: string | null; /** Height. The picture is 6 wide to 5 high. */ size?: number } = $props();
	const short = $derived(({ Instagram: 'IG', YouTube: 'YT', LinkedIn: 'in' } as Record<string, string>)[channel ?? ''] ?? channel?.slice(0, 2) ?? '');
</script>

<span class="thumb" style:width="{size * 1.2}px" style:height="{size}px" aria-hidden="true">
	{#if thumb}<img src="/api/v1/media/{thumb}" alt="" loading="lazy" decoding="async" />{:else}{short}{/if}
</span>

<style>
	.thumb { position: relative; flex: none; display: grid; place-items: center; overflow: hidden; border-radius: 12px; background: var(--fill); color: var(--muted); font-size: 15px; font-weight: 500; }
	.thumb::after { content: ""; position: absolute; inset: 0; border: 1px solid var(--line); border-radius: inherit; }
	img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
