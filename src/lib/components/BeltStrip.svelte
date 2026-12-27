<script lang="ts">
	import { beltAsk, type BeltView, type BigGoalView } from '$lib/learn/belt';
	import BeltArt from './BeltArt.svelte';

	let { belt, bigGoal, trees, dragons }: { belt: BeltView; bigGoal: BigGoalView | null; trees: number; dragons: number } = $props();
</script>

<a class="belt-strip" href="/belt">
	<BeltArt color={belt.now.color} dan={belt.now.dan} width={64} />
	<span class="belt-main">
		<b>{belt.now.name}</b>
		<span class="belt-ask">{beltAsk(belt)} to {belt.next.name}</span>
		<span class="belt-bars" aria-hidden="true"><i><b style:width="{belt.xpPart * 100}%"></b></i><i><b style:width="{belt.postsPart * 100}%"></b></i></span>
		{#if bigGoal}<span class="belt-ask big">Big goal: {bigGoal.have ? `${bigGoal.have.toLocaleString('en')} of ` : ''}{bigGoal.goal.toLocaleString('en')} followers</span>{/if}
	</span>
	<span class="belt-won"><span aria-hidden="true">🌳</span> {trees}<span class="visually-hidden"> trees</span><br /><span aria-hidden="true">🐉</span> {dragons}<span class="visually-hidden"> dragons</span></span>
</a>

<style>
	.belt-strip { display: flex; align-items: center; gap: 16px; color: inherit; text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); }
	.belt-strip:active { opacity: 0.55; }
	.belt-main { flex: 1; min-width: 0; }
	.belt-main > b { display: block; font-weight: 500; line-height: 1.3; }
	.belt-ask { display: block; margin-top: 2px; font-size: 13px; line-height: 1.35; color: var(--muted); }
	.big { margin-top: 8px; font-variant-numeric: tabular-nums; }
	.belt-bars { display: flex; gap: 4px; margin-top: 8px; }
	.belt-bars i { flex: 1; height: 4px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.belt-bars b { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
	.belt-won { flex: none; font-size: 14px; line-height: 1.6; color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
