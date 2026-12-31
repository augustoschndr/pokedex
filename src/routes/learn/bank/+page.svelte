<script lang="ts">
	import { onMount } from 'svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { enhance } from '$app/forms';
	import { beforeNavigate, goto } from '$app/navigation';
	import { formatShort } from '$lib/calendar';
	import NextUp from '$lib/components/NextUp.svelte';
	import PageHead from '$lib/components/PageHead.svelte';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import PostThumb from '$lib/components/PostThumb.svelte';
	import Segments from '$lib/components/Segments.svelte';
	import VoiceNote from '$lib/components/VoiceNote.svelte';
	import { UploadProblem, uploadFile } from '$lib/upload';
	import Won from '$lib/components/Won.svelte';
	import { NEXT_STEPS, POST_XP, SPOKEN } from '$lib/learn/course';
	import { keepForm } from '$lib/keep-form';
	import { scriptReader } from '$lib/script-reader';
	import { TARGET_NAME, TARGETS } from '$lib/social';

	let { data } = $props();
	let copied = $state<string | null>(null);
	let text = $state('');
	let busy = $state(false);
	let voice = $state<File[]>([]);
	let recording = $state(false);
	let sending = $state<number | null>(null);
	const STAGE = { idea: 'Claude writes it next', film: 'ready to film', edit: 'Claude edits it next', ready: 'ready' };
	let problem = $state('');
	const waiting = $derived(data.dishes.length + data.pieces.length);
	const done = (end: string) => {
		busy = false;
		sending = null;
		problem = end === 'offline' ? 'No connection. Your words are still here, so try again.' : end === 'refused' ? 'That did not work. Try once more.' : '';
		if (end === 'moved') {
			text = '';
			voice = [];
		}
	};

	// What you said or wrote is only here until it is sent.
	beforeNavigate((to) => {
		if (!recording && !voice.length && !text.trim()) return;
		if (to.willUnload ? true : !busy && !confirm('This idea is not sent yet. Leave and lose it?')) to.cancel();
	});

	/** The recordings go first, in pieces, then the form that names them. */
	const start: SubmitFunction = async (input) => {
		busy = true;
		problem = '';
		try {
			const sent = [];
			for (const file of voice) {
				sending = 0;
				sent.push(await uploadFile(file, (percent) => (sending = percent)));
			}
			input.formData.set('voice', JSON.stringify(sent));
		} catch (cause) {
			input.cancel();
			done('offline');
			if (cause instanceof UploadProblem) problem = cause.message;
			return;
		}
		return keepForm(done)(input);
	};

	let won = $state<string | null>(null);
	let sent = $state(false);

	// The log moved to Posted; an old link to it still arrives here.
	onMount(() => {
		if (location.hash === '#posted') void goto('/published', { replaceState: true });
	});

	async function copy(id: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = id;
		} catch {
			copied = null;
		}
	}
</script>

<svelte:head><title>Content bank · Pokedex</title></svelte:head>

