<script lang="ts">
	import { enhance } from '$app/forms';
	import CardArt from '$lib/components/CardArt.svelte';
	import Insignias from '$lib/components/Insignias.svelte';
	import { formatShort } from '$lib/calendar';
	import { keepForm } from '$lib/keep-form';
	import { BOARD_POINTS, TREE_POINTS } from '$lib/learn/board';
	import { ARTS, beltAsk, beltOf, BELTS, BLACK, cardId } from '$lib/learn/belt';
	import { WEEKLY_JOURNAL, WEEKLY_POSTS, WEEKLY_QUESTS, WEEKLY_TREES } from '$lib/learn/course';
	import STAGES from '$lib/learn/stages.json';

	let { data } = $props();
	const belt = $derived(data.belt);
	let saved = $state<number | null>(null);
	let failed = $state<number | null>(null);
	let countSaved = $state(false);
	let countFailed = $state('');
	/** The art being climbed now. After a black belt that is the next one. */
	const climb = $derived(belt.next.art);
	const won = (i: number) => i < belt.now.art || (i === belt.now.art && belt.now.black);
	const best = $derived(data.followers?.best ?? 0);
	const bars = $derived([
		{ label: 'XP', have: data.xp, want: belt.next.xp, part: belt.xpPart },
		{ label: 'Posts out', have: data.posts, want: belt.next.posts, part: belt.postsPart },
		...(belt.next.followers ? [{ label: 'Followers', have: best, want: belt.next.followers, part: Math.min(1, best / belt.next.followers) }] : [])
	]);
	/** A card you own that you tapped to look at. Otherwise the one you wear. */
	let picked = $state<{ art: number; step: number } | null>(null);
	const card = $derived(picked ?? belt.now);
	const stage = $derived(STAGES[card.art][card.step]);
	let hero = $state<HTMLElement>();
	function look(art: number, step: number) {
		picked = { art, step };
		hero?.scrollIntoView({ block: 'start', behavior: 'smooth' });
	}
	const n = (value: number) => value.toLocaleString('en');
</script>

<svelte:head><title>Belt · Pokedex</title></svelte:head>

