<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	let { data } = $props();
</script>

<svelte:head><title>Briefs · Pokedex</title></svelte:head>

<main>
	<Back href="/more" label="You" />
	<h1 style="margin-top: 12px">Briefs <span class="soft">{data.briefs.length} posted</span></h1>
	{#if data.briefs.length === 0}
		<p class="lede">No briefs yet.</p>
	{:else}
		<div class="stack" style="margin-top: 16px">
			{#each data.briefs as brief (brief.id)}
				<a class="card prep-link" href="/briefs/{brief.id}">
					<p class="guide-title">{brief.lesson ?? 'Brief'}</p>
					<p class="small muted" style="margin-top: 4px">
						{brief.current ? 'Current' : (brief.date_label ?? brief.for_date ?? 'Earlier')}
					</p>
				</a>
			{/each}
		</div>
	{/if}
</main>
