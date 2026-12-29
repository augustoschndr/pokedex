<script lang="ts">
	import { enhance } from '$app/forms';
	import { diffDays } from '$lib/calendar';
	import { keepForm } from '$lib/keep-form';
	import { DAY_TASKS } from '$lib/learn/board';

	let { data, form } = $props();
	// svelte-ignore state_referenced_locally
	let picked = $state([...data.picked]);
	let busy = $state(false);
	let offline = $state(false);
	const left = $derived(DAY_TASKS - picked.length);
	const when = (date: string | null) => {
		if (!date) return 'Any day';
		const days = diffDays(data.day, date);
		return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : new Date(`${date}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
	};
</script>

<svelte:head><title>Your three tasks · Pokedex</title></svelte:head>

<main class="choose">
	<a class="back-btn" href="/today">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Today
	</a>
	<h1 style="margin-top: 16px">Three tasks <span class="soft">for today</span></h1>
	<p class="meta" style="margin-top: 12px">Pick what moves the business and the content, small enough to finish today. A place you leave open takes any other task, decision or post you finish.</p>

	<form method="POST" onsubmit={() => { busy = true; offline = false; }} use:enhance={keepForm((end) => { busy = false; offline = end === 'offline'; })}>
		<input type="hidden" name="day" value={data.day} />
		<ul>
			{#each data.choices as c (c.key)}
				{@const on = picked.includes(c.key)}
				{@const fixed = c.done && data.picked.includes(c.key)}
				<li>
					<label class:is-off={!on && left === 0}>
						{#if fixed}<input type="hidden" name="key" value={c.key} /><input type="checkbox" checked disabled />
						{:else}<input type="checkbox" name="key" value={c.key} bind:group={picked} disabled={!on && left === 0} />{/if}
						<span class="name">{c.title}<small>{[c.brand, c.done ? 'Done today' : when(c.date)].filter(Boolean).join(' · ')}</small></span>
					</label>
				</li>
			{/each}
		</ul>
		<a class="pill secondary full" href="/you/new">Write a new task</a>
		<div class="end">
			<p aria-live="polite"><b>{picked.length} of {DAY_TASKS}</b> {left ? `${left} still open` : 'Untick one to change it'}</p>
			<button class="pill" disabled={busy}>{busy ? 'Saving' : 'Save'}</button>
		</div>
		{#if offline || form?.message}<p class="error" role="alert">{offline ? 'No connection. Your choice is still here, so try again.' : form?.message}</p>{/if}
	</form>
</main>

<style>
	:global(.pane) > main.choose { max-width: 720px; }
	ul { margin: 24px 0 16px; padding: 0; list-style: none; }
	li { border-top: 1px solid var(--line); }
	label { display: flex; align-items: center; gap: 14px; min-height: 60px; padding: 8px 0; cursor: pointer; touch-action: manipulation; }
	label.is-off { color: var(--muted); cursor: default; }
	input[type='checkbox'] { flex: none; width: 24px; height: 24px; margin: 0; accent-color: #4f8f45; }
	.name { flex: 1; min-width: 0; font-size: 17px; line-height: 1.25; overflow-wrap: anywhere; }
	small { display: block; margin-top: 2px; font-size: 13px; color: var(--muted); }
	.end { position: sticky; bottom: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 16px; padding: 12px 0; background: var(--bg); font-variant-numeric: tabular-nums; }
	.end p { font-size: 15px; color: var(--muted); }
	.end b { display: block; font-size: 20px; font-weight: 500; color: var(--ink); }
</style>
