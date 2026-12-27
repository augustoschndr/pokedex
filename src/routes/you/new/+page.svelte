<script lang="ts">
	import { goto } from '$app/navigation';
	import TaskForm from '$lib/components/TaskForm.svelte';
</script>

<svelte:head><title>New task · Pokedex</title></svelte:head>
<main>
	<a class="back-btn" href="/you">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Tasks
	</a>
	<h1 style="margin-top: 16px">New task</h1>
	<TaskForm action="/you/new" oncancel={() => goto('/you')} />
</main>
