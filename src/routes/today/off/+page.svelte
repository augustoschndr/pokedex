<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';

	let { data } = $props();
	let busy = $state(false);
	let problem = $state('');
	const say = (iso: string, how: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { ...how, timeZone: 'UTC' });
	const name = ['This week', 'Next week'];
</script>

<svelte:head><title>Days off · Pokedex</title></svelte:head>

<main class="rest">
	<a class="back-btn" href="/today">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Today
	</a>
	<h1 style="margin-top: 16px">Days off <span class="soft" aria-live="polite">{data.left} {data.left === 1 ? 'day' : 'days'} to take</span></h1>
	<p class="meta" style="margin-top: 12px">Each week gives you one. Take it on any day, or keep it: what you don’t use adds up. A day off keeps your streak, and if you grow the Tree anyway you get the day back the next morning.</p>
	{#if problem}<p class="error" role="alert" style="margin-top: 12px">{problem}</p>{/if}

	{#each data.weeks as week, w (week[0].day)}
		<section>
			<h2>{name[w] ?? `${say(week[0].day, { day: 'numeric', month: 'short' })} to ${say(week[6].day, { day: 'numeric', month: 'short' })}`}</h2>
			<div class="week">
				{#each week as d (d.day)}
					<form
						method="POST"
						use:enhance={() => {
							busy = true;
							problem = '';
							return async ({ result }) => {
								if (result.type === 'error') problem = 'No connection. Nothing changed, so tap again.';
								else {
									if (result.type === 'failure') problem = String(result.data?.message);
									await invalidateAll();
								}
								busy = false;
							};
						}}
					>
						<input type="hidden" name="day" value={d.day} />
						<input type="hidden" name="off" value={d.off ? '' : '1'} />
						<button class:is-off={d.off} class:is-today={d.day === data.today} disabled={busy || !d.open} aria-pressed={d.off} aria-label="{say(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}, day off"><span>{say(d.day, { weekday: 'narrow' })}</span><b>{Number(d.day.slice(8))}</b></button>
					</form>
				{/each}
			</div>
		</section>
	{/each}
</main>

<style>
	:global(.pane) > main.rest { max-width: 560px; }
	section { margin-top: 28px; }
	h2 { font: 500 12px/1.3 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
	.week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; margin-top: 8px; }
	button { position: relative; display: grid; place-content: center; justify-items: center; gap: 2px; width: 100%; height: 60px; padding: 0; border: 1px solid var(--line); border-radius: 14px; background: var(--card); color: var(--ink); font: inherit; touch-action: manipulation; transition: transform 110ms var(--ease); }
	button::after { content: ''; position: absolute; inset: 0 -3px; } /* 40px to touch at 320px */
	button:active { transform: scale(0.96); }
	button span { font-size: 12px; color: var(--muted); }
	button b { font-size: 18px; font-weight: 500; font-variant-numeric: tabular-nums; }
	button.is-today { border-color: var(--ink); }
	button.is-off { border-color: transparent; background: var(--ink); color: var(--bg); }
	button.is-off span { color: inherit; opacity: 0.7; }
	button:disabled:not(.is-off) { border-color: transparent; background: none; opacity: 0.4; }
</style>
