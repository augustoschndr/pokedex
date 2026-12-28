<script lang="ts">
	import { daysTo } from '$lib/calendar';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import DecisionCard from '$lib/components/DecisionCard.svelte';
	import Tags from '$lib/components/Tags.svelte';
	import { takeCheckPress } from '$lib/check-press';
	import { createToggleQueue } from '$lib/toggle-queue';

	let { data } = $props();
	let overrides = $state<Record<string, boolean>>({});
	let error = $state('');

	const queues = new Map<string, (post: () => Promise<boolean>) => void>();

	function shown(id: string, done: boolean) {
		return id in overrides ? overrides[id] : done;
	}

	function queueFor(id: string) {
		const existing = queues.get(id);
		if (existing) return existing;
		const queue = createToggleQueue({
			onFail: () => {
				delete overrides[id];
				error = 'Could not update that item';
			},
			onIdle: async () => {
				await invalidateAll();
				const item = data.items.find((row: { id: string; done: boolean }) => row.id === id);
				if (item && id in overrides && overrides[id] === item.done) delete overrides[id];
			}
		});
		queues.set(id, queue);
		return queue;
	}

	function flip(id: string, done: boolean) {
		error = '';
		overrides[id] = !shown(id, done);
		queueFor(id)(async () => {
			const response = await fetch(`/api/v1/todos/${encodeURIComponent(id)}/toggle`, { method: 'POST' });
			return response.ok;
		});
	}

	const open = $derived(data.items.filter((item: { id: string; done: boolean }) => !item.done || item.id in overrides));
	const finished = $derived(data.items.filter((item: { id: string; done: boolean }) => item.done && !(item.id in overrides)));
	const of = (area: string) => open.filter((item: { area: string }) => item.area === area);
	const toDecide = $derived(of('decide'));
	const toCreate = $derived(of('create'));
	const toDo = $derived(of('do'));
	const earned = $derived(finished.reduce((sum: number, item: { xp: number }) => sum + item.xp, 0));
</script>

{#snippet todo(item: (typeof data.items)[number])}
	<div class="todo" class:done={shown(item.id, item.done)}>
		<button
			class="check"
			type="button"
			aria-pressed={shown(item.id, item.done)}
			aria-label={shown(item.id, item.done) ? `Mark not done: ${item.text}` : `Mark done: ${item.text}`}
			onpointerdown={(event) => {
				if (takeCheckPress(event)) flip(item.id, item.done);
			}}
			onclick={(event) => {
				if (takeCheckPress(event)) flip(item.id, item.done);
			}}
		>
			<i>
				{#if shown(item.id, item.done)}
					<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
						<path d="M2.5 7.2l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
					</svg>
				{/if}
			</i>
		</button>
		<a class="stretch todo-copy" href="/you/{item.id}">
			<p class="todo-text">{item.text}</p>
			{#if item.meta}<p class="small muted" style="margin-top: 4px">{item.meta}</p>{/if}
			{#if item.brand || item.channel}
				<div class="chips">
					{#if item.brand}<span class="chip">{item.brand}</span>{/if}
					{#if item.channel}<span class="chip">{item.channel}</span>{/if}
				</div>
			{/if}
			<Tags phase={item.phase} frame={item.frame} />
		</a>
		<span class="todo-xp" class:is-won={shown(item.id, item.done)}>+{item.xp}<span class="visually-hidden"> XP</span></span>
	</div>
{/snippet}

<main class="cols">
	<p class="page-head"><span>(04)</span><span>{earned ? `${earned} XP earned` : 'Earn as you go'}</span></p>
	<h1>Tasks <span class="soft">{open.length} open{data.decisions.length ? `, ${data.decisions.length} to decide` : ''}</span></h1>
	<p class="new-task"><a class="pill secondary" href="/you/new"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>New task</a></p>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	{#if data.items.length === 0}
		<p class="meta" style="margin-top: 16px">Nothing on your list. Decisions and pieces to make show up here.</p>
	{:else if open.length === 0}
		<p class="meta" style="margin-top: 16px">All done.</p>
	{/if}

	{#if data.missions.length}
		<section class="section">
			<h2>Missions</h2>
			<div class="rows">
				{#each data.missions.slice(0, 5) as mission (mission.id)}
					<a class="row mission" href={mission.href}>
						<div class="row-main">
							<p class="row-title">{mission.title}</p>
							{#if mission.total}
								<p class="row-sub">{mission.done} of {mission.total} {mission.total === 1 ? 'task' : 'tasks'} done</p>
								<span class="mission-bar" aria-hidden="true"><i style:width="{(mission.done / mission.total) * 100}%"></i></span>
							{/if}
						</div>
						<span class="row-end" class:is-late={mission.due && mission.due < data.date}>{mission.due ? daysTo(data.date, mission.due) : 'No date'}</span>
					</a>
				{/each}
				{#if data.missions.length > 5}<a class="row" href="/plan"><div class="row-main"><p class="row-title">All missions</p></div><span class="row-end">{data.missions.length}</span></a>{/if}
			</div>
		</section>
	{/if}

	{#if data.decisions.length || toDecide.length}
		<section class="section">
			<h2>Decide · the business</h2>
			{#if data.decisions.length}
				<div class="stack" style="margin-top: 12px">
					{#each data.decisions as item (item.id)}
						<DecisionCard {item} />
					{/each}
				</div>
			{/if}
			<div class="list">
				{#each toDecide as item (item.id)}
					{@render todo(item)}
				{/each}
			</div>
		</section>
	{/if}

	{#if toCreate.length}
		<section class="section">
			<h2>Create · content and marketing</h2>
			<div class="list">
				{#each toCreate as item (item.id)}
					{@render todo(item)}
				{/each}
			</div>
		</section>
	{/if}

	{#if toDo.length || finished.length}
		<section class="section">
			<h2>Do · only you</h2>
			{#if data.intro}<p class="meta" style="margin-top: 8px">{data.intro}</p>{/if}
			<div class="list">
				{#each toDo as item (item.id)}
					{@render todo(item)}
				{/each}
			</div>
			{#if finished.length}
				<details class="fold-done">
					<summary>Done · {finished.length}</summary>
					<div class="list">
						{#each finished as item (item.id)}
							{@render todo(item)}
						{/each}
					</div>
				</details>
			{/if}
		</section>
	{/if}

	{#if data.away.length}
		<section class="section">
			<details class="fold-done" style="margin-top: 0">
				<summary>Put away · {data.away.length}</summary>
				<div class="rows">
					{#each data.away as item (item.id)}
						<div class="row">
							<p class="row-main">{item.text}</p>
							<form method="POST" action="/you/{item.id}?/back" use:enhance><button class="chip back">Bring back</button></form>
						</div>
					{/each}
				</div>
			</details>
		</section>
	{/if}
</main>

<style>
	.list { margin-top: 8px; }
	.new-task { margin-top: 16px; }
	/* Beside the title, so the first list starts higher. */
	@media (min-width: 744px) { .new-task { width: max-content; margin: -52px 0 24px auto; } }
	@media (min-width: 820px) { .new-task { margin-top: -80px; } }
	.is-late { color: var(--danger); }
	.mission-bar { display: block; height: 4px; margin-top: 8px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.mission-bar i { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
	.back { min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 600; }
	.todo-xp { flex: none; align-self: center; font-family: var(--mono); font-size: 12px; color: var(--accent); font-variant-numeric: tabular-nums; }
	.todo-xp.is-won { color: var(--muted); }
	/* Brand and phase share a line when there is room. */
	.todo :global(.chips) { display: inline-flex; margin: 8px 8px 0 0; }
</style>
