<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { BOARD_POINTS, PERIODS, TREE_POINTS, type Period } from '$lib/learn/board';
	import type { BoardView } from '$lib/server/learn';

	let { board }: { board: BoardView | null } = $props();

	/** Taps on their way to the server, so the row and the total answer at once. */
	let pending = $state<Record<string, boolean>>({});
	let failed = $state('');
	let toggled = $state<Partial<Record<Period, boolean>>>({});

	const items = $derived((board?.items ?? []).map((i) => ({ ...i, done: i.seen || (pending[i.id] ?? i.done) })));
	const points = $derived(items.reduce((sum, i) => sum + (i.done ? i.points : 0), 0));
	const tree = $derived(points >= TREE_POINTS || (board?.tree && !Object.keys(pending).length));
	const groups = $derived(PERIODS.map((name) => ({ name, items: items.filter((i) => i.period === name) })).filter((g) => g.items.length));
	const isOpen = (name: Period) => toggled[name] ?? (name === board?.now || name === 'All day');
	const sum = (list: { points: number }[]) => list.reduce((n, i) => n + i.points, 0);
</script>

<section class="section day-board" aria-label="Your day">
	{#if board}
		<div class="top">
			<img class:is-asleep={!tree} src="/cards/tree-big.webp" alt="" width="88" height="88" />
			<div>
				<p class="total"><b>{points}</b> of {BOARD_POINTS} points</p>
				<p class="meta" aria-live="polite">{points === BOARD_POINTS ? 'Every point of the day. The Tree is yours.' : tree ? 'Today’s Tree is yours.' : `${TREE_POINTS - points} more for today’s Tree`}</p>
			</div>
			<a class="text-btn" href="/today/board">Edit</a>
		</div>
		<span class="bar" aria-hidden="true"><i style:width="{(points / BOARD_POINTS) * 100}%"></i><u style:left="{(TREE_POINTS / BOARD_POINTS) * 100}%"></u></span>
		{#if failed}<p class="error" role="alert">{failed}</p>{/if}
		{#if board.newer}<p class="meta newer">Your new list starts tomorrow.</p>{/if}
		<div class="groups">
			{#each groups as g (g.name)}
				<div class="group">
					<h3 class="wide-only"><span>{g.name}</span><span>{sum(g.items.filter((i) => i.done))}/{sum(g.items)}</span></h3>
					<h3 class="narrow-only"><button type="button" aria-expanded={isOpen(g.name)} onclick={() => (toggled[g.name] = !isOpen(g.name))}><span>{g.name}</span><span>{sum(g.items.filter((i) => i.done))}/{sum(g.items)} <svg class:is-open={isOpen(g.name)} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button></h3>
					<ul class:is-shut={!isOpen(g.name)}>
						{#each g.items as item (item.id)}
							<li>
								{#if item.href && !item.done}
									<a class="line" href={item.href}>{@render body(item)}</a>
								{:else if item.seen}
									<div class="line is-done">{@render body(item)}</div>
								{:else}
									<form
										method="POST"
										action="/today?/tick"
										use:enhance={() => {
											const want = !item.done;
											pending[item.id] = want;
											failed = '';
											return async ({ result }) => {
												if (result.type === 'error') failed = 'That tick was not saved. Check your connection and tap again.';
												else {
													// Refused: the page is from yesterday, or the list changed on another device.
													if (result.type === 'failure') failed = 'The day or the list changed. Here is the new one, so tap again.';
													await invalidateAll();
												}
												// A newer tap on the same line is still on its way: leave its answer alone.
												if (pending[item.id] === want) delete pending[item.id];
											};
										}}
									>
										<input type="hidden" name="day" value={board.day} />
										<input type="hidden" name="id" value={item.id} />
										<input type="hidden" name="done" value={item.done ? '' : '1'} />
										<button class="line" class:is-done={item.done} aria-pressed={item.done}>{@render body(item)}</button>
									</form>
								{/if}
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{:else}
		<h2>Your day</h2>
		<p class="meta" style="margin-top: 8px">Write what a good day is made of, {BOARD_POINTS} points in all. From then on a Tree takes {TREE_POINTS} of them.</p>
		<a class="pill secondary full" style="margin-top: 16px" href="/today/board">Set your day</a>
	{/if}
</section>

{#snippet body(item: BoardView['items'][number])}
	<span class="mark" aria-hidden="true">{#if item.done}<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7.4l2.7 2.7L11 4.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>{:else if item.href}<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}</span>
	<span class="name">{item.text}{#if item.at}<small>{item.at}</small>{/if}{#if item.done && item.seen}<span class="visually-hidden">, done</span>{/if}</span>
	<span class="pts">{item.points}<span class="visually-hidden"> {item.points === 1 ? 'point' : 'points'}</span></span>
{/snippet}

<style>
	.top { display: flex; align-items: center; gap: 12px; }
	.top > div { flex: 1; min-width: 0; }
	.top img { flex: none; width: 88px; height: 88px; margin: -8px 0 -8px -8px; transition: filter 400ms var(--ease); }
	.is-asleep { filter: grayscale(1) brightness(1.05) contrast(0.8) opacity(0.55); }
	.total { font-size: 17px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.total b { font-size: 40px; font-weight: 400; line-height: 1; letter-spacing: -0.04em; color: var(--ink); }
	.top .meta { margin-top: 4px; }
	.top .text-btn { min-width: 44px; min-height: 44px; display: grid; place-items: center; }
	.bar { position: relative; display: block; height: 6px; margin-top: 16px; border-radius: 99px; background: var(--fill); }
	.bar i { display: block; height: 100%; border-radius: 99px; background: #4f8f45; transition: width 240ms var(--ease); }
	/* Where the tree is. */
	.bar u { position: absolute; top: -4px; width: 2px; height: 14px; border-radius: 2px; background: var(--ink); }
	.newer { margin-top: 12px; }
	.groups { margin-top: 12px; }
	h3 { font: 500 12px/1.3 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); font-variant-numeric: tabular-nums; }
	h3.wide-only, h3 button { justify-content: space-between; align-items: center; }
	h3 button { display: flex; width: 100%; min-height: 48px; padding: 0; border: 0; background: none; color: inherit; font: inherit; letter-spacing: inherit; text-transform: inherit; touch-action: manipulation; }
	h3 button span { display: flex; align-items: center; gap: 8px; }
	h3 svg { transition: transform 160ms var(--ease); }
	h3 svg.is-open { transform: rotate(180deg); }
	ul { margin: 0; padding: 0; list-style: none; }
	.group { border-top: 1px solid var(--line); }
	.group:first-child { border-top: 0; }
	.line { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 6px 0; border: 0; background: none; color: inherit; font: inherit; font-size: 16px; line-height: 1.3; text-align: left; text-decoration: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
	.mark { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border: 1.5px solid color-mix(in srgb, var(--ink) 24%, transparent); border-radius: 50%; color: var(--muted); transition: transform 110ms var(--ease); }
	.line:active .mark { transform: scale(0.88); }
	.is-done .mark { border-color: #4f8f45; background: #4f8f45; color: #fff; }
	.name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
	.name small { margin-left: 8px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.is-done .name { color: var(--ink-soft); }
	.pts { flex: none; min-width: 16px; text-align: right; font-size: 15px; color: var(--muted); font-variant-numeric: tabular-nums; }
	@media (max-width: 743px) {
		.is-shut { display: none; }
	}
	@media (min-width: 744px) {
		.day-board { margin-top: 16px; padding: 20px 24px 14px; border: var(--hairline) solid var(--line); border-radius: 20px; background: var(--card); }
		.groups { columns: 2; column-gap: 40px; margin-top: 20px; }
		.group { break-inside: avoid; border-top: 0; padding-bottom: 12px; }
		h3.wide-only { display: flex !important; min-height: 32px; }
		.line { min-height: 44px; }
	}
	@media (min-width: 1100px) { .groups { columns: 3; } }
</style>
