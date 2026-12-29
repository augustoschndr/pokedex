<script lang="ts">
	import Notes from '$lib/components/Notes.svelte';

	let { data } = $props();
	const steps = [
		['You work', 'In a thread, on a client, on a page. Nothing extra to do.'],
		['Claude writes it up', 'What is finished becomes a post on the Roadmap. What only you can do becomes a task.'],
		['You make it yours', 'Change the words, change the task, put away what is no longer true. Your version stays.'],
		['You post, the belt moves', 'Fifty XP for each post that really goes out.']
	];
</script>

<svelte:head><title>Claude · Pokedex</title></svelte:head>

<main>
	<a class="back-btn" href="/more">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Library
	</a>
	<h1 style="margin-top: 16px">Claude <span class="soft">what you say here changes the plan</span></h1>
	<p class="meta" style="margin-top: 12px; max-width: 56ch">{data.live ? 'Write here, or on any task or post. Claude is called right away and answers in the same place.' : 'Not a live chat. Claude reads your notes on its next update, usually a weekday morning, and answers here.'}</p>
	<div class="dash">
	<div class="talk"><Notes notes={data.notes} placeholder="What changed? What is stuck? What should we do next?" /></div>

	<section class="section">
		<h2>How we work</h2>
		<ol class="steps">
			{#each steps as [title, detail], i (title)}
				<li><span class="step-n" aria-hidden="true">{i + 1}</span><div class="step-body"><p class="guide-title">{title}</p><p class="small" style="margin-top: 4px">{detail}</p></div></li>
			{/each}
		</ol>
	</section>
	</div>
</main>