<main>
	<PageHead n="04" text="{waiting} waiting" />
	<Segments tab="/roadmap" at="/learn/bank" />
	<h1>Bank <span class="soft">what you make right now</span></h1>
	{#if sent}<NextUp />{/if}
	<div class="dash">
	<div>
	<form class="card start" method="POST" action="?/start" use:enhance={start}>
		<label for="dish">What did you just learn, or think?</label>
		<textarea id="dish" class="field" name="text" rows="3" maxlength="4000" required={!voice.length} placeholder="As raw as it comes. Claude makes it a post." bind:value={text}></textarea>
		<VoiceNote bind:files={voice} bind:recording disabled={busy} />
		<fieldset>
			<legend class="visually-hidden">Where it goes</legend>
			{#each TARGETS as target (target)}
				<label class="pick"><input type="radio" name="target" value={target} checked={target === 'instagram'} /><span><PlatformIcon platform={target} named />{TARGET_NAME[target]}</span></label>
			{/each}
		</fieldset>
		<button class="pill-btn" disabled={busy || recording}><span>{sending !== null ? `Sending ${sending}%` : 'Send it to Claude'}</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
	</form>
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
	</div>
	{#if data.dishes.length}
		<section class="section">
			<h2>Yours<span class="count">{data.dishes.length}</span></h2>
			<ul class="rows">
				{#each data.dishes as dish (dish.id)}
					<li class="dish">
						<a class="row" href="/roadmap/{dish.id}">
							<PostThumb thumb={dish.thumb} channel={dish.channel} size={60} />
							<div class="row-main"><p class="row-title">{dish.title}</p><p class="row-sub">{dish.channel} · {STAGE[dish.stage]}</p></div>
							{#if dish.stage === 'film'}<span class="row-end is-hot">Film it</span>{/if}
						</a>
						{#if dish.ready}
							<form method="POST" action="?/serve" use:enhance={keepForm(done)}>
								<input type="hidden" name="id" value={dish.id} /><input type="hidden" name="day" value={data.free} />
								<button class="pill secondary" aria-label="Plan for {formatShort(data.free)}: {dish.title}">Plan for {formatShort(data.free)}</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	</div>
	{#if data.due}
		<a class="row due" href="/roadmap/{data.due.id}"><div class="row-main"><p class="row-title">{data.due.title}</p><p class="row-sub">From the Roadmap, ready to post today</p></div><span class="row-end is-hot">Open</span></a>
	{/if}
	{#if data.pieces.length}
		<section class="section">
		<h2>From Learn<span class="count">{data.pieces.length}</span></h2>
		<div class="stack card-grid">
			{#each data.pieces as piece (piece.id)}
				<article class="card">
					<p class="guide-title">{piece.title}</p>
					<p class="small muted" style="margin-top: 2px">{piece.format} · modeled on {piece.model}</p>
					<p class="small" style="margin-top: 4px">{piece.where}</p>
					<pre class="bank-text">{piece.text}</pre>
					<div class="bank-actions">
						{#if SPOKEN.includes(piece.kind)}<button class="chip" onclick={() => scriptReader.set({ title: piece.title, text: piece.text })}>Teleprompter</button>{/if}
						<button class="chip" onclick={() => copy(piece.id, piece.text)}>{copied === piece.id ? 'Copied' : 'Copy'}</button>
						<a class="chip" href="/learn/{piece.id}">Edit</a>
						{#if piece.kind === 'reel' || piece.kind === 'film'}
							<form method="POST" action="?/move" use:enhance={keepForm(done)}><input type="hidden" name="id" value={piece.id} /><button class="chip">Add the video</button></form>
						{/if}
					</div>
					<p class="tag next-tag">From draft to posted</p>
					<ol class="next">
						{#each NEXT_STEPS[piece.kind] as line}<li>{line}</li>{/each}
					</ol>
						<form
							method="POST"
							action="?/posted"
							use:enhance={() => async ({ update, result }) => {
								await update();
								if (result.type === 'success') {
									won = piece.title;
									sent = true;
								}
							}}
						>
							<input type="hidden" name="id" value={piece.id} />
							<button class="pill-btn posted-btn"><span>I posted it · +{POST_XP} XP</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
						</form>
				</article>
			{/each}
		</div>
		</section>
	{/if}

</main>

{#if won}<Won tag="+{POST_XP} XP" sub={won} onclose={() => (won = null)}>Posted for <em class="serif">real</em></Won>{/if}

<style>
	.count { margin-left: 8px; }
	@media (max-width: 819px) { .dash { margin-top: 24px; } }
	.start > label { display: block; font-weight: 600; }
	.start textarea { margin-top: 12px; min-height: 96px; resize: none; line-height: 1.45; field-sizing: content; }
	fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 0; padding: 0; border: 0; min-width: 0; }
	.pick { position: relative; cursor: pointer; touch-action: manipulation; }
	.pick input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	.pick span { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; font-weight: 500; -webkit-user-select: none; user-select: none; }
	.pick input:checked + span { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
	.pick input:focus-visible + span { outline: 2px solid var(--ink); outline-offset: 2px; }
	.start .pill-btn { margin-top: 20px; }
	/* Beside a short column the button goes under the title. */
	.dish { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; border-bottom: 1px solid var(--line); }
	.dish form { margin-left: auto; padding: 4px 0 12px; }
	.dish .row { flex: 1 1 260px; min-width: 0; border-bottom: 0; }
	.dish .pill { min-height: 44px; padding: 0 16px; font-size: 14px; white-space: nowrap; }
	.section > h2 { margin-bottom: 12px; }
	.bank-text {
		margin: 12px 0 0;
		font-family: var(--font);
		font-size: 14px;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		max-height: 220px;
		overflow-y: auto;
	}
	.due { margin-top: 16px; border-top: 1px solid var(--line); }
	.bank-actions { display: flex; gap: 8px; margin-top: 16px; flex-wrap: wrap; }
	.next-tag { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
	.next { margin-top: 8px; padding-left: 20px; font-size: 14px; line-height: 1.5; color: var(--ink-soft); }
	.posted-btn { margin-top: 16px; }
	.bank-actions .chip { text-decoration: none; border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; }
</style>
