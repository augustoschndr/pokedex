<script lang="ts">
	let { days, today }: { days: { day: string; tree: boolean; part: number; off: boolean }[]; today: string } = $props();
	const letter = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });
	const rests = $derived(days.filter((d) => d.off).length);
	const grown = $derived(days.filter((d) => d.tree).length);
</script>

<!-- One tree per day that reached the goal. A day under way fills from the bottom, a day to come is a dashed ring. -->
<span class="strip" role="img" aria-label="{grown} of 7 days grew a tree{rests ? `, ${rests} off` : ''}">
	{#each days as d (d.day)}
		<span class="d" class:is-today={d.day === today} class:is-ahead={d.day > today}>
			<span class="wd">{letter(d.day)}</span>
			<span class="spot">
				{#if d.tree}<img src="/cards/tree.webp" alt="" width="40" height="40" />
				{:else if d.off}<span class="off">Off</span>
				{:else}<span class="seed">{#if d.part > 0}<i style:height="{d.part * 100}%"></i>{/if}</span>{/if}
			</span>
			<span class="n">{Number(d.day.slice(8))}</span>
		</span>
	{/each}
</span>

<style>
	.strip { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); margin: 0 -4px; }
	.d { display: grid; justify-items: center; gap: 6px; padding: 10px 0 8px; border-radius: 14px; }
	.d.is-today { background: var(--fill); }
	.wd { font-family: var(--mono); font-size: 11px; letter-spacing: 0.02em; text-transform: uppercase; color: var(--muted); }
	.spot { display: grid; place-items: center; height: 40px; }
	.spot img { display: block; width: 40px; height: 40px; }
	.seed { position: relative; width: 28px; height: 28px; border: 1.5px solid color-mix(in srgb, var(--ink) 24%, transparent); border-radius: 50%; overflow: hidden; }
	.off { font-size: 13px; color: var(--muted); }
	.is-ahead .seed { border-style: dashed; }
	.seed i { position: absolute; inset: auto 0 0; background: #4f8f45; }
	.n { font-size: 15px; font-variant-numeric: tabular-nums; }
	.is-ahead .n { color: var(--muted); }
	.is-today .n { font-weight: 600; }
</style>
