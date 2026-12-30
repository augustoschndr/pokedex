<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	import { goto } from '$app/navigation';
	import TaskForm from '$lib/components/TaskForm.svelte';
</script>

<svelte:head><title>New task · Pokedex</title></svelte:head>
<main>
	<Back href="/you" label="Tasks" />
	<h1 style="margin-top: 16px">New task</h1>
	<TaskForm action="/you/new" oncancel={() => goto('/you')} />
</main>
