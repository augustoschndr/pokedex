<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { tick } from 'svelte';
	import { CRUMB_XP, JOURNAL_MAX, JOURNAL_XP } from '$lib/learn/course';
	import { keepForm } from '$lib/keep-form';

	let { data } = $props();
	type Entry = (typeof data.entries)[number];

	// A page is a day, oldest first, like in a real notebook. Today always has one.
	const days = $derived([...new Set([...data.entries.map((e) => e.day), data.today])].sort());
	let picked = $state<string | null>(null);
	const day = $derived(picked && days.includes(picked) ? picked : data.today);
	const at = $derived(days.indexOf(day));
	const onPage = (d: string) => data.entries.filter((e) => e.day === d).reverse();

	// svelte-ignore state_referenced_locally
	let text = $state(data.start);
	let busy = $state(false);
	let problem = $state('');
	let shots = $state<{ blob: Blob; url: string }[]>([]);
	let ask = $state(true);
	/** Pages being edited, by entry. They stay when you turn the page. */
	let drafts = $state<Record<number, { text: string; was: string }>>({});
	let sent = '';
	let width = $state(0);
	let leaf: HTMLElement;
	let zoom: HTMLDialogElement;
	let big = $state('');
	let tearing = $state<number | null>(null);
	let copied = $state<number | null>(null);
	/** On a phone the contents take the page's place. */
	let listing = $state(false);
	let back = false;

	const bonus = $derived(onPage(data.today).length ? '' : ` · +${JOURNAL_XP} XP`);
	const date = (d: string, how: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en', { ...how, timeZone: 'UTC' });
	const firstWords = (d: string) => onPage(d).find((e) => e.text)?.text.split('\n')[0] || (onPage(d).length ? 'A page by hand' : 'Nothing yet');

	function open(d: string, fromList = false) {
		back = d < day;
		tearing = null;
		problem = '';
		picked = d;
		listing = false;
		// The button just used is gone or off now, so the page takes the focus.
		if (fromList || d === days[0] || d === days.at(-1)) void tick().then(() => leaf.querySelector<HTMLElement>('.page:not([inert])')?.focus({ preventScroll: true }));
	}

	/** Claude's words show up on their own. What you are typing stays. */
	const waiting = $derived(data.entries.some((e) => e.waiting));
	const look = () => void (waiting && !document.hidden && !busy && invalidateAll());
	$effect(() => {
		if (!waiting) return;
		const every = setInterval(look, 15_000);
		return () => clearInterval(every);
	});

	/** The page turns around the binding. Going back it comes down over this one, going on this one lifts off. It moves with Reduce Motion on too: Baltha asked for that. */
	function turn(_: Element, { enter }: { enter: boolean }) {
		const moves = enter === back;
		return {
			duration: 520,
			easing: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
			css: (t: number) => (moves ? `transform: rotateY(${(t - 1) * 100}deg); z-index: 2;` : 'z-index: 1;')
		};
	}

	/** Made smaller here, so a page goes up fast on a phone line. */
	async function shrink(file: File): Promise<{ blob: Blob; url: string }> {
		const image = await createImageBitmap(file);
		const draw = (max: number) => {
			const k = Math.min(1, max / Math.max(image.width, image.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(image.width * k);
			canvas.height = Math.round(image.height * k);
			canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
			return canvas;
		};
		const url = draw(480).toDataURL('image/jpeg', 0.8);
		const page = draw(2000);
		image.close();
		const blob = await new Promise<Blob | null>((done) => page.toBlob(done, 'image/jpeg', 0.86));
		if (!blob) throw new Error('no picture');
		return { blob, url };
	}

	async function choose(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const files = [...(input.files ?? [])];
		problem = '';
		busy = true;
		const room = 6 - shots.length;
		if (files.length > room) problem = `Six photos fit in one entry, so ${files.length - room} stayed out. Add them after you save this one.`;
		try {
			for (const file of files.slice(0, room)) shots.push(await shrink(file));
		} catch {
			problem = 'That photo could not be opened here. Try a JPEG or PNG.';
		}
		input.value = '';
		busy = false;
	}

	async function send() {
		busy = true;
		problem = '';
		const body = new FormData();
		for (const [i, shot] of shots.entries()) body.append('photo', shot.blob, `page-${i}.jpg`);
		if (ask) body.append('type', '1');
		try {
			const response = await fetch('?/photo', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
			const result = deserialize(await response.text());
			if (result.type === 'success') {
				shots = [];
				await invalidateAll();
			} else problem = (result.type === 'failure' && (result.data?.message as string)) || 'The page was not saved. Try again.';
		} catch {
			problem = 'No connection. Your photo is still here, so try again.';
		}
		busy = false;
	}

	const saved = (then: () => void) => keepForm((end) => {
		busy = false;
		if (end === 'saved') then();
		else problem = end === 'offline' ? 'No connection. Your words are still here, so try again.' : 'That was not saved. Load the page again.';
	});

	/** The page grows with what you write. */
	const grow = (value: string) => (node: HTMLTextAreaElement) => {
		void value;
		void width;
		node.style.height = 'auto';
		node.style.height = `${node.scrollHeight}px`;
	};

	/** What you typed while it was saving stays in the box. */
	const rest = (now: string) => (now.startsWith(sent) ? now.slice(sent.length).trimStart() : now);

	function kept(id: number) {
		if (drafts[id]?.text === sent) delete drafts[id];
		else if (drafts[id]) drafts[id].was = sent;
	}

	async function copy(entry: Entry) {
		try {
			await navigator.clipboard.writeText(entry.text);
			copied = entry.id;
		} catch {
			copied = null;
		}
	}
</script>

<svelte:window bind:innerWidth={width} />
<svelte:document onvisibilitychange={look} />
<svelte:head><title>Journal · Pokedex</title></svelte:head>

{#snippet arrow(next: boolean)}<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d={next ? 'M7 4l5 5-5 5' : 'M11 4L6 9l5 5'} stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>{/snippet}

<main class="step is-wide">
	<a class="back-btn" href="/learn" onclick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>{@render arrow(false)}Back</a>
	<div class="head">
		<h1>Journal</h1>
		<nav aria-label="Pages">
			<button class="step-btn" type="button" disabled={at === 0} aria-label="Page before" onclick={() => open(days[at - 1])}>{@render arrow(false)}</button>
			<button class="where" type="button" aria-expanded={listing} onclick={() => (listing = !listing)}>Page {at + 1} of {days.length}</button>
			<button class="step-btn" type="button" disabled={at === days.length - 1} aria-label="Page after" onclick={() => open(days[at + 1])}>{@render arrow(true)}</button>
		</nav>
	</div>

	<div class="book" class:is-listing={listing}>
		<section class="paper index" aria-label="Contents">
			<h2>Contents</h2>
			<ol>
				{#each days.toReversed() as d (d)}
					<li><button type="button" aria-current={d === day ? 'page' : undefined} onclick={() => open(d, true)}><b>{date(d, { day: 'numeric', month: 'short' })}</b><span>{firstWords(d)}</span></button></li>
				{/each}
			</ol>
		</section>

		<div class="leaf" bind:this={leaf}>
			{#key day}
				{@const shown = day}
				{@const entries = onPage(shown)}
				<section class="paper page" tabindex="-1" aria-label={date(shown, { weekday: 'long', day: 'numeric', month: 'long' })} in:turn={{ enter: true }} out:turn={{ enter: false }}>
					<h2><em>{date(shown, { weekday: 'long' })}</em><span>{date(shown, { day: 'numeric', month: 'long', year: 'numeric' })}</span></h2>
					{#each entries as entry (entry.id)}
						<article>
							{#each entry.photos as photo, i}
								<button class="photo" type="button" aria-label="Look closer" onclick={() => { big = photo; zoom.showModal(); }}><img src="/api/v1/media/{photo}" alt="Handwritten page{entry.photos.length > 1 ? ` ${i + 1}` : ''}" loading="lazy" /></button>
							{/each}
							{#if drafts[entry.id]}
								<form method="POST" action="?/edit" onsubmit={() => { busy = true; sent = drafts[entry.id].text; }} use:enhance={saved(() => kept(entry.id))}>
									<input type="hidden" name="id" value={entry.id} />
									<input type="hidden" name="was" value={drafts[entry.id].was} />
									<textarea class="lines" name="text" maxlength={JOURNAL_MAX} aria-label="Words on this page" bind:value={drafts[entry.id].text} {@attach grow(drafts[entry.id].text)}></textarea>
									<div class="acts"><button class="chip dark" disabled={busy || (!drafts[entry.id].text.trim() && !drafts[entry.id].was)}>Save</button><button class="chip" type="button" onclick={() => delete drafts[entry.id]}>Cancel</button></div>
								</form>
							{:else}
								{#if entry.text}<p class="lines">{entry.text}</p>
								{:else if entry.waiting}<p class="lines waiting" role="status">{data.live ? 'Claude is reading your page. The words appear here.' : 'Claude types this on the next weekday morning update.'}</p>{/if}
								<div class="acts">
									{#if entry.text}
										<button class="chip" type="button" onclick={() => copy(entry)}>{copied === entry.id ? 'Copied' : 'Copy'}</button>
										{#if entry.crumb_day}<span class="done">Posted as a Mindcrumb</span>
										{:else}<form method="POST" action="?/crumb" use:enhance={saved(() => {})}><input type="hidden" name="id" value={entry.id} /><button class="chip">Posted as Mindcrumb · +{CRUMB_XP} XP</button></form>{/if}
									{:else if !entry.waiting}
										<form method="POST" action="?/type" use:enhance={saved(() => {})}><input type="hidden" name="id" value={entry.id} /><button class="chip">Claude, type it out</button></form>
									{/if}
									<button class="chip" type="button" onclick={() => (drafts[entry.id] = { text: entry.text, was: entry.text })}>{entry.text ? 'Edit' : 'Type it myself'}</button>
									{#if tearing === entry.id}
										<form method="POST" action="?/remove" use:enhance={saved(() => (tearing = null))}><input type="hidden" name="id" value={entry.id} /><button class="chip danger">Yes, tear it out</button></form>
										<button class="chip" type="button" onclick={() => (tearing = null)}>Keep it</button>
									{:else}<button class="chip" type="button" onclick={() => (tearing = entry.id)}>Tear out</button>{/if}
								</div>
							{/if}
						</article>
					{/each}

					{#if shown === data.today}
						{#if shots.length}
							<div class="shots">
								{#each shots as shot, i (shot)}<div class="shot"><img src={shot.url} alt="Photo {i + 1}" /><button type="button" aria-label="Remove photo {i + 1}" onclick={() => (shots = shots.filter((s) => s !== shot))}><svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg></button></div>{/each}
							</div>
							<label class="ask"><input type="checkbox" bind:checked={ask} /><span>Claude types it out<small>Claude sees this page only, not the rest of your journal.</small></span></label>
							<button class="pill full" type="button" disabled={busy} onclick={send}>{busy ? 'Saving' : `Put it in the notebook${bonus}`}</button>
						{:else}
							<form method="POST" action="?/add" onsubmit={() => { busy = true; sent = text; }} use:enhance={saved(() => (text = rest(text)))}>
								<label class="visually-hidden" for="entry">Today’s entry</label>
								<textarea id="entry" class="lines write" class:is-more={entries.length > 0} name="text" maxlength={JOURNAL_MAX} bind:value={text} {@attach grow(`${entries.length}${text}`)} placeholder={entries.length ? 'Anything else today?' : 'What happened, and what did it make you think?'}></textarea>
								{#if text.trim() && text.trim() !== data.start.trim()}<button class="pill full" disabled={busy}>{busy ? 'Saving' : `Save${bonus}`}</button>{/if}
							</form>
						{/if}
						{#if !text.trim() || shots.length}
							<label class="pill secondary full camera" class:is-busy={busy}>
								<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 7.2c0-.9.7-1.6 1.6-1.6h1.7l1.1-1.9h5.2l1.1 1.9h1.7c.9 0 1.6.7 1.6 1.6v7.2c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6V7.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /><circle cx="10" cy="10.6" r="2.8" stroke="currentColor" stroke-width="1.4" /></svg>
								{shots.length ? 'Add another page' : 'Photograph your page'}
								<input class="visually-hidden" type="file" accept="image/*" multiple disabled={busy} onchange={choose} />
							</label>
						{/if}
					{/if}
					{#if problem}<p class="error" role="alert">{problem}</p>{/if}
				</section>
			{/key}
		</div>
	</div>
</main>

<dialog class="zoom" bind:this={zoom} aria-label="Handwritten page">
	<button class="pill secondary" type="button" onclick={() => zoom.close()}>Close</button>
	{#if big}<img src="/api/v1/media/{big}" alt="Handwritten page" />{/if}
</dialog>

<style>
	main { --row: 32px; --paper: #fffdf6; --rule: rgba(58, 92, 160, 0.17); --margin: rgba(206, 74, 74, 0.38); --pen: #1d2a4d; --cover: #171513; --edge: rgba(60, 45, 20, 0.16); }
	:global(:root[data-theme='dark']) main { --paper: #2a2621; --rule: rgba(190, 205, 240, 0.13); --margin: rgba(236, 130, 120, 0.34); --pen: #ece6da; --cover: #0d0b0a; --edge: rgba(0, 0, 0, 0.4); }
	.head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 16px; }
	.head nav { display: flex; align-items: center; font-size: 14px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
	.step-btn { display: grid; place-items: center; width: 44px; height: 44px; border: 0; background: none; color: var(--ink); }
	.where { min-height: 44px; padding: 0 4px; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-decoration-color: var(--line); text-underline-offset: 4px; }
	.step-btn:disabled { opacity: 0.25; }

	/* The cover, with the pages a little smaller on top of it. */
	.book { position: relative; margin-top: 12px; padding: 8px 8px 10px 0; border-radius: 6px 18px 18px 6px; background: var(--cover); box-shadow: var(--shadow); }
	.leaf { display: grid; grid-template-columns: minmax(0, 1fr); perspective: 1800px; perspective-origin: 50% 240px; border-radius: 2px 12px 12px 2px; box-shadow: 2px 1px 0 var(--paper), 3px 2px 0 var(--edge), 5px 3px 0 var(--paper), 6px 4px 0 var(--edge); }
	.paper { min-width: 0; background: var(--paper); color: var(--pen); }
	.page { grid-area: 1 / 1; position: relative; min-height: 440px; padding: 0 18px 24px 48px; border-radius: 2px 12px 12px 2px; transform-origin: left center; backface-visibility: hidden; }
	/* The binding's shadow and the red margin. */
	.page::before { content: ''; position: absolute; inset: 0; pointer-events: none; border-radius: inherit; background: linear-gradient(90deg, var(--edge), transparent 18px), linear-gradient(var(--margin), var(--margin)) 36px 0 / 1px 100% no-repeat; }
	.page > * { position: relative; }
	.page h2 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; margin: 0; padding: 22px 0 10px; color: var(--pen); font-family: inherit; font-size: 14px; font-weight: 400; letter-spacing: 0; text-transform: none; }
	.page h2 em { font: italic 400 30px/1.1 var(--serif); }
	.page h2 span { font-size: 14px; color: var(--muted); }

	.lines { display: block; width: 100%; margin: 0; padding: 0; border: 0; border-radius: 0; background: repeating-linear-gradient(transparent 0 calc(var(--row) - 1px), var(--rule) calc(var(--row) - 1px) var(--row)); color: var(--pen); font-family: inherit; font-size: 17px; font-weight: 400; line-height: var(--row); white-space: pre-wrap; overflow-wrap: anywhere; resize: none; overflow: hidden; }
	.lines:focus { outline: 0; }
	textarea.lines:focus-visible { box-shadow: -3px 0 0 var(--accent); }
	.write { min-height: calc(var(--row) * 7); margin-bottom: 16px; }
	.write.is-more { min-height: calc(var(--row) * 2); }
	.lines::placeholder { color: var(--muted); }
	.waiting { color: var(--muted); }
	article { padding-bottom: 20px; }
	article + article, article + form { padding-top: 4px; }
	.page:focus { outline: 0; }
	.photo { display: block; width: 100%; margin: 6px 0 14px; padding: 0; border: 0; background: none; cursor: zoom-in; }
	.zoom { width: 100vw; max-width: none; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; overflow: auto; background: #171513; }
	.zoom img { display: block; width: max(100%, 760px); }
	.zoom .pill { position: fixed; top: max(12px, env(safe-area-inset-top)); left: 12px; }
	@media (min-width: 820px) { .zoom img { width: min(100%, 1200px); margin: 0 auto; } }
	.photo img { display: block; width: 100%; max-height: 640px; object-fit: contain; object-position: left top; border-radius: 3px; }
	.acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
	.acts .chip { min-height: 40px; padding: 0 12px; border: 1px solid var(--rule); background: transparent; color: var(--pen); font-size: 14px; font-weight: 500; }
	.acts .chip.dark { background: var(--pen); color: var(--paper); }
	.acts .chip.danger { border-color: currentColor; color: var(--danger); }
	.done { font-size: 14px; color: var(--muted); }

	.shots { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 12px; padding: 6px 0 4px; }
	.shot { position: relative; }
	.shot img { display: block; width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 4px; box-shadow: 0 1px 4px var(--edge); }
	.shot button { position: absolute; top: 0; right: 0; display: grid; place-items: center; width: 44px; height: 44px; border: 0; background: none; color: #fff; }
	.shot svg { box-sizing: content-box; padding: 7px; border-radius: 50%; background: rgba(0, 0, 0, 0.62); }
	.ask { display: flex; gap: 12px; align-items: start; min-height: 44px; padding: 14px 0; font-size: 16px; }
	.ask input { flex: none; width: 22px; height: 22px; margin: 0; accent-color: #4f8f45; }
	.ask small { display: block; margin-top: 2px; font-size: 14px; color: var(--muted); }
	.camera { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 12px; cursor: pointer; }
	.camera:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
	.is-busy { opacity: 0.5; }
	.error { margin-top: 12px; }

	.index { display: none; }
	.is-listing .index { display: block; min-height: 440px; padding: 0 18px 24px; border-radius: 2px 12px 12px 2px; }
	.is-listing .leaf { display: none; }
	.index h2 { margin: 0; padding: 26px 0 12px; font: italic 400 24px/1.1 var(--serif); letter-spacing: 0; text-transform: none; color: var(--pen); }
	.index ol { margin: 0; padding: 0; list-style: none; }
	.index button { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 12px; width: 100%; min-height: 44px; align-items: center; padding: 0; border: 0; border-bottom: 1px solid var(--rule); background: none; color: inherit; font: inherit; font-size: 15px; text-align: left; cursor: pointer; }
	.index b { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
	.index span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.index [aria-current] { font-weight: 600; }
	.index [aria-current] b { font-weight: 600; color: inherit; }

	/* Wide enough for an open notebook: contents on the left page, the day on the right. */
	@media (min-width: 820px) {
		.book { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); padding: 10px 12px 12px; border-radius: 18px; }
		.is-listing .leaf { display: grid; }
		.where { pointer-events: none; text-decoration: none; }
		.index, .is-listing .index { display: block; min-height: 620px; padding: 0 28px 24px 28px; border-radius: 12px 2px 2px 12px; box-shadow: inset -22px 0 22px -20px var(--edge); }
		.index ol { position: sticky; top: 16px; max-height: calc(100dvh - 120px); overflow-y: auto; }
		.page { min-height: 620px; padding: 0 32px 32px 64px; }
		.page::before { background: linear-gradient(90deg, var(--edge), transparent 24px), linear-gradient(var(--margin), var(--margin)) 48px 0 / 1px 100% no-repeat; }
		.head nav { font-size: 15px; }
	}
</style>
