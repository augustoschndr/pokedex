<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { endOfWeek, formatShort } from '$lib/calendar';
	import PageHead from '$lib/components/PageHead.svelte';
	import Segments from '$lib/components/Segments.svelte';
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

	type Item = (typeof data.items)[number];
	const AREAS: Record<string, string> = { decide: 'Decide', create: 'Create', do: 'Do' };
	// The page also sits beside the other tabs, where the address is about them.
	const params = $derived(page.url.pathname === '/you' ? page.url.searchParams : new URLSearchParams());
	const brand = $derived(params.get('brand'));
	const area = $derived(AREAS[params.get('area') ?? ''] ? params.get('area') : null);
	const isOpen = (item: Item) => !item.done || item.id in overrides;
	const brands = $derived([...new Set(data.items.filter((item) => item.brand && (isOpen(item) || item.brand === brand)).map((item) => item.brand!))]);
	const picked = $derived(data.items.filter((item) => (!brand || item.brand === brand) && (!area || item.area === area)));
	const open = $derived(picked.filter(isOpen));
	const finished = $derived(picked.filter((item) => !isOpen(item)));
	const weekEnd = $derived(endOfWeek(data.date));
	const groups = $derived(
		[
			{ name: 'Today', items: open.filter((item) => item.date && item.date <= data.date) },
			{ name: 'This week', items: open.filter((item) => item.date && item.date > data.date && item.date <= weekEnd) },
			{ name: 'Later', items: open.filter((item) => item.date && item.date > weekEnd) },
			{ name: 'No day yet', items: open.filter((item) => !item.date) }
		]
			.filter((group) => group.items.length)
			.map((group) => ({ ...group, items: [...group.items].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')) }))
	);
	/** What is near stays open. The rest folds under its name, unless it is all there is or you asked for one brand. */
	const near = (name: string) => name === 'Today' || name === 'This week' || Boolean(brand || area) || groups.length === 1;
	const line = (item: Item, group: string) => [group === 'Today' && item.date && item.date < data.date ? `Late, ${formatShort(item.date)}` : item.date && group !== 'Today' ? formatShort(item.date) : item.since ? `Moved from ${formatShort(item.since)}` : '', item.brand && item.brand !== brand ? item.brand : '', item.channel].filter(Boolean).join(' · ');
	const earned = $derived(finished.reduce((sum, item) => sum + item.xp, 0));
</script>

{#snippet todo(item: Item, group: string)}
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
			{#if line(item, group)}<p class="small muted" style="margin-top: 4px">{line(item, group)}</p>{/if}
		</a>
		<span class="todo-xp" class:is-won={shown(item.id, item.done)}>+{item.xp}<span class="visually-hidden"> XP</span></span>
	</div>
{/snippet}

{#snippet list(items: Item[], group: string)}
	<div class="list">{#each items as item (item.id)}{@render todo(item, group)}{/each}</div>
{/snippet}

<main class="tasks">
	<PageHead n="03" text={earned ? `${earned} XP earned` : 'Earn as you go'} />
	<Segments tab="/you" at="/you" />
	<div class="title">
		<h1>Tasks <span class="soft">{open.length} open</span></h1>
		<a class="pill secondary" href="/you/new"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>New task</a>
	</div>
	{#if brands.length > 1 || brand || area}
		<nav class="filter" aria-label="Brand">
			<a class="chip" href="/you" aria-current={brand || area ? undefined : 'true'} data-sveltekit-replacestate data-sveltekit-noscroll>All</a>
			{#if area}<a class="chip" href="/you" aria-current="true" aria-label="{AREAS[area]}, show all again" data-sveltekit-replacestate data-sveltekit-noscroll>{AREAS[area]} ×</a>{/if}
			{#each brands as name (name)}
				<a class="chip" href="/you?brand={encodeURIComponent(name)}" aria-current={brand === name ? 'true' : undefined} data-sveltekit-replacestate data-sveltekit-noscroll>{name}</a>
			{/each}
		</nav>
	{/if}
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	{#if area === 'decide' && data.decisions}
		<a class="row to-decide" href="/decisions"><div class="row-main"><p class="row-title">{data.decisions} {data.decisions === 1 ? 'question' : 'questions'} from Claude</p><p class="row-sub">Answer one at a time</p></div><span class="row-end is-hot">Decide</span></a>
	{/if}
	{#if data.items.length === 0}
		<p class="meta" style="margin-top: 16px">Nothing on your list. Add a task, or wait for the next brief.</p>
	{:else if open.length === 0}
		<p class="meta" style="margin-top: 16px">All done here.</p>
	{:else if data.intro && !brand && !area}
		<p class="meta" style="margin-top: 16px">{data.intro}</p>
	{/if}

	<div class="board">
		<div>
			{#each groups.filter((g) => near(g.name)) as group (group.name)}
				<section class="section">
					<h2>{group.name}<span class="count">{group.items.length}</span></h2>
					{@render list(group.items, group.name)}
				</section>
			{/each}
		</div>
		<div class="folds">
			{#each groups.filter((g) => !near(g.name)) as group (group.name)}
				<details class="fold-done">
					<summary>{group.name} · {group.items.length}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
					{@render list(group.items, group.name)}
				</details>
			{/each}
			{#if finished.length}
				<details class="fold-done">
					<summary>Done · {finished.length}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
					{@render list(finished, 'Done')}
				</details>
			{/if}
			{#if data.away.length}
				<details class="fold-done">
					<summary>Put away · {data.away.length}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
					<div class="rows">
						{#each data.away as item (item.id)}
							<div class="row">
								<p class="row-main">{item.text}</p>
								<form method="POST" action="/you/{item.id}?/back" use:enhance><button class="chip back">Bring back</button></form>
							</div>
						{/each}
					</div>
				</details>
			{/if}
		</div>
	</div>
</main>

<style>
	.list { margin-top: 8px; }
	.title { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 16px; }
	.title .pill { flex: none; }
	.filter { display: flex; gap: 8px; margin: 20px -20px 0; padding: 0 20px; overflow-x: auto; scrollbar-width: none; }
	.filter .chip { flex: none; display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 500; text-decoration: none; }
	.filter .chip:active { opacity: 0.55; }
	.filter .chip[aria-current] { background: var(--ink); color: var(--bg); }
	.to-decide { margin-top: 16px; border-top: 1px solid var(--line); }
	.section > h2 { display: flex; justify-content: space-between; }
	.count { font-variant-numeric: tabular-nums; }
	.folds { margin-top: 24px; }
	.folds .fold-done { margin-top: 0; border-bottom: 1px solid var(--line); }
	.folds summary { min-height: 56px; }
	@media (min-width: 1000px) {
		.board { display: grid; grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); gap: 40px; align-items: start; margin-top: 24px; }
		.board .section:first-child, .folds { margin-top: 0; }
		.folds { border-top: 1px solid var(--ink); }
	}
	.back { min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 600; }
	.todo-xp { flex: none; align-self: center; font-family: var(--mono); font-size: 12px; color: var(--accent); font-variant-numeric: tabular-nums; }
	.todo-xp.is-won { color: var(--muted); }
</style>
