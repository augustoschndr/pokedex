<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionResult } from '@sveltejs/kit';
	import { invalidateAll } from '$app/navigation';
	import { BOARD_POINTS, DAY_TASKS, PERIODS, ROUTINE_POINTS, TASK_POINTS, TREE_POINTS, type Period } from '$lib/learn/board';
	import GrowingTree from './GrowingTree.svelte';
	import type { BoardView } from '$lib/server/learn';

	let { board, rest }: { board: BoardView | null; rest: { today: boolean; left: number } } = $props();
	/** On a day off the list stays shut until you want it. */
	let play = $state(false);

	/** Taps on their way to the server, so the row and the total answer at once. */
	let pending = $state<Record<string, boolean>>({});
	let failed = $state('');
	let toggled = $state<Partial<Record<Period, boolean>>>({});

	const items = $derived((board?.items ?? []).map((i) => ({ ...i, done: i.seen || (pending[i.id] ?? i.done) })));
	const tasks = $derived((board?.tasks ?? []).map((t) => ({ ...t, done: pending[t.key] ?? t.done })));
	const tasksDone = $derived(tasks.filter((t) => t.done).length + (board?.others ?? 0));
	const points = $derived(items.reduce((sum, i) => sum + (i.done ? i.points : 0), 0) + tasksDone * TASK_POINTS);
	const tree = $derived(points >= TREE_POINTS || board?.kept === true);
	const groups = $derived(PERIODS.map((name) => ({ name, items: items.filter((i) => i.period === name) })).filter((g) => g.items.length));
	const isOpen = (name: Period) => toggled[name] ?? (name === board?.now || name === 'All day');
	/** Shows the tap at once. A failed one goes back to what the server has. */
	const tap = (key: string, was: boolean) => () => {
		const want = !was;
		pending[key] = want;
		failed = '';
		return async ({ result }: { result: ActionResult }) => {
			if (result.type === 'error') failed = 'That tick was not saved. Check your connection and tap again.';
			else {
				// Refused: the page is from yesterday, or the list changed on another device.
				if (result.type === 'failure') failed = 'The day or the list changed. Here is the new one, so tap again.';
				await invalidateAll();
			}
			// A newer tap on the same line is still on its way: leave its answer alone.
			if (pending[key] === want) delete pending[key];
		};
	};
	const sum = (list: { points: number }[]) => list.reduce((n, i) => n + i.points, 0);
</script>

