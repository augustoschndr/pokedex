<script lang="ts">
	import { onDestroy } from 'svelte';

	/** Spoken ideas, recorded here or picked as files. They are sent with the form. */
	let { files = $bindable(), recording = $bindable(false), disabled = false }: { files: File[]; recording?: boolean; disabled?: boolean } = $props();

	const MOST = 5;
	let problem = $state('');
	let seconds = $state(0);
	let recorder: MediaRecorder | undefined;
	let timer: ReturnType<typeof setInterval> | undefined;
	let gone = false;
	let starting = false;
	const clock = $derived(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
	const urls = new Map<File, string>();
	const urlOf = (file: File) => urls.get(file) ?? (urls.set(file, URL.createObjectURL(file)), urls.get(file)!);

	async function record() {
		if (recording) return recorder?.stop();
		// A second tap while the browser asks would open the microphone twice.
		if (starting) return;
		starting = true;
		problem = '';
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			problem = 'The microphone is off for Pokedex. Allow it in the browser settings, or add an audio file.';
			return;
		} finally {
			starting = false;
		}
		const stop = () => stream.getTracks().forEach((track) => track.stop());
		if (gone) return stop();
		try {
			// iPhones record MP4, other browsers WebM.
			const type = MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : 'audio/webm';
			const parts: Blob[] = [];
			const mine = new MediaRecorder(stream, { mimeType: type });
			mine.ondataavailable = (event) => event.data.size && parts.push(event.data);
			mine.onstop = () => {
				stop();
				clearInterval(timer);
				recording = false;
				if (parts.length && !gone) files = [...files, new File(parts, `Voice note ${files.length + 1}.${type === 'audio/mp4' ? 'm4a' : 'webm'}`, { type })];
			};
			mine.start(1000);
			recorder = mine;
			seconds = 0;
			const from = Date.now();
			timer = setInterval(() => (seconds = Math.floor((Date.now() - from) / 1000)), 250);
			recording = true;
		} catch {
			stop();
			problem = 'This browser can not record. Add an audio file instead.';
		}
	}

	function add(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const picked = [...(input.files ?? [])];
		input.value = '';
		const ok = picked.filter((file) => /\.(m4a|mp3|wav|aac|ogg|opus|webm)$/i.test(file.name) && file.size <= 300 * 1024 * 1024);
		problem = ok.length < picked.length ? 'Pick M4A, MP3, WAV, AAC or OGG files, up to 300 MB each.' : files.length + ok.length > MOST ? `${MOST} recordings at most.` : '';
		files = [...files, ...ok].slice(0, MOST);
	}

	onDestroy(() => {
		gone = true;
		clearInterval(timer);
		if (recorder?.state === 'recording') recorder.stop();
		for (const url of urls.values()) URL.revokeObjectURL(url);
	});
</script>

<div class="voice">
	{#if recording || files.length < MOST}
		<!-- One button for both, so the focus stays on it. -->
		<button class="tool" class:is-on={recording} type="button" {disabled} onclick={record}>{#if recording}<span class="live" aria-hidden="true"></span>Stop <span class="clock">{clock}</span>{:else}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><rect x="5.75" y="1.5" width="4.5" height="8" rx="2.25" /><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2" /></svg>Record it{/if}</button>
	{/if}
	{#if !recording && files.length < MOST}
		<label class="tool">Add audio<input class="visually-hidden" type="file" multiple accept="audio/*,.m4a,.mp3,.wav,.aac,.ogg,.opus" {disabled} onchange={add} /></label>
	{/if}
</div>
<p class="visually-hidden" role="status">{recording ? 'Recording' : ''}</p>
{#each files as file (file)}
	<div class="take">
		<audio src={urlOf(file)} controls preload="metadata" aria-label={file.name}></audio>
		<button class="text-btn" type="button" {disabled} aria-label="Remove {file.name}" onclick={() => (files = files.filter((other) => other !== file))}>Remove</button>
	</div>
{/each}
{#if problem}<p class="error" role="alert">{problem}</p>{/if}

<style>
	.voice { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
	.tool { position: relative; display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--fill); color: var(--ink); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; touch-action: manipulation; }
	.tool:disabled { opacity: 0.5; }
	.tool:focus-within { outline: 2px solid var(--ink); outline-offset: 2px; }
	.tool.is-on { background: var(--ink); color: var(--bg); }
	.clock { font-variant-numeric: tabular-nums; }
	.live { width: 10px; height: 10px; border-radius: 50%; background: #e5484d; animation: live 1.2s ease-in-out infinite alternate; }
	@keyframes live { to { opacity: 0.35; } }
	@media (prefers-reduced-motion: reduce) { .live { animation: none; } }
	.take { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
	audio { flex: 1; min-width: 0; height: 44px; }
	.take .text-btn { flex: none; min-height: 44px; }
</style>