<main>
	<a class="back-btn" href="/more">
		<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M11 4L6 9l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
		Library
	</a>
	<h1 style="margin-top: 16px">{belt.now.name}, {ARTS[belt.now.art].name} <span class="soft">{beltAsk(belt)}</span></h1>

	<div class="dash">
		<div class="belt-lead">
			<div class="hero-card belt-card" bind:this={hero}>
				<div class="card-spot"><CardArt id={cardId(card)} hold label="{BELTS[card.step].name} belt card, {ARTS[card.art].name}: {stage[0]}" /></div>
				<p class="card-line" aria-live="polite"><b>{stage[0]}</b>{stage[1]}</p>
				{#each bars as { label, have, want, part } (label)}
					<div class="ask">
						<p><span>{label}</span><b>{n(Math.min(have, want))} / {n(want)}</b></p>
						<span class="ask-bar" aria-hidden="true"><i style:width="{part * 100}%"></i></span>
					</div>
				{/each}
			</div>

			<section class="section">
				<h2>Insignias</h2>
				<Insignias trees={data.trees} dragons={data.dragons} />
				<p class="meta" style="margin-top: 16px">A tree for every day you reach {TREE_POINTS} of your {BOARD_POINTS} points. A dragon for every week with {WEEKLY_TREES} trees, {WEEKLY_POSTS} posts, the Letter, {WEEKLY_JOURNAL} journal days and {WEEKLY_QUESTS} quests.</p>
			</section>

			<section class="section">
				<h2>Seven martial arts</h2>
				<p class="meta" style="margin-top: 8px">Trees are for days, dragons for weeks, belts for months, and an art is the whole climb. You can't earn the same black belt twice, so each big goal is a new art, from white to black. The black belt wins its card. Tap one you own to look at it.</p>
				<ol class="goals">
					{#each ARTS as art, i (art.name)}
						{@const now = i === climb}
						<li class:is-now={now} class:is-ahead={i > climb}>
							<div><p><b>{art.name}</b><span>{art.from}</span></p><p><span>{n(art.goal)} followers{now && best ? `, ${n(Math.max(0, art.goal - best))} to go` : ''}</span></p>
							{#if now}<span class="goal-bar" aria-hidden="true"><i style:width="{Math.min(1, best / art.goal) * 100}%"></i></span><p class="lesson">{art.lesson}</p>{/if}</div>
							{#if won(i)}<button class="face is-won" style:background-image="url(/cards/arts.webp)" style:--at={i} style:--of={ARTS.length} style:--ring={BELTS[BLACK].color} onclick={() => look(i, BLACK)}><span class="visually-hidden">Look at the {art.name} black belt card</span></button>
							{:else}<span class="face" style:--at={i} style:--of={ARTS.length} style:background-image="url(/cards/arts.webp)" aria-hidden="true"></span><span class="visually-hidden">Card not won yet</span>{/if}
						</li>
					{/each}
				</ol>
				<form class="followers" method="POST" action="?/followers" use:enhance={keepForm((end) => { countSaved = end === 'saved'; countFailed = end === 'saved' ? '' : end === 'offline' ? 'No connection. Nothing is lost, so try again.' : 'Not saved. Write the whole number, like 1240.'; })}>
					<label for="count">Your followers today</label>
					<div><input id="count" class="field" name="count" inputmode="numeric" autocomplete="off" enterkeyhint="done" placeholder="Such as 1240" value={data.followers?.count ?? ''} oninput={() => { countSaved = false; countFailed = ''; }} aria-describedby="count-note" />
					<button class="chip">{countSaved ? 'Saved' : 'Save'}</button></div>
					{#if countFailed}<p id="count-note" class="error" role="alert">{countFailed}</p>
					{:else}<p id="count-note" class="meta">{data.followers ? `Last count on ${formatShort(data.followers.day)}. ` : ''}Once a week is enough. Your best count is the one that stays.</p>{/if}
				</form>
				{#if data.followers && best > data.followers.count}
					<form class="slip" method="POST" action="?/slip" use:enhance={keepForm((end) => (countFailed = end === 'offline' ? 'No connection. Nothing is lost, so try again.' : ''))}><p class="meta">Your best is {n(best)}.</p><button class="text-btn">That was a slip</button></form>
				{/if}
			</section>

			<section class="section">
				<h2>The way to black in {ARTS[climb].name}</h2>
				<ol class="rows">
					{#each BELTS as step, i (step.name)}
						{@const need = beltOf(climb * BLACK + i)}
						{@const here = need.rank === belt.now.rank}
						{@const own = i === 0 || need.rank <= belt.now.rank}
						<li class="row" class:is-ahead={!own} aria-current={here ? 'step' : undefined}>
							{#if own}<button class="face is-won" style:background-image="url(/cards/{climb + 1}-row.webp)" style:--at={i} style:--of={BELTS.length} style:--ring={step.color} onclick={() => look(climb, i)}><span class="visually-hidden">Look at the {step.name} belt card</span></button>
							{:else}<span class="face" style:background-image="url(/cards/{climb + 1}-row.webp)" style:--at={i} style:--of={BELTS.length} aria-hidden="true"></span>{/if}
							<div class="row-main"><p class="row-title">{step.name}{#if own}<span class="stage-name">{STAGES[climb][i][0]}</span>{/if}</p><p class="row-sub">{i ? `${n(need.xp)} XP and ${need.posts} posts${need.followers ? `, and ${n(need.followers)} followers` : ''}` : 'Where every climb starts'}</p></div>
							<span class="row-end" class:is-hot={here}>{here ? 'You are here' : i === 0 || need.rank < belt.now.rank ? 'Earned' : ''}</span>
						</li>
					{/each}
				</ol>
				<p class="meta" style="margin-top: 12px">Each belt is a longer climb than the last. XP and posts count from your very first one. A belt is never taken back for a quiet week.</p>
			</section>
		</div>

		<div class="dash-rest">
			<section class="section">
				<h2>Dragons · {data.dragons}</h2>
				<p class="meta" style="margin-top: 8px">Every nine open something real.</p>
				{#each data.rewards as reward, tier (reward.at)}
					<div class="tier" class:is-open={data.dragons >= reward.at}>
						<p class="nine" role="img" aria-label="{Math.max(0, Math.min(9, data.dragons - tier * 9))} of 9 dragons">{#each Array(9) as _, i}<img src="/cards/dragon.webp" alt="" width="32" height="32" class:is-empty={data.dragons <= tier * 9 + i} />{/each}</p>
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
	.belt-card { display: flex; flex-direction: column; align-items: center; gap: 16px; margin-top: 24px; scroll-margin-top: 16px; }
	.card-spot { width: calc(100% + 48px); height: clamp(440px, 124vw, 560px); margin: -24px -24px -8px; border-radius: 24px 24px 0 0; overflow: hidden; }
	.card-line { align-self: flex-start; margin-bottom: 8px; font-size: 14px; }
	.card-line b { display: block; font-size: 24px; font-weight: 500; letter-spacing: -0.03em; line-height: 1.2; }
	.stage-name { margin-left: 8px; font-size: 14px; font-weight: 400; color: var(--muted); }
	/* One picture in a strip of them. Until it is won only the shape shows. */
	.face { position: relative; flex: none; width: 56px; height: 56px; padding: 0; border: 0; border-radius: 50%; background-color: transparent; background-size: calc(var(--of) * 100%) 100%; background-position: calc(var(--at) / (var(--of) - 1) * 100%) 0; background-repeat: no-repeat; filter: brightness(0); opacity: 0.16; }
	.face.is-won { background-color: var(--fill); box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ring), 0 0 0 5px var(--line); filter: none; opacity: 1; cursor: pointer; touch-action: manipulation; transition: transform 160ms var(--ease); }
	.face.is-won:active { transform: scale(0.94); }
	:global([data-theme="dark"]) .face:not(.is-won) { filter: brightness(0) invert(1); }
	.ask { width: 100%; }
	.ask p { display: flex; justify-content: space-between; font-size: 14px; }
	.ask p span { opacity: 0.7; }
	.ask b { font-weight: 500; font-variant-numeric: tabular-nums; }
	.ask-bar { display: block; height: 8px; margin-top: 8px; border-radius: 99px; background: color-mix(in srgb, currentColor 18%, transparent); overflow: hidden; }
	.ask-bar i { display: block; height: 100%; border-radius: 99px; background: #a9c5f0; }
	:global([data-theme="dark"]) .ask-bar i { background: #2443c9; }
	.row.is-ahead .row-main { opacity: 0.7; }
	.goals { list-style: none; margin-top: 12px; }
	.goals li { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
	.goals li > div { flex: 1; min-width: 0; }
	.goals p { font-variant-numeric: tabular-nums; }
	.goals b { margin-right: 8px; font-weight: 500; }
	.goals p span { font-size: 14px; color: var(--muted); }
	.goals .is-now b { font-size: 28px; line-height: 1.15; letter-spacing: -0.03em; }
	.goals .is-ahead > div { opacity: 0.7; }
	.goals .lesson { margin-top: 8px; font-size: 14px; }
	.goal-bar { display: block; height: 6px; margin-top: 12px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.goal-bar i { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
	.followers { margin-top: 20px; }
	.followers label { font-weight: 500; }
	.followers div { display: flex; align-items: center; gap: 8px; margin: 8px 0; }
	.followers .field { flex: 1; min-width: 0; min-height: 44px; padding: 8px 14px; background: var(--card); }
	.followers .chip { flex: none; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 600; }
	.slip { display: flex; align-items: center; gap: 12px; }
	.is-empty { filter: grayscale(1); opacity: 0.28; }
	.tier { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
	.nine { display: flex; gap: clamp(0px, 1vw, 6px); }
	.nine img { flex: 0 1 32px; min-width: 0; height: auto; }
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
	@media (min-width: 744px) and (max-width: 819px) { .badges { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
	@media (min-width: 820px) {
		/* The card is as tall as its column allows, so it never loses an edge. */
		.belt-card { margin-top: 0; container-type: inline-size; }
		.card-spot { height: clamp(360px, 138cqi, 560px); }
		.badges { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	}
</style>
