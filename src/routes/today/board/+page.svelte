<script lang="ts">
	import { enhance } from '$app/forms';
	import { AUTOS, BOARD_POINTS, MAX_ITEM_POINTS, ROUTINE_AUTOS, ROUTINE_POINTS, TREE_POINTS, type Auto } from '$lib/learn/board';
	import { keepForm } from '$lib/keep-form';

	let { data, form } = $props();
	let made = 0;
	const blank = () => ({ id: `new-${Date.now().toString(36)}-${made++}`, text: '', at: '' as string | null, points: 1, auto: '' as Auto | '' });
	// svelte-ignore state_referenced_locally
	let items = $state(data.items.length ? data.items.map((i) => ({ ...i, auto: i.auto ?? ('' as const) })) : [blank()]);
	let busy = $state(false);
	let offline = $state(false);
	const total = $derived(items.reduce((sum, i) => sum + Number(i.points), 0));
	const gap = $derived(ROUTINE_POINTS - total);
</script>

<svelte:head><title>Your routine · Pokedex</title></svelte:head>

<main class="edit-day">
	<a class="back-btn" href="/today">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Today
	</a>
	<h1 style="margin-top: 16px">Your routine <span class="soft">{ROUTINE_POINTS} points in all</span></h1>
	<p class="meta" style="margin-top: 12px">What you do every day to grow. With your three tasks the day is worth {BOARD_POINTS}, and a Tree takes {TREE_POINTS}. Give more points to what is hard for you and moves you forward, up to {MAX_ITEM_POINTS} each.{data.tomorrow ? ' What you change here starts tomorrow.' : ''}</p>

	<form method="POST" onsubmit={() => { busy = true; offline = false; }} use:enhance={keepForm((end) => { busy = false; offline = end === 'offline'; })}>
		<ul>
			{#each items as item, i (item.id)}
				<li>
					<input type="hidden" name="id" value={item.id} />
					<div class="first">
						<input class="field" name="text" maxlength="80" required autocomplete="off" aria-label="Line {i + 1}" placeholder="What you do" bind:value={item.text} />
						<button class="drop" type="button" aria-label="Remove {item.text || `line ${i + 1}`}" onclick={() => (items = items.filter((x) => x !== item))}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg></button>
					</div>
					<div class="more">
						<label><span>Time</span><input class="field" type="time" name="at" bind:value={item.at} /></label>
						<label><span>Points</span><select class="field" name="points" bind:value={item.points}>{#each Array(MAX_ITEM_POINTS) as _, p}<option value={p + 1}>{p + 1}</option>{/each}</select></label>
						<label class="how"><span>Counts</span><select class="field" name="auto" bind:value={item.auto}><option value="">When I tick it</option>{#each ROUTINE_AUTOS as key (key)}<option value={key}>{AUTOS[key].label}</option>{/each}</select></label>
					</div>
				</li>
			{/each}
		</ul>
		<button class="pill secondary full" type="button" onclick={() => items.push(blank())}>Add a line</button>
		<div class="end">
			<p aria-live="polite"><b>{total} of {ROUTINE_POINTS}</b> {gap === 0 ? 'Ready to save' : gap > 0 ? `${gap} still to give` : `${-gap} too many`}</p>
			<button class="pill" disabled={busy || gap !== 0}>{busy ? 'Saving' : 'Save'}</button>
		</div>
		{#if offline || form?.message}<p class="error" role="alert">{offline ? 'No connection. Your list is still here, so try again.' : form?.message}</p>{/if}
	</form>
</main>

<style>
	:global(.pane) > main.edit-day { max-width: 720px; }
	ul { margin: 24px 0 16px; padding: 0; list-style: none; }
	li { padding: 16px 0; border-top: 1px solid var(--line); }
	.field { min-width: 0; background: var(--card); }
	.first { display: flex; align-items: center; gap: 4px; }
	.first .field { flex: 1; }
	.drop { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin-right: -12px; border: 0; background: none; color: var(--muted); }
	.more { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); gap: 8px; margin-top: 8px; }
	.how { grid-column: 1 / -1; }
	label span { display: block; margin-bottom: 4px; font-size: 13px; color: var(--muted); }
	/* iOS sizes a time field from its own content unless told otherwise. */
	input[type='time'] { appearance: none; -webkit-appearance: none; }
	.end { position: sticky; bottom: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 16px; padding: 12px 0; background: var(--bg); font-variant-numeric: tabular-nums; }
	.end p { font-size: 15px; color: var(--muted); }
	.end b { display: block; font-size: 20px; font-weight: 500; color: var(--ink); }
	@media (min-width: 560px) {
		.more { grid-template-columns: 1fr 0.7fr 2fr; }
		.how { grid-column: auto; }
	}
</style>
