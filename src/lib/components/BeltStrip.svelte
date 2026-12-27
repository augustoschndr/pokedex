<script lang="ts">
	import { ARTS, beltAsk, type BeltView } from '$lib/learn/belt';
	import BeltArt from './BeltArt.svelte';

	let { belt, trees, dragons }: { belt: BeltView; trees: number; dragons: number } = $props();
	const art = $derived(ARTS[belt.next.art]);
</script>

<a class="belt-strip" href="/belt">
	<BeltArt color={belt.now.color} dan={belt.now.black ? 1 : 0} width={64} />
	<span class="belt-main">
		<b>{belt.now.name}, {ARTS[belt.now.art].name}</b>
		<span class="belt-ask">{beltAsk(belt)}</span>
		<span class="belt-bars" aria-hidden="true"><i><b style:width="{belt.xpPart * 100}%"></b></i><i><b style:width="{belt.postsPart * 100}%"></b></i></span>
		<span class="belt-ask big">{art.name} black belt at {art.goal.toLocaleString('en')} followers{belt.have ? `, you have ${belt.have.toLocaleString('en')}` : ''}</span>
	</span>
	<span class="belt-won"><span><img src="/cards/tree.webp" alt="" width="28" height="28" />{trees}<span class="visually-hidden"> trees</span></span><span><img src="/cards/dragon.webp" alt="" width="28" height="28" />{dragons}<span class="visually-hidden"> dragons</span></span></span>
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
	.belt-won { flex: none; display: grid; gap: 4px; font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.belt-won > span { display: flex; align-items: center; gap: 6px; }
</style>
