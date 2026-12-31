<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import type { Song } from '$lib/social';

	type Found = { id: string; title: string; artist: string; seconds: number; preview: string | null };
	/** `video`: the file it plays under. */
	let { account, video, song = $bindable() }: { account: string; video: string; song: Song | undefined } = $props();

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

	// Both together. Through Web Audio, because an iPhone ignores the volume of a plain player.
	let preview = $state<string | null>(null);
	let film = $state<HTMLVideoElement>();
	let mixing = $state<'' | 'loading' | 'on'>('');
	let mixProblem = $state('');
	let sound: AudioContext | undefined;
	let wired: HTMLVideoElement | undefined;
	let voiceGain: GainNode | undefined;
	let songGain: GainNode | undefined;
	let part: AudioBufferSourceNode | undefined;
	let loaded: { from: string; bytes: Promise<ArrayBuffer>; ready?: AudioBuffer } | undefined;

	$effect(() => {
		if (voiceGain && song) voiceGain.gain.value = song.voice / 100;
		if (songGain && song) songGain.gain.value = song.volume / 100;
	});
	function fetchSong(from: string) {
		const bytes = fetch(`/api/v1/social/instagram/songs?${new URLSearchParams({ file: from })}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('missing'))));
		bytes.catch(() => undefined);
		loaded = { from, bytes };
	}
	function stopMix() {
		film?.pause();
		part?.stop();
		part = undefined;
		mixing = '';
	}
	async function mix() {
		if (mixing) return stopMix();
		if (!film || !preview || !song) return;
		mixProblem = '';
		mixing = 'loading';
		const from = preview;
		try {
			// Else the switch on the side of an iPhone mutes it.
			const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
			if (session) session.type = 'playback';
			if (!sound) {
				sound = new AudioContext();
				voiceGain = new GainNode(sound, { gain: song.voice / 100 });
				songGain = new GainNode(sound, { gain: song.volume / 100 });
				voiceGain.connect(sound.destination);
				songGain.connect(sound.destination);
			}
			if (wired !== film) sound.createMediaElementSource((wired = film)).connect(voiceGain!);
			void sound.resume();
			if (loaded?.from !== from) fetchSong(from);
			const mine = loaded!;
			mine.ready ??= await sound.decodeAudioData(await mine.bytes);
			// Stopped, or another song, while it loaded.
			if (mixing !== 'loading' || preview !== from) return;
			film.currentTime = 0;
			await film.play();
			if (mixing !== 'loading') return film.pause();
			part = new AudioBufferSourceNode(sound, { buffer: mine.ready });
			part.connect(songGain!);
			part.start(0, film.currentTime);
			mixing = 'on';
		} catch (cause) {
			if (!mixing) return;
			stopMix();
			if (cause instanceof DOMException && cause.name === 'NotAllowedError') return void (mixProblem = 'It is ready now. Tap once more.');
			loaded = undefined;
			mixProblem = 'They do not play together here. You can still use the song.';
		}
	}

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
		stopMix();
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
		stopMix();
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
		preview = f.preview;
		mixProblem = '';
		if (preview) fetchSong(preview);
		void close();
	}
	const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	onDestroy(() => {
		clearTimeout(timer);
		player?.pause();
		stopMix();
		void sound?.close();
	});
</script>

<div class="music" role="group" aria-labelledby="music-title">
	<p class="head" id="music-title">Music</p>
	{#if song}
		<p class="now"><b>{song.title}</b>{#if song.artist}<span>{song.artist}</span>{/if}</p>
		<label class="level"><span>Your video</span><output>{song.voice}</output><input type="range" min="1" max="100" bind:value={song.voice} /></label>
		<label class="level"><span>The song</span><output>{song.volume}</output><input type="range" min="1" max="100" bind:value={song.volume} /></label>
		{#if preview}
			<div class="mix">
				<!-- svelte-ignore a11y_media_has_caption -->
				<video bind:this={film} src="/api/v1/media/{video}#t=0.001" playsinline preload="metadata" aria-label="Your video" onended={stopMix}></video>
				<div>
					<button class="pill secondary" type="button" onclick={mix}>{mixing === 'on' ? 'Stop' : mixing ? 'Loading the song…' : 'Play them together'}</button>
					<p class="meta">Move the sliders while it plays.</p>
				</div>
			</div>
			{#if mixProblem}<p class="error" role="alert">{mixProblem}</p>{/if}
		{:else}<p class="meta">To hear it with your video, pick the song again.</p>{/if}
		<p class="meta">You choose the song and how loud it is. Instagram does not let other apps choose which part plays.</p>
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
			{#if song}<button class="text-btn" type="button" onclick={() => { stopMix(); song = undefined; preview = null; opener?.focus(); }}>Take it off</button>{/if}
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
	.mix { display: flex; align-items: center; gap: 16px; margin-top: 12px; }
	.mix video { flex: none; width: 96px; max-height: 172px; border-radius: 8px; background: var(--fill); }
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
