<script lang="ts">
	import { enhance } from '$app/forms';
	import BeltArt from '$lib/components/BeltArt.svelte';
	import { keepForm } from '$lib/keep-form';
	import { beltAsk, BELTS, DAY_GOAL } from '$lib/learn/belt';
	import { WEEKLY_JOURNAL, WEEKLY_POSTS } from '$lib/learn/course';

	let { data } = $props();
	const belt = $derived(data.belt);
	let saved = $state<number | null>(null);
	let failed = $state<number | null>(null);
	const n = (value: number) => value.toLocaleString('en');
</script>

<svelte:head><title>Belt · Pokedex</title></svelte:head>

<main>
	<a class="back-btn" href="/more">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Library
	</a>
	<h1 style="margin-top: 16px">{belt.now.name} <span class="soft">{beltAsk(belt)} to {belt.next.name}</span></h1>

	<div class="dash">
		<div class="belt-lead">
			<div class="hero-card belt-card">
				<BeltArt color={belt.now.color} dan={belt.now.dan} width={280} />
				{#each [['XP', data.xp, belt.next.xp, belt.xpPart], ['Posts out', data.posts, belt.next.posts, belt.postsPart]] as const as [label, have, want, part] (label)}
					<div class="ask">
						<p><span>{label}</span><b>{n(Math.min(have, want))} / {n(want)}</b></p>
						<span class="ask-bar" aria-hidden="true"><i style:width="{part * 100}%"></i></span>
					</div>
				{/each}
			</div>

			<section class="section">
				<h2>The way to black</h2>
				<ol class="rows">
					{#each BELTS as step, i (step.name)}
						<li class="row" class:is-ahead={i > belt.now.rank}>
							<BeltArt color={step.color} dan={i === BELTS.length - 1 ? 1 : 0} width={56} />
							<div class="row-main"><p class="row-title">{step.name}</p><p class="row-sub">{step.xp ? `${n(step.xp)} XP and ${step.posts} posts` : 'Where everyone starts'}</p></div>
							<span class="row-end" class:is-hot={i === belt.now.rank}>{i === belt.now.rank ? 'You are here' : i < belt.now.rank ? 'Earned' : ''}</span>
						</li>
					{/each}
				</ol>
				<p class="meta" style="margin-top: 12px">After black come the dans, one every 4,000 XP and 50 posts. A belt is never taken back for a quiet week.</p>
			</section>
		</div>

		<div class="dash-rest">
			<section class="section">
				<h2>Trees · {data.trees}</h2>
				<p class="meta" style="margin-top: 8px">One for every day you reach {DAY_GOAL} XP.</p>
				{#if data.trees}
					<p class="grove" role="img" aria-label="{data.trees} trees">{'🌳'.repeat(Math.min(data.trees, 120))}</p>
				{:else}
					<p class="grove is-empty" aria-hidden="true">🌳</p>
				{/if}
			</section>

			<section class="section">
				<h2>Dragons · {data.dragons}</h2>
				<p class="meta" style="margin-top: 8px">One for every week with the whole rhythm: {WEEKLY_POSTS} posts, the Letter and {WEEKLY_JOURNAL} journal days. Every six open something real.</p>
				{#each data.rewards as reward, tier (reward.at)}
					<div class="tier" class:is-open={data.dragons >= reward.at}>
						<p class="six" role="img" aria-label="{Math.max(0, Math.min(6, data.dragons - tier * 6))} of 6 dragons">{#each Array(6) as _, i}<span class:is-empty={data.dragons <= tier * 6 + i}>🐉</span>{/each}</p>
						<form method="POST" action="?/reward" use:enhance={keepForm((end) => { saved = end === 'saved' ? reward.at : null; failed = end === 'saved' ? null : reward.at; })}>
							<input type="hidden" name="at" value={reward.at} />
							<input class="field" name="text" maxlength="120" autocomplete="off" enterkeyhint="done" aria-label="Reward at {reward.at} dragons" placeholder="At {reward.at}, I give myself…" value={reward.text} oninput={() => (saved = null)} />
							<button class="chip">{saved === reward.at ? 'Saved' : 'Save'}</button>
						</form>
						{#if failed === reward.at}<p class="error" role="alert">Not saved. Your words are still here, so try again.</p>{/if}
						{#if data.dragons >= reward.at && reward.text}<p class="won-it">Yours. Go get it.</p>{/if}
					</div>
				{/each}
			</section>

			<section class="section">
				<h2>Achievements</h2>
				<ul class="badges">
					{#each data.badges as badge (badge.key)}
						<li class:is-locked={!badge.level}>
							<span class="disc" aria-hidden="true">{badge.emoji}{#if badge.level > 1}<b>×{badge.level}</b>{/if}</span>
							<p class="row-title">{badge.name}{#if badge.level > 1}<span class="visually-hidden">, level {badge.level}</span>{/if}</p>
							<p class="row-sub">{badge.next ? `${badge.have} of ${badge.next} ${badge.unit}` : `${badge.have} ${badge.unit}`}</p>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
</main>

<style>
	.belt-card { display: flex; flex-direction: column; align-items: center; gap: 16px; margin-top: 24px; }
	.belt-card :global(.belt-art) { margin: 8px 0 16px; }
	.ask { width: 100%; }
	.ask p { display: flex; justify-content: space-between; font-size: 14px; }
	.ask p span { opacity: 0.7; }
	.ask b { font-weight: 500; font-variant-numeric: tabular-nums; }
	.ask-bar { display: block; height: 8px; margin-top: 8px; border-radius: 99px; background: color-mix(in srgb, currentColor 18%, transparent); overflow: hidden; }
	.ask-bar i { display: block; height: 100%; border-radius: 99px; background: #a9c5f0; }
	:global([data-theme="dark"]) .ask-bar i { background: #2443c9; }
	.row.is-ahead .row-main { opacity: 0.7; }
	.grove { margin-top: 16px; font-size: 24px; line-height: 1.35; overflow-wrap: anywhere; }
	.is-empty { filter: grayscale(1); opacity: 0.28; }
	.tier { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
	.six { display: flex; gap: 8px; font-size: 26px; line-height: 1.2; }
	.tier form { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
	.tier .field { flex: 1; min-width: 0; min-height: 44px; padding: 8px 14px; background: var(--card); }
	.tier .chip { flex: none; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 600; }
	.tier.is-open .field { border-color: var(--accent); }
	.won-it { margin-top: 8px; font-size: 14px; color: var(--accent); font-weight: 500; }
	.badges { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; margin-top: 16px; }
	.disc { position: relative; display: grid; place-items: center; width: 64px; height: 64px; margin-bottom: 8px; border-radius: 50%; background: var(--fill); font-size: 30px; line-height: 1; }
	.disc b { position: absolute; right: -10px; bottom: 0; padding: 2px 8px; border: 2px solid var(--bg); border-radius: 99px; background: var(--accent); color: #fff; font-size: 12px; font-weight: 600; line-height: 1.3; }
	.is-locked .disc { background: none; box-shadow: inset 0 0 0 1px var(--line); font-size: 30px; }
	.is-locked .disc { filter: grayscale(1); opacity: 0.45; }
	@media (min-width: 744px) and (max-width: 1023px) { .badges { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
	@media (min-width: 1024px) {
		.belt-card { margin-top: 0; }
		.badges { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	}
</style>
