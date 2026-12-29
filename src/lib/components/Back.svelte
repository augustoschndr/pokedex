<script lang="ts">
	import { onMount } from 'svelte';
	import { placeName } from '$lib/tabs';
	import { cameFrom } from '$lib/trail';

	/** Where Back leads when the page was opened by a link or a notification. Otherwise it returns to where you were, and says so. */
	let { href, label }: { href: string; label: string } = $props();
	let from = $state<string | null>(null);
	const name = $derived((from && placeName(from)) || label);

	onMount(() => {
		from = cameFrom();
	});

	function back(event: MouseEvent) {
		if (!from || event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		history.back();
	}
</script>

<a class="back-btn" href={from ?? href} onclick={back}>
	<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
	<span class="visually-hidden">Back to </span>{name}
</a>
