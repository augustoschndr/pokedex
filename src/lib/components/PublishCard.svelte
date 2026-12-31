<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { addDays, whenOf } from '$lib/calendar';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import SongPicker from '$lib/components/SongPicker.svelte';
	import { keepForm } from '$lib/keep-form';
	import { byHand, isVideo, ownTarget, planFor, takesSong, TARGET_NAME, TARGETS, X_LIMIT, xCost, xLength, type Song, type Target } from '$lib/social';
	import type { PieceView } from '$lib/server/pieces';

	type Account = { platform: Target; id: string; handle: string; longPosts: boolean; problem: string | null };
	type Out = { status: string; platform: Target; account: string; out: number; of: number; detail: string | null; url: string | null; text?: string; media: string[]; song?: Song; at: string | null };
	let {
		piece,
		outs,
		accounts,
		last,
		missing,
		now,
		save,
		hold,
		copy,
		onposted
	}: {
		piece: PieceView;
		outs: Out[];
		accounts: Account[];
		last: Partial<Record<Target, string>>;
		missing: boolean;
		/** The clock of the app's zone, as `2026-12-31T18:00`. */
		now: string;
		save: (...names: string[]) => Promise<void>;
		/** Fetches a file ahead, for the share sheet. */
		hold: (name: string) => Promise<File>;
		copy: (index: number, text: string) => Promise<boolean>;
		onposted: () => void;
	} = $props();

	/** Where you finish the ones Pokedex can't post. */
	const STUDIO: Partial<Record<Target, string>> = { instagram: 'https://www.instagram.com', youtube: 'https://studio.youtube.com', tiktok: 'https://www.tiktok.com/tiktokstudio/upload' };

	let open = $state(false);
	let busy = $state(false);
	let problem = $state('');
	let rowProblem = $state('');
	let copied = $state('');
	/** The first platform it goes out on pays; the others don't. */
	let fresh = false;
	/** Set while you change or finish a single platform. */
	let only = $state<Target | null>(null);
	let picks = $state<Target[]>([]);
	let texts = $state<Partial<Record<Target, string>>>({});
	let song = $state<Song>();
	/** You post it in Instagram yourself, for its music. */
	let mine = $state(false);
	let chosen = $state<Partial<Record<Target, string>>>({});
	let when = $state<'now' | 'time'>('now');
	let day = $state('');
	let time = $state('');
	let card = $state<HTMLElement>();
	let list = $state<HTMLElement>();
	let opener = $state<HTMLElement>();

	const own = $derived(ownTarget(piece.channel));
	/** A phone hands the files to another app; anywhere else they download. */
	let phone = $state(false);
	onMount(() => (phone = matchMedia('(pointer: coarse)').matches && 'share' in navigator));
	$effect(() => {
		if (phone) for (const o of outs) if (o.status === 'reminded') for (const name of o.media) void hold(name).catch(() => undefined);
	});
	async function send(o: Out) {
		// Both need the tap itself, so the copy starts first and nothing waits for it.
		if (o.text) void copy(-1, o.text).then((ok) => ok && (copied = o.platform));
		await save(...o.media);
	}
	const outOf = (t: Target) => outs.find((o) => o.platform === t);
	const accountsOf = (t: Target) => accounts.filter((a) => a.platform === t);
	const can = (t: Target) => (byHand(t) || accountsOf(t).length > 0) && planFor(t, piece.channel, piece.posts)?.needsMedia === false;
	/** Platforms it is not on yet, its own first. */
	const free = $derived(TARGETS.filter((t) => !outOf(t) && can(t)).sort((a, b) => Number(b === own) - Number(a === own)));
	const unconnected = $derived(own && !byHand(own) && !accountsOf(own).length && !outOf(own) ? own : null);

	/** Something is public already, or may be: it can only go on from the same account, now. */
	const goingOf = (t: Target) => {
		const o = outOf(t);
		return o && (o.out > 0 || o.status === 'unsure') ? o : null;
	};
	// With several accounts and no history, you pick: a post on the wrong profile can't be taken back quietly.
	const accountOf = (t: Target) => {
		const list = accountsOf(t);
		const id = goingOf(t)?.account ?? chosen[t] ?? last[t];
		return list.find((a) => a.id === id) ?? (list.length === 1 && !goingOf(t) ? list[0] : null);
	};
	const planOf = (t: Target) => planFor(t, piece.channel, piece.posts, { longPosts: accountOf(t)?.longPosts, text: texts[t], song: mine ? undefined : song });
	const orders = $derived(
		(only ? [only] : picks).flatMap((platform) => {
			const plan = planOf(platform);
			const account = accountOf(platform);
			const hand = byHand(platform) || (platform === 'instagram' && mine);
			const stop = !plan ? 'This post can not go there any more.' : !hand && !account ? (goingOf(platform) ? 'Connect the account it started on again, in Settings.' : 'Pick an account.') : plan.problems[0];
			return [{ platform, plan, hand, account: hand ? null : account, stop, left: plan?.parts.slice(outOf(platform)?.out ?? 0) ?? [] }];
		})
	);
	const names = (list: Target[]) => new Intl.ListFormat('en').format(list.map((t) => TARGET_NAME[t]));
	const auto = $derived(orders.filter((o) => !o.hand).map((o) => o.platform));
	const hand = $derived(orders.filter((o) => o.hand).map((o) => o.platform));
	const picked = $derived(day && time ? `${day}T${time}` : '');
	const stop = $derived(missing ? 'A picture or video has not arrived yet.' : when === 'time' && !picked ? 'Pick a day and a time.' : when === 'time' && picked <= now ? 'That time is over. Pick a later one.' : '');
	const summary = $derived(
		[
			auto.length && (when === 'now' ? `Goes out on ${names(auto)} right away, for everyone to see.` : picked && `Goes out on ${names(auto)} ${whenOf(picked)}, also with your phone off.`),
			hand.length && (when === 'now' ? `${names(hand)}: you post it yourself, with the text and the files ready here.` : picked && `${names(hand)}: a reminder ${auto.length ? 'at the same time' : whenOf(picked)}, and you post it yourself.`),
			auto.includes('x') && `X costs about US$${xCost(orders.find((o) => o.platform === 'x')!.left.map((p) => p.text)).toFixed(2)}.`
		]
			.filter(Boolean)
			.join(' ')
	);

	const count = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? '' : 's'}` : '');
	const files = (list: string[]) => [count(list.filter(isVideo).length, 'video'), count(list.filter((f) => !isVideo(f)).length, 'picture')].filter(Boolean).join(' and ');

	/** Today at 18:00 while that is still ahead, else the next full hour, on the day it was planned for. */
	function suggest() {
		const today = now.slice(0, 10);
		const hour = Number(now.slice(11, 13));
		if (piece.post_on && piece.post_on > today) [day, time] = [piece.post_on, '18:00'];
		else if (hour < 18) [day, time] = [today, '18:00'];
		else if (hour < 23) [day, time] = [today, `${hour + 1}:00`];
		else [day, time] = [addDays(today, 1), '18:00'];
	}

	async function start(target: Target | null) {
		const out = target && outOf(target);
		only = target;
		picks = target ? [target] : own && free.includes(own) ? [own] : free.slice(0, 1);
		problem = '';
		chosen = out ? { [out.platform]: out.account } : {};
		texts = out?.text !== undefined ? { [out.platform]: out.text } : {};
		song = out?.song;
		mine = out?.platform === 'instagram' && !out.account;
		if (out?.at && out.status === 'scheduled') [day, time] = out.at.split('T');
		else suggest();
		when = out?.status === 'scheduled' ? 'time' : 'now';
		open = true;
		await tick();
		card?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
		card?.focus({ preventScroll: true });
	}

	async function close() {
		open = false;
		only = null;
		await tick();
		(opener ?? list)?.focus();
	}

	const toggle = (t: Target) => (picks = picks.includes(t) ? picks.filter((p) => p !== t) : [...picks, t]);
	const line = (o: Out) => {
		const remind = !o.account;
		if (o.status === 'scheduled') return `${remind ? 'Reminds you' : 'Goes out'} ${whenOf(o.at!)}`;
		if (o.status === 'reminded') return 'Your turn: post it there';
		if (o.status === 'sending') return o.of > 1 ? `Going out: ${o.out} of ${o.of} posts are public` : 'Going out. A video can take a few minutes';
		if (o.status === 'unsure') return 'It may have gone out';
		if (o.status === 'failed') return o.out ? `${o.out} of ${o.of} posts went out` : 'It did not go out';
		return 'Posted';
	};
	const handleOf = (o: Out) => accounts.find((a) => a.platform === o.platform && a.id === o.account)?.handle;
	const answer = (done?: () => void) =>
		keepForm((end) => {
			rowProblem = end === 'saved' ? '' : end === 'offline' ? 'No connection. Nothing changed, so try again.' : 'That did not work. This is how it stands now.';
			if (end === 'saved') done?.();
			else if (end === 'refused') void invalidateAll();
		});
	const arrow = 'M4 9h10M10 5l4 4-4 4';
</script>

{#if outs.length}
	<ul class="card outs" aria-label="Where it goes" tabindex="-1" bind:this={list}>
		{#each outs as o (o.platform)}
			<li>
				<span class="mark"><PlatformIcon platform={o.platform} size={20} named /></span>
				<div class="body" role={o.status === 'sending' ? 'status' : undefined}>
					<p class="name">{TARGET_NAME[o.platform]}{#if handleOf(o)}{" "}<span class="who">{handleOf(o)}</span>{/if}</p>
					<p class="meta" class:bad={o.status === 'failed' || o.status === 'unsure'}>{line(o)}</p>
					{#if o.song}<p class="meta">With {o.song.title}{o.song.artist && ` by ${o.song.artist}`}</p>{/if}
					{#if o.detail}<p class="meta">{o.detail}{o.status === 'unsure' ? ' Pokedex looks at your profile before it sends anything more.' : ''}</p>{/if}
					{#if o.status === 'sending'}
						<div class="track" aria-hidden="true"><span></span></div>
						<p class="meta">You can close the app.</p>
					{:else if o.status === 'scheduled'}
						<div class="ends">
							<button class="text-btn" type="button" onclick={() => start(o.platform)}>Change<span class="visually-hidden"> {TARGET_NAME[o.platform]}</span></button>
							<form method="POST" action="?/unschedule" use:enhance={answer(() => only === o.platform && (open = false))}><input type="hidden" name="platform" value={o.platform} /><button class="text-btn">Take it off<span class="visually-hidden"> {TARGET_NAME[o.platform]}</span></button></form>
						</div>
					{:else if o.status === 'reminded'}
						<div class="ready">
							{#if o.platform === 'youtube'}<button class="pill secondary" type="button" onclick={async () => (await copy(-1, piece.title)) && (copied = 'title')}>{copied === 'title' ? 'Copied' : 'Copy title'}</button>{/if}
							{#if o.text}<button class="pill secondary" type="button" onclick={async () => (await copy(-1, o.text!)) && (copied = o.platform)}>{copied === o.platform ? 'Copied' : 'Copy text'}</button>{/if}
							{#if o.media.length}<button class="pill secondary" type="button" onclick={() => (phone ? send(o) : save(...o.media))}>{phone ? 'Share' : 'Save'} {files(o.media)}</button>{/if}
							<a class="pill secondary" href={STUDIO[o.platform]} target="_blank" rel="noreferrer">Open {TARGET_NAME[o.platform]}</a>
						</div>
						{#if phone && o.media.length}<p class="meta">Share copies the text too. In the list, pick {TARGET_NAME[o.platform]}{o.media.some(isVideo) ? ', or Edits to cut it first' : ''}. If it is not there, save {o.media.length > 1 ? 'them' : 'it'} to Photos and start from there.</p>{/if}
						<div class="ends">
							<form method="POST" action="?/posted" onsubmit={() => (fresh = !piece.posted_day)} use:enhance={answer(() => fresh && onposted())}><input type="hidden" name="platform" value={o.platform} /><button class="pill">I posted it</button></form>
							<form method="POST" action="?/unschedule" use:enhance={answer()}><input type="hidden" name="platform" value={o.platform} /><button class="text-btn">Skip it</button></form>
						</div>
					{:else if o.status === 'sent' && o.url}
						<a class="text-btn see" href={o.url} target="_blank" rel="noreferrer">See it on {TARGET_NAME[o.platform]}</a>
					{:else if (o.status === 'failed' || o.status === 'unsure') && only !== o.platform}
						<div class="ends"><button class="pill" type="button" onclick={() => start(o.platform)}>{goingOf(o.platform) ? 'Finish posting' : 'Try again'}</button>
							<form method="POST" action="?/posted" onsubmit={() => (fresh = !piece.posted_day)} use:enhance={answer(() => fresh && onposted())}><input type="hidden" name="platform" value={o.platform} /><button class="text-btn">It is out<span class="visually-hidden"> on {TARGET_NAME[o.platform]}</span></button></form>
							{#if !goingOf(o.platform)}<form method="POST" action="?/unschedule" use:enhance={answer()}><input type="hidden" name="platform" value={o.platform} /><button class="text-btn">Skip it<span class="visually-hidden"> on {TARGET_NAME[o.platform]}</span></button></form>{/if}
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
	{#if rowProblem}<p class="error" role="alert">{rowProblem}</p>{/if}
{/if}

{#if unconnected}<p class="small muted connect"><a href="/settings/accounts">Connect {TARGET_NAME[unconnected]}</a> to post this from here.</p>{/if}

{#if open}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<form
		class="card out"
		method="POST"
		action="?/publish"
		tabindex="-1"
		aria-labelledby="publish-title"
		bind:this={card}
		onkeydown={(e) => {
			// Enter in a field or on a slider would post at once.
			if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
		}}
		use:enhance={({ formData }) => {
			formData.set(
				'order',
				JSON.stringify({
					at: when === 'time' ? { day, time } : null,
					to: orders.map(({ platform, account, plan, hand }) => ({ platform, hand, account: account?.id ?? '', shown: JSON.stringify(plan?.parts), ...(texts[platform] === undefined ? {} : { text: texts[platform] }), ...(plan?.parts[0]?.song && { song: plan.parts[0].song }) }))
				})
			);
			busy = true;
			problem = '';
			return async ({ result, update }) => {
				busy = false;
				if (result.type === 'success') {
					open = false;
					only = null;
					await update({ reset: false });
					await tick();
					list?.focus();
					return;
				}
				// It may have changed under you, so show what is there now.
				if (result.type === 'failure') await invalidateAll();
				problem = result.type === 'failure' ? String(result.data?.message) : 'No connection. Look at the post again before you retry.';
			};
		}}
	>
		<p class="guide-title" id="publish-title">{only ? `${goingOf(only) ? 'Finish it on' : 'Post it on'} ${TARGET_NAME[only]}` : 'Where and when'}</p>
		{#if !only && free.length > 1}
			<fieldset>
				<legend>Platforms</legend>
				{#each free as t (t)}
					<label class="chipbox"><input type="checkbox" checked={picks.includes(t)} onchange={() => toggle(t)} /><span><PlatformIcon platform={t} named />{TARGET_NAME[t]}</span></label>
				{/each}
			</fieldset>
		{/if}

		{#each orders as { platform, plan, hand, stop: wrong, left } (platform)}
			<section class="one" aria-label={TARGET_NAME[platform]}>
				{#if orders.length > 1 || (!only && free.length === 1)}<p class="which"><PlatformIcon {platform} named />{TARGET_NAME[platform]}</p>{/if}
				{#if platform === 'instagram' && !goingOf(platform)}
					<fieldset>
						<legend>Who posts it</legend>
						<label class="chipbox"><input type="radio" name="who" checked={!mine} onchange={() => (mine = false)} /><span>{plan && takesSong(plan) ? 'Pokedex' : 'Pokedex, no music'}</span></label>
						<label class="chipbox"><input type="radio" name="who" checked={mine} onchange={() => (mine = true)} /><span>{plan && takesSong(plan) ? 'You, in Instagram' : 'You, with music'}</span></label>
					</fieldset>
					<p class="meta">{mine ? `When it is time, share the ${plan && takesSong(plan) ? 'video from here to Instagram or Edits' : 'pictures from here to Instagram'}, with the text copied. Add the music and finish it there.` : plan && takesSong(plan) ? 'You can add a song below. To cut the video or start the song at another part, post it yourself.' : 'Instagram lets other apps add music to Reels only. To pick a song for pictures, choose You, with music.'}</p>
				{/if}
				{#if !hand && !goingOf(platform)}
					{#if accountsOf(platform).length > 1}
						<fieldset>
							<legend>Account</legend>
							{#each accountsOf(platform) as account (account.id)}
								<label class="chipbox"><input type="radio" name="account-{platform}" value={account.id} checked={accountOf(platform)?.id === account.id} onchange={() => (chosen[platform] = account.id)} /><span>{account.handle}</span></label>
							{/each}
						</fieldset>
					{:else}<p class="meta">As {accountOf(platform)?.handle}</p>{/if}
					{#if accountOf(platform)?.problem}<p class="meta bad">{accountOf(platform)?.problem}. <a href="/settings/accounts">Open Accounts</a></p>{/if}
				{/if}
				{#if plan}
					{#if plan.parts.length > 1 || goingOf(platform)}
						<p class="meta">{goingOf(platform)?.out ? 'The rest: ' : ''}{left.length > 1 ? `${left.length} posts, one under the other` : 'one post'}{files(left.flatMap((p) => p.media)) && `, with ${files(left.flatMap((p) => p.media))}`}.</p>
					{:else}
						<label class="words" for="text-{platform}"><span>{platform === 'x' ? 'Text' : platform === 'youtube' ? 'Description' : 'Caption'}</span>{#if platform === 'x' && !accountOf('x')?.longPosts}<span class="n" class:bad={xLength(plan.parts[0].text) > X_LIMIT}>{xLength(plan.parts[0].text)} / {X_LIMIT}</span>{/if}</label>
						<textarea class="field" id="text-{platform}" rows="4" maxlength="25000" value={plan.parts[0].text} oninput={(event) => (texts[platform] = event.currentTarget.value)}></textarea>
						<p class="meta">{plan.parts[0].media.length ? `With ${files(plan.parts[0].media)}.` : 'Text only.'}{plan.note ? ` ${plan.note}` : ''}</p>
						{#if !hand && takesSong(plan) && accountOf(platform)}<SongPicker account={accountOf(platform)!.id} video={plan.parts[0].media[0]} bind:song />{/if}
					{/if}
				{/if}
				{#if wrong}<p class="error">{wrong}</p>{/if}
			</section>
		{/each}

		{#if !(only && goingOf(only))}
			<fieldset>
				<legend>When</legend>
				<label class="chipbox"><input type="radio" name="when" value="now" bind:group={when} /><span>Now</span></label>
				<label class="chipbox"><input type="radio" name="when" value="time" bind:group={when} /><span>Pick a time</span></label>
			</fieldset>
			{#if when === 'time'}
				<div class="clock">
					<label>Day<input class="field" type="date" min={now.slice(0, 10)} bind:value={day} /></label>
					<label>Time in Brasília<input class="field" type="time" bind:value={time} /></label>
				</div>
			{/if}
		{/if}

		{#if orders.length && summary}<p class="meta sum">{summary}</p>{/if}
		{#if stop || problem}<p class="error" role="alert">{problem || stop}</p>{/if}
		<div class="ends">
			<button class="pill" disabled={busy || !orders.length || Boolean(stop) || orders.some((o) => o.stop)}>{busy ? 'One moment' : when === 'time' ? 'Schedule it' : auto.length ? 'Post it now' : 'Get it ready'}</button>
			<button class="text-btn" type="button" onclick={close}>Not yet</button>
		</div>
	</form>
{:else if free.length}
	<div class="go">
		{#if outs.length || piece.posted_day}
			<button class="pill secondary" type="button" bind:this={opener} onclick={() => start(null)}>Post it on {free.length === 1 ? TARGET_NAME[free[0]] : 'another platform'} too</button>
		{:else}
			<button class="pill-btn" type="button" bind:this={opener} onclick={() => start(null)}>
				<span>Post or schedule</span>
				<span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d={arrow} stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</button>
		{/if}
	</div>
{/if}

<style>
	.out, .outs { margin-top: 24px; }
	.out, .outs { outline: none; }
	.go { display: flex; justify-content: center; margin-top: 24px; }
	.connect { margin-top: 24px; text-align: center; }
	.connect a { color: var(--ink); }
	.outs { list-style: none; padding-block: 4px; }
	.outs li { display: flex; gap: 12px; padding: 16px 0; }
	.outs li + li { border-top: 1px solid var(--line); }
	.mark { flex: none; display: grid; place-items: center; width: 24px; height: 24px; }
	.body { flex: 1; min-width: 0; }
	.name { font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
	.who { display: inline-block; font-weight: 400; color: var(--muted); }
	.body .meta { margin-top: 4px; font-variant-numeric: tabular-nums; }
	.bad { color: var(--danger); }
	.see { display: inline-flex; align-items: center; }
	.ready { display: flex; flex-wrap: wrap; gap: 12px 8px; margin-top: 12px; }
	fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; border: 0; }
	legend { margin-bottom: 8px; padding: 0; font-size: 13px; font-weight: 600; }
	.chipbox { position: relative; cursor: pointer; touch-action: manipulation; }
	.chipbox input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	.chipbox span { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; font-weight: 500; -webkit-user-select: none; user-select: none; }
	.chipbox:active span { background: var(--fill); }
	.chipbox input:checked + span { background: var(--ink); border-color: var(--ink); color: var(--bg); }
	.chipbox input:focus-visible + span { outline: 3px solid var(--accent); outline-offset: 3px; }
	.one { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
	.which { display: flex; align-items: center; gap: 8px; font-weight: 600; }
	.words { display: flex; justify-content: space-between; margin: 16px 0 8px; font-size: 13px; font-weight: 600; }
	.n { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
	.n.bad { color: var(--danger); }
	textarea { min-height: 112px; max-height: 320px; line-height: 1.5; field-sizing: content; }
	.one > .meta { margin-top: 8px; }
	.clock { display: grid; grid-template-columns: repeat(auto-fit, minmax(136px, 1fr)); gap: 12px; margin-top: 16px; }
	.clock label { display: grid; gap: 8px; min-width: 0; font-size: 13px; font-weight: 600; }
	.clock .field { min-width: 0; width: 100%; min-height: 48px; font-size: 16px; font-weight: 400; font-variant-numeric: tabular-nums; }
	.sum { margin-top: 24px; }
	.ends { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 16px; }
	.body .ends:has(> .text-btn) { margin: 0 0 -12px -4px; }
	.track { height: 4px; margin-top: 12px; border-radius: 4px; overflow: hidden; background: var(--fill); }
	.track span { display: block; width: 30%; height: 100%; border-radius: inherit; background: var(--accent); animation: slide 1.4s ease-in-out infinite alternate; }
	@keyframes slide { to { transform: translateX(233%); } }
</style>
