<script lang="ts">
	import type { Dish, Stage } from '$lib/server/pieces';

	/** Where one of your posts stands, whose turn it is, and Claude's plan to film it. */
	let { stage, dish, video, filmed }: { stage: Stage; dish: Dish; video: boolean; filmed: boolean } = $props();

	const STEPS = [
		['idea', 'Idea'],
		['film', 'Film'],
		['edit', 'Edit'],
		['ready', 'Ready']
	] as const;
	const steps = $derived(video ? STEPS : STEPS.filter(([id]) => id === 'idea' || id === 'ready'));
	const at = $derived(steps.findIndex(([id]) => id === stage));
	const now = $derived(
		{
			idea: { title: 'Claude writes it next', line: filmed ? 'Your video is in. Its script and caption come next.' : video ? 'You get a script, a place and an action to film. In a hurry? Film it your way now.' : 'You get it back sharper, ready to post.' },
			film: { title: 'Your turn to film', line: 'When it feels right. It waits here.' },
			edit: { title: 'Claude edits it next', line: 'Small cuts, clean sound and white drawings around you.' },
			ready: { title: 'Ready to go out', line: 'Post it, give it a day, or let Claude find its place on the Roadmap.' }
		}[stage]
	);
</script>

<section class="card turn" aria-label="Where it stands">
	<ol class="turns">
		{#each steps as [id, name], i (id)}<li class:is-done={i < at} class:is-now={i === at} aria-current={i === at ? 'step' : undefined}>{name}</li>{/each}
	</ol>
	<p class="turn-title">{now.title}</p>
	<p class="meta">{now.line}</p>
</section>

{#if dish.film && stage !== 'ready'}
	<section class="card film" aria-label="How to film it">
		<h2>How to film it</h2>
		<dl>
			<div><dt>Where</dt><dd>{dish.film.place}</dd></div>
			<div><dt>What you do</dt><dd>{dish.film.action}</dd></div>
			{#if dish.film.camera}<div><dt>Camera</dt><dd>{dish.film.camera}</dd></div>{/if}
		</dl>
	</section>
{/if}

{#if dish.idea && (stage !== 'idea' || filmed || dish.idea.audio.length)}
	<details class="card more" open={stage === 'idea'}>
		<summary>Your raw idea</summary>
		{#if dish.idea.text}<p class="raw-text">{dish.idea.text}</p>{/if}
		{#each dish.idea.audio as name (name)}<audio src="/api/v1/media/{name}" controls preload="metadata" aria-label="Your recording"></audio>{/each}
		{#if dish.heard}<p class="meta heard">What Claude heard</p><p class="raw-text is-heard">{dish.heard}</p>{/if}
	</details>
{/if}

<style>
	.card { margin-top: 12px; }
	.turn { margin-top: 24px; }
	.turns { display: flex; gap: 6px; list-style: none; }
	.turns li { flex: 1; padding-top: 10px; border-top: 3px solid var(--fill); font-size: 13px; color: var(--muted); }
	.turns li.is-done { border-color: var(--ink); }
	.turns li.is-now { border-color: var(--accent); color: var(--ink); font-weight: 600; }
	.turn-title { margin-top: 16px; font-weight: 600; }
	.film h2 { font-size: 16px; font-weight: 600; }
	dl { display: grid; gap: 12px; margin-top: 12px; }
	dt { font-size: 13px; color: var(--muted); }
	dd { margin: 2px 0 0; line-height: 1.5; overflow-wrap: anywhere; }
	.raw-text { margin-top: 16px; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; color: var(--ink-soft); }
	.heard { margin-top: 16px; }
	.is-heard { margin-top: 4px; }
	audio { display: block; width: 100%; height: 44px; margin-top: 16px; }
</style>
