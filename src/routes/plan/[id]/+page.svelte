<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	import PlanPhase from '$lib/components/PlanPhase.svelte';

	let { data } = $props();
</script>

<svelte:head><title>{data.phase.title} · Pokedex</title></svelte:head>

<main>
	<Back href="/plan" label="Missions" />
	<div style="margin-top: 12px">
		<PlanPhase phase={data.phase} today={data.today} />
	</div>
</main>
