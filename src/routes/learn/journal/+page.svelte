<script lang="ts">
	import { enhance } from '$app/forms';
	import { CRUMB_XP, JOURNAL_XP } from '$lib/learn/course';

	let { data } = $props();
	// svelte-ignore state_referenced_locally
	let text = $state(data.start);
	let copied = $state<number | null>(null);

	async function copy(id: number, value: string) {
		try {
			await navigator.clipboard.writeText(value);
			copied = id;
		} catch {
			copied = null;
		}
	}

	const label = (day: string) =>
		new Date(`${day}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
</script>

<svelte:head><title>Journal · Pokedex</title></svelte:head>

<main class="step is-wide">
	<a class="back-btn" href="/learn" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
			<path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
		Back
	</a>
	<h1 class="head">Journal <span class="soft">what you are living</span></h1>
	<p class="lede sub">The good lines go out as Mindcrumbs, and the ones that keep coming back become the Letter.</p>

	<div class="dash">
	<form
		class="write"
		method="POST"
		action="?/add"
		use:enhance={() => async ({ update, result }) => {
			await update({ reset: false });
			if (result.type === 'success') text = '';
		}}
	>
		<label class="visually-hidden" for="entry">Today’s entry</label>
		<textarea id="entry" name="text" class="entry" rows="5" bind:value={text} placeholder="What happened, and what did it make you think?"></textarea>
		<button class="pill-btn save" disabled={!text.trim() || text.trim() === data.start.trim()}><span>Save entry · +{JOURNAL_XP} XP today</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
	</form>

	{#if data.entries.length}
		<div>
		<p class="tag list-tag">Entries</p>
		<ul class="entries">
			{#each data.entries as entry (entry.id)}
				<li class="entry-row">
					<p class="small muted">{label(entry.day)}{entry.crumb_day ? ' · posted as a Mindcrumb' : ''}</p>
					<p class="entry-text">{entry.text}</p>
					<div class="row-actions">
						<button class="chip" onclick={() => copy(entry.id, entry.text)}>{copied === entry.id ? 'Copied' : 'Copy'}</button>
						{#if !entry.crumb_day}
							<form method="POST" action="?/crumb" use:enhance>
								<input type="hidden" name="id" value={entry.id} />
								<button class="chip crumb">Posted as Mindcrumb · +{CRUMB_XP} XP</button>
							</form>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
		</div>
	{/if}
	</div>
</main>

<style>
	.head { margin-top: 16px; }
	.sub { margin-top: 12px; }
	.entry { width: 100%; margin-top: 24px; padding: 16px; border-radius: 6px; border: 1px solid var(--ink); background: var(--card); resize: none; font-size: 16px; line-height: 1.45; }
	.entry:focus { outline: 2px solid var(--accent); outline-offset: 2px; }
	.save { margin-top: 16px; }
	.list-tag { margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--ink); }
	@media (min-width: 820px) {
		.write { position: sticky; top: 0; }
		.entry { margin-top: 0; min-height: 280px; }
		.list-tag { margin-top: 0; }
	}
	.entries { list-style: none; }
	.entry-row { padding: 16px 0; border-bottom: 1px solid var(--line); }
	.entry-text { margin-top: 8px; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; }
	.row-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
	.row-actions .chip { border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
	.crumb { background: var(--ink); color: var(--bg); }
</style>