<section class="section day-board" aria-label="Your day">
	{#if board}
		<div class="top">
			<GrowingTree {points} won={tree} day={board.day} />
			<div>
				<p class="total"><b>{points}</b> of {BOARD_POINTS} points</p>
				<p class="meta" aria-live="polite">{points === BOARD_POINTS ? 'Every point of the day. The Tree is yours.' : tree ? 'Today’s Tree is yours.' : rest.today ? 'Your day off. Your streak is safe.' : `${TREE_POINTS - points} more for today’s Tree`}</p>
			</div>
			{#if !board.tasks}<a class="text-btn" href="/today/board">Edit</a>{/if}
		</div>
		<span class="bar" aria-hidden="true"><i style:width="{(points / BOARD_POINTS) * 100}%"></i><u style:left="{(TREE_POINTS / BOARD_POINTS) * 100}%"></u></span>
		{#if failed}<p class="error" role="alert">{failed}</p>{/if}
		{#if board.newer}<p class="meta newer">Your new list starts tomorrow.</p>{/if}
		{#if rest.today && !play && points === 0}
			<button class="pill secondary full" type="button" style="margin-top: 20px" onclick={() => (play = true)}>Open the day anyway</button>
		{:else}
		{#if board.tasks}
			<div class="half">
				<div class="half-head"><h2>Business and content</h2><span>{tasksDone * TASK_POINTS}/{DAY_TASKS * TASK_POINTS}</span><a class="text-btn" href="/today/tasks" aria-label="Choose your three tasks">Choose</a></div>
				<ul class="tasks">
					{#each tasks as task (task.key)}
						<li class="task" class:is-done={task.done}>
							{#if task.key.startsWith('todo:')}
								<form method="POST" action="/today?/task" use:enhance={tap(task.key, task.done)}>
									<input type="hidden" name="day" value={board.day} />
									<input type="hidden" name="id" value={task.key.slice(5)} />
									<input type="hidden" name="done" value={task.done ? '' : '1'} />
									<button class="tick" aria-pressed={task.done} aria-label="Done: {task.title}">{@render mark(task.done, false)}</button>
								</form>
							{:else}<span class="tick">{@render mark(task.done, true)}</span>{/if}
							<a href={task.href}><span class="name">{task.title}{#if task.brand}<small>{task.brand}</small>{/if}{#if task.done && !task.key.startsWith('todo:')}<span class="visually-hidden">, posted</span>{/if}</span><span class="pts">{TASK_POINTS}<span class="visually-hidden"> points</span></span></a>
						</li>
					{/each}
					{#each Array(DAY_TASKS - tasks.length) as _, i}
						<li class="task" class:is-done={i < board.others}><span class="tick">{@render mark(i < board.others, true)}</span><a href="/today/tasks"><span class="name">{i < board.others ? 'Another task, done' : 'Choose a task'}</span><span class="pts">{TASK_POINTS}<span class="visually-hidden"> points</span></span></a></li>
					{/each}
				</ul>
			</div>
			<div class="half-head"><h2>Routine</h2><span>{sum(items.filter((i) => i.done))}/{ROUTINE_POINTS}</span><a class="text-btn" href="/today/board" aria-label="Edit your routine">Edit</a></div>
		{/if}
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
										use:enhance={tap(item.id, item.done)}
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
		{/if}
		<a class="off" href="/today/off"><span>{rest.today ? 'Today is a day off' : 'Days off'}</span><span>{rest.left} to take <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
	{:else}
		<h2>Your day</h2>
		<p class="meta" style="margin-top: 8px">Write your routine, {ROUTINE_POINTS} points in all. With three tasks a day it makes {BOARD_POINTS}, and from then on a Tree takes {TREE_POINTS} of them.</p>
		<a class="pill secondary full" style="margin-top: 16px" href="/today/board">Set your day</a>
	{/if}
</section>

{#snippet mark(done: boolean, link: boolean)}
	<span class="mark" aria-hidden="true">{#if done}<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7.4l2.7 2.7L11 4.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>{:else if link}<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}</span>
{/snippet}

{#snippet body(item: BoardView['items'][number])}
	{@render mark(item.done, item.href !== null)}
	<span class="name">{item.text}{#if item.at}<small>{item.at}</small>{/if}{#if item.done && item.seen}<span class="visually-hidden">, done</span>{/if}</span>
	<span class="pts">{item.points}<span class="visually-hidden"> {item.points === 1 ? 'point' : 'points'}</span></span>
{/snippet}

<style>
	.top { display: flex; align-items: center; gap: 12px; }
	.top > div { flex: 1; min-width: 0; }
	.total { font-size: 17px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.total b { font-size: 40px; font-weight: 400; line-height: 1; letter-spacing: -0.04em; color: var(--ink); }
	.top .meta { margin-top: 4px; }
	.top .text-btn { min-width: 44px; min-height: 44px; display: grid; place-items: center; }
	.bar { position: relative; display: block; height: 6px; margin-top: 16px; border-radius: 99px; background: var(--fill); }
	.bar i { display: block; height: 100%; border-radius: 99px; background: #4f8f45; transition: width 240ms var(--ease); }
	/* Where the tree is. */
	.bar u { position: absolute; top: -4px; width: 2px; height: 14px; border-radius: 2px; background: var(--ink); }
	.newer { margin-top: 12px; }
	.half { margin-top: 20px; }
	.half-head { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
	.half-head h2 { flex: 1; font-size: clamp(18px, 5.6vw, 22px); }
	.half-head > span { font-size: 15px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.half-head .text-btn { display: grid; place-items: center end; min-width: 52px; }
	.task { display: flex; align-items: center; border-top: 1px solid var(--line); }
	.task:first-child { border-top: 0; }
	.tick { display: grid; place-items: center start; width: 38px; height: 52px; padding: 0; border: 0; background: none; color: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
	.tick:active .mark { transform: scale(0.88); }
	.task > a { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 8px 0; color: inherit; font-size: 17px; line-height: 1.25; text-decoration: none; }
	.task .name small { display: block; margin: 2px 0 0; }
	.off { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; margin-top: 8px; border-top: 1px solid var(--line); color: inherit; font-size: 16px; text-decoration: none; }
	.off > :last-child { display: flex; align-items: center; gap: 8px; font-size: 15px; color: var(--muted); font-variant-numeric: tabular-nums; }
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
