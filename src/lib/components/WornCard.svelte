<script lang="ts">
	import { ARTS, beltAsk, cardId, type BeltView } from '$lib/learn/belt';

	let { belt, trees, dragons }: { belt: BeltView; trees: number; dragons: number } = $props();
	const id = $derived(cardId(belt.now));
</script>

<a class="worn" href="/belt">
	<!-- The three still pictures of the card. The 3D one waits on the Belt page, so Today stays light. -->
	<span class="card" aria-hidden="true">
		<span class="window"><img src="/cards/{id}-bg.webp" alt="" /><img src="/cards/{id}-char.webp" alt="" /></span>
		<img class="print" src="/cards/{id}-frame.webp" alt="" />
	</span>
	<span class="facts">
		<b>{belt.now.name}</b>
		<span class="sport">{ARTS[belt.now.art].name}</span>
		<span class="bars" aria-hidden="true"><i><b style:width="{belt.xpPart * 100}%"></b></i><i><b style:width="{belt.postsPart * 100}%"></b></i></span>
		<span class="ask">{beltAsk(belt)}</span>
		<span class="earned">
			<span><img src="/cards/tree.webp" alt="" width="32" height="32" />{trees}<span class="visually-hidden"> trees</span></span>
			<span><img src="/cards/dragon.webp" alt="" width="32" height="32" />{dragons}<span class="visually-hidden"> dragons</span></span>
		</span>
	</span>
</a>

<style>
	.worn { display: flex; align-items: center; gap: 20px; color: inherit; text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); }
	.worn:active { opacity: 0.55; }
	.card { position: relative; flex: none; width: 124px; aspect-ratio: 63 / 88; border-radius: 5.2% / 3.7%; overflow: hidden; background: #f4f1ea; transform: rotate(-3deg); box-shadow: 0 1px 1px rgba(23, 21, 19, 0.14), 0 14px 24px -8px rgba(23, 21, 19, 0.34); }
	.window { position: absolute; left: 7.59%; top: 14.16%; width: 84.87%; height: 66.32%; overflow: hidden; }
	.window img { position: absolute; inset: -3.76%; width: 107.52%; max-width: none; height: 107.52%; }
	.print { position: absolute; inset: 0; width: 100%; height: 100%; }
	.facts { flex: 1; min-width: 0; }
	.facts > b { display: block; font-size: 26px; font-weight: 400; line-height: 1.05; letter-spacing: -0.035em; }
	.sport, .ask { display: block; font-size: 14px; line-height: 1.35; color: var(--muted); }
	.sport { margin-top: 2px; }
	.ask { margin-top: 8px; font-variant-numeric: tabular-nums; }
	.bars { display: flex; gap: 4px; margin-top: 14px; }
	.bars i { flex: 1; height: 6px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.bars b { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
	.earned { display: flex; gap: 16px; margin-top: 10px; font-size: 16px; font-variant-numeric: tabular-nums; }
	.earned > span { display: flex; align-items: center; gap: 6px; }
</style>
