<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import type { Song } from '$lib/social';

	type Found = { id: string; title: string; artist: string; seconds: number; preview: string | null };
	let { account, song = $bindable() }: { account: string; song: Song | undefined } = $props();

	let open = $state(false);
	let query = $state('');
	let found = $state<Found[]>([]);
	let busy = $state(false);
	let problem = $state('');
	let playing = $state('');
	let field = $state<HTMLInputElement>();
	let opener = $state<HTMLButtonElement>();
	let player: HTMLAudioElement | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let turn = 0;

	async function look() {
		clearTimeout(timer);
		const mine = ++turn;
		busy = true;
		problem = '';
		const answer = await fetch(`/api/v1/social/instagram/songs?${new URLSearchParams({ account, q: query })}`)
			.then((r) => r.json())
			.catch(() => ({ error: 'No connection. Try again.' }));
		// Only the newest search may fill the list.
		if (mine !== turn) return;
		busy = false;
		found = answer.songs ?? [];
		problem = answer.error ?? '';
	}
	function type() {
		clearTimeout(timer);
		timer = setTimeout(look, 400);
	}
	function hush() {
		player?.pause();
		playing = '';
	}
	function hear(f: Found) {
		if (playing === f.id) return hush();
		player ??= new Audio();
		player.onended = hush;
		player.src = f.preview!;
		playing = f.id;
		player.play().catch((cause) => {
			// Another song was started, or this one was stopped: not a failure.
			if (cause instanceof DOMException && cause.name === 'AbortError') return;
			if (playing === f.id) hush();
			problem = 'That song does not play here. You can still use it.';
		});
	}
	async function start() {
		open = true;
		void look();
		await tick();
		field?.focus();
	}
	async function close() {
		clearTimeout(timer);
		turn++;
		open = false;
		hush();
		await tick();
		opener?.focus();
	}
	function pick(f: Found) {
		// Under a voice until you turn it up.
		song = { id: f.id, title: f.title, artist: f.artist, volume: song?.volume ?? 20, voice: song?.voice ?? 100 };
		void close();
	}
	const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	onDestroy(() => {
		clearTimeout(timer);
		player?.pause();
	});
</script>

<div class="music" role="group" aria-labelledby="music-title">
	<p class="head" id="music-title">Music</p>
	{#if song}
		<p class="now"><b>{song.title}</b>{#if song.artist}<span>{song.artist}</span>{/if}</p>
		<label class="level"><span>Your video</span><output>{song.voice}</output><input type="range" min="1" max="100" bind:value={song.voice} /></label>
		<label class="level"><span>The song</span><output>{song.volume}</output><input type="range" min="1" max="100" bind:value={song.volume} /></label>
		<p class="meta">The song starts at its beginning. Instagram has no setting for apps to pick another part.</p>
	{/if}
	{#if open}
		<input class="field" type="search" placeholder="Song or artist" aria-label="Look for a song" enterkeyhint="search" autocomplete="off" maxlength="100" bind:this={field} bind:value={query} oninput={type} onkeydown={(e) => {
			// Inside the form, Enter would post.
			if (e.key === 'Enter') { e.preventDefault(); void look(); }
		}} />
		<p class="meta" role="status">{busy ? 'Looking…' : problem ? '' : found.length ? (query.trim() ? '' : 'Popular now') : 'No song found. Some songs in the Instagram app are not open to other apps.'}</p>
		{#if problem}<p class="error" role="alert">{problem}</p>{/if}
		<ul class:is-old={busy}>
			{#each found as f (f.id)}
				<li>
					<button class="hear" type="button" disabled={!f.preview} aria-label="{playing === f.id ? 'Stop' : 'Listen to'} {f.title}" onclick={() => hear(f)}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d={playing === f.id ? 'M6 4.5h3v11H6zM11 4.5h3v11h-3z' : 'M7 4.5v11l8.5-5.5z'} fill="currentColor" /></svg></button>
					<button class="use" type="button" onclick={() => pick(f)}><b><span class="visually-hidden">Use </span>{f.title}</b><span>{f.artist}{f.artist && ' · '}{clock(f.seconds)}</span></button>
				</li>
			{/each}
		</ul>
		<button class="text-btn" type="button" onclick={close}>Close the list</button>
	{:else}
		<div class="ends">
			<button class="pill secondary" type="button" bind:this={opener} onclick={start}>{song ? 'Change the song' : 'Add a song'}</button>
			{#if song}<button class="text-btn" type="button" onclick={() => { song = undefined; opener?.focus(); }}>Take it off</button>{/if}
		</div>
	{/if}
</div>

<style>
	.music { margin-top: 16px; }
	.head { margin-bottom: 8px; font-size: 13px; font-weight: 600; }
	.now { overflow-wrap: anywhere; }
	.now span { margin-left: 6px; color: var(--muted); }
	.level { display: grid; grid-template-columns: 1fr auto; align-items: center; margin-top: 12px; font-size: 14px; }
	.level output { color: var(--muted); font-variant-numeric: tabular-nums; }
	.level input { grid-column: 1 / -1; width: 100%; height: 44px; margin: 0; accent-color: var(--ink); touch-action: pan-y; }
	.field { width: 100%; min-height: 48px; margin-top: 12px; font-size: 16px; }
	.meta { margin-top: 8px; }
	ul { max-height: 336px; margin: 8px 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
	ul.is-old { opacity: 0.5; }
	li { display: flex; align-items: center; gap: 8px; }
	li + li { border-top: 1px solid var(--line); }
	.hear, .use { min-height: 56px; border: 0; background: none; color: var(--ink); font: inherit; cursor: pointer; touch-action: manipulation; }
	.hear { flex: none; display: grid; place-items: center; width: 44px; padding: 0; }
	.hear:disabled { opacity: 0.3; cursor: default; }
	.use { flex: 1; min-width: 0; padding: 8px 0; text-align: left; }
	.use b, .use > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.use b { font-weight: 500; }
	.use > span { color: var(--muted); font-size: 13px; }
	.hear:active, .use:active { opacity: 0.6; }
	.hear:focus-visible, .use:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; border-radius: 8px; }
	.ends { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 12px; }
</style>
