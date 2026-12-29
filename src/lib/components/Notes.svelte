<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import type { NoteAbout, NoteView } from '$lib/server/notes';

	let { notes, about = null, placeholder }: { notes: NoteView[]; about?: NoteAbout | null; placeholder: string } = $props();

	// What the page loaded, until a newer answer arrives.
	let shown = $derived(notes);

	let text = $state('');
	let busy = $state(false);
	let error = $state('');
	let gone = false;

	const send = (method: string, body: object) =>
		fetch('/api/v1/notes', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.ok, () => false);
	const when = (iso: string) => new Date(iso).toLocaleString('en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
	const hrefOf = (a: NoteAbout) => `/${{ todo: 'you', week: 'week', piece: 'roadmap' }[a.kind]}/${encodeURIComponent(a.id)}`;

	async function add() {
		if (busy || !text.trim()) return;
		busy = true;
		error = '';
		if (await send('POST', { text, about })) {
			text = '';
			await invalidateAll();
		} else error = 'Not sent. Your words are still here, so try again.';
		busy = false;
	}

	async function takeBack(note: NoteView) {
		busy = true;
		error = (await send('DELETE', { id: note.id })) ? '' : 'Claude has already read that one.';
		await invalidateAll();
		busy = false;
	}

	async function openNew(list: NoteView[]) {
		const last = list.at(-1);
		return !!last && list.some((n) => n.from === 'claude' && !n.read) && send('PATCH', { up_to: last.id, about });
	}

	onMount(async () => {
		if (await openNew(notes)) await invalidateAll();
	});

	// Only the notes are fetched, so the page around them and anything you are typing stays as it is.
	async function look() {
		if (document.hidden || busy) return;
		const before = shown;
		const query = about ? `?${new URLSearchParams(about)}` : '';
		const next = await fetch(`/talk/notes${query}`).then((r) => (r.ok && !r.redirected ? r.json() : null), () => null).catch(() => null);
		// The page changed or closed meanwhile, so this list is about something else or too old.
		if (!next || gone || shown !== before) return;
		shown = next.notes as NoteView[];
		await openNew(shown);
	}

	$effect(() => {
		const every = setInterval(() => void look(), 8_000);
		return () => {
			clearInterval(every);
			gone = true;
		};
	});
</script>

<svelte:document onvisibilitychange={() => void look()} />

{#if shown.length}
	<ul class="notes" aria-live="polite">
		{#each shown as note (note.id)}
			<li class:is-you={note.from === 'you'}>
				{#if !about && note.about}<a class="note-about" href={hrefOf(note.about)}>{note.about.title}</a>{/if}
				<p class="note-text">{note.text}</p>
				<p class="note-meta">
					{note.from === 'you' ? (note.read ? 'Read by Claude' : 'Sent') : 'Claude'} · {when(note.at)}
					{#if note.from === 'you' && !note.read}<button type="button" onclick={() => takeBack(note)}>Take back</button>{/if}
				</p>
			</li>
		{/each}
	</ul>
{/if}
<form class="note-form" onsubmit={(event) => { event.preventDefault(); void add(); }}>
	<textarea class="field" rows="2" maxlength="4000" aria-label="Note to Claude" {placeholder} bind:value={text}></textarea>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button class="pill" disabled={busy || !text.trim()}>{busy ? 'Sending' : 'Send to Claude'}</button>
</form>

<style>
	.notes { list-style: none; display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
	.notes li { align-self: flex-start; max-width: min(88%, 560px); padding: 12px 16px; border: var(--hairline) solid var(--line); border-radius: 18px 18px 18px 6px; background: var(--card); }
	.notes li.is-you { align-self: flex-end; border-radius: 18px 18px 6px 18px; background: var(--fill); }
	.note-about { display: block; margin-bottom: 4px; font-size: 13px; line-height: 1.35; color: var(--accent); text-underline-offset: 3px; }
	.note-text { font-size: 15px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
	.note-meta { margin-top: 4px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.note-meta button { position: relative; margin-left: 8px; padding: 0; border: 0; background: none; color: var(--ink-soft); text-decoration: underline; text-underline-offset: 3px; }
	.note-meta button::after { content: ""; position: absolute; inset: -14px -10px; }
	.note-form { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-top: 16px; }
	.note-form .error { margin: 0; }
	.note-form textarea { resize: none; field-sizing: content; background: var(--card); }
</style>
