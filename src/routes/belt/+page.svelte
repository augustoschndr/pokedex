<script lang="ts">
	import { enhance } from '$app/forms';
	import BeltArt from '$lib/components/BeltArt.svelte';
	import { formatShort } from '$lib/calendar';
	import { keepForm } from '$lib/keep-form';
	import { beltAsk, beltOf, BELTS, BIG_GOALS, BLACK, DAY_GOAL } from '$lib/learn/belt';
	import { WEEKLY_JOURNAL, WEEKLY_POSTS } from '$lib/learn/course';

	let { data } = $props();
	const belt = $derived(data.belt);
	let saved = $state<number | null>(null);
	let failed = $state<number | null>(null);
	let countSaved = $state(false);
	let countFailed = $state('');
	const best = $derived(data.followers?.best ?? 0);
	const bars = $derived([
		{ label: 'XP', have: data.xp, want: belt.next.xp, part: belt.xpPart },
		{ label: 'Posts out', have: data.posts, want: belt.next.posts, part: belt.postsPart },
		...(belt.next.followers ? [{ label: 'Followers', have: best, want: belt.next.followers, part: Math.min(1, best / belt.next.followers) }] : [])
	]);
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
				{#each bars as { label, have, want, part } (label)}
					<div class="ask">
						<p><span>{label}</span><b>{n(Math.min(have, want))} / {n(want)}</b></p>
						<span class="ask-bar" aria-hidden="true"><i style:width="{part * 100}%"></i></span>
					</div>
				{/each}
			</div>

			<section class="section">
				<h2>The big goals</h2>
				<p class="meta" style="margin-top: 8px">Work earns the coloured belts. Black and every dan after it also ask for people who follow you, all your accounts together.</p>
				<ol class="goals">
					{#each BIG_GOALS as goal, i (goal)}
						{@const now = data.bigGoal?.goal === goal}
						<li class:is-now={now} class:is-ahead={!now && (data.bigGoal?.goal ?? Infinity) < goal}>
							<p><b>{n(goal)}</b><span>{beltOf(BLACK + i).name.replace('Black belt, ', '')}{now && data.followers ? ` · ${n(goal - data.bigGoal!.have)} to go` : ''}</span></p>
							{#if now && data.bigGoal}<span class="goal-bar" aria-hidden="true"><i style:width="{data.bigGoal.part * 100}%"></i></span>{/if}
							{#if !now && (data.bigGoal?.goal ?? Infinity) > goal}<span class="visually-hidden">Reached</span>{/if}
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
				<h2>Belts and badges</h2>
				<p class="meta" style="margin-top: 8px">Trees are for days, dragons for weeks, belts for months. Each belt is a longer climb than the last and teaches a different martial art, which is its badge.</p>
				<ol class="rows">
					{#each BELTS as step, i (step.name)}
						{@const need = beltOf(i)}
						<li class="row" class:is-ahead={i > belt.now.rank} aria-current={i === belt.now.rank ? 'step' : undefined}>
							<BeltArt color={step.color} dan={i === BLACK ? 1 : 0} width={56} />
							<div class="row-main">
								<p class="row-title">{step.name}{#if i === belt.now.rank}<span class="here">You are here</span>{/if}</p>
								<p class="row-sub">{i ? `${n(need.xp)} XP and ${need.posts} posts${need.followers ? `, and ${n(need.followers)} followers` : ''}` : 'Where everyone starts'}</p>
								{#if step.art}<p class="lesson">{step.art.name}, {step.art.from}<span>{step.art.lesson}</span></p>{/if}
							</div>
							{#if step.art}<span class="disc small-disc" class:is-won={i <= belt.now.rank} style:--ring={step.color} aria-hidden="true">{step.art.emoji}</span><span class="visually-hidden">{i <= belt.now.rank ? 'Badge earned' : 'Badge not earned yet'}</span>{/if}
						</li>
					{/each}
				</ol>
				<p class="meta" style="margin-top: 12px">After black come the dans, each a longer climb and the next big goal. A belt is never taken back for a quiet week.</p>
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
	.here { margin-left: 8px; font-size: 13px; color: var(--accent); }
	.lesson { margin-top: 8px; font-size: 14px; line-height: 1.35; }
	.lesson span { display: block; font-size: 13px; color: var(--muted); }
	.goals { list-style: none; margin-top: 12px; }
	.goals li { padding: 12px 0; border-bottom: 1px solid var(--line); }
	.goals p { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-variant-numeric: tabular-nums; }
	.goals b { font-weight: 500; }
	.goals p span { font-size: 14px; color: var(--muted); }
	.goals .is-now b { font-size: 28px; line-height: 1.15; }
	.goals .is-ahead { opacity: 0.7; }
	.goal-bar { display: block; height: 6px; margin-top: 12px; border-radius: 99px; background: var(--fill); overflow: hidden; }
	.goal-bar i { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
	.followers { margin-top: 20px; }
	.followers label { font-weight: 500; }
	.followers div { display: flex; align-items: center; gap: 8px; margin: 8px 0; }
	.followers .field { flex: 1; min-width: 0; min-height: 44px; padding: 8px 14px; background: var(--card); }
	.followers .chip { flex: none; min-height: 44px; padding: 0 16px; border: 0; font-size: 14px; font-weight: 600; }
	.slip { display: flex; align-items: center; gap: 12px; }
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
	.small-disc { flex: none; width: 48px; height: 48px; margin: 0; font-size: 22px; filter: grayscale(1); opacity: 0.45; }
	.small-disc.is-won { box-shadow: inset 0 0 0 2px var(--ring); filter: none; opacity: 1; }
	.is-locked .disc { background: none; box-shadow: inset 0 0 0 1px var(--line); font-size: 30px; }
	.is-locked .disc { filter: grayscale(1); opacity: 0.45; }
	@media (min-width: 744px) and (max-width: 1023px) { .badges { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
	@media (min-width: 1024px) {
		.belt-card { margin-top: 0; }
		.badges { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	}
</style>
