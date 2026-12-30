<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	import LessonBrief from '$lib/components/LessonBrief.svelte';

	let { data } = $props();
</script>

<svelte:head><title>{data.brief.lesson ?? 'Brief'} · Pokedex</title></svelte:head>

<main>
	<Back href="/briefs" label="Briefs" />
	<div style="margin-top: 12px">
		<LessonBrief brief={data.brief} />
	</div>
</main>
