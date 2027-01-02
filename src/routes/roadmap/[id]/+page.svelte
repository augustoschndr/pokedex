<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	import { onDestroy, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { formatShort, whenOf } from '$lib/calendar';
	import FromFigma from '$lib/components/FromFigma.svelte';
	import FromHyperFrames from '$lib/components/FromHyperFrames.svelte';
	import DishPlan from '$lib/components/DishPlan.svelte';
	import AddMedia from '$lib/components/AddMedia.svelte';
	import NextUp from '$lib/components/NextUp.svelte';
	import Notes from '$lib/components/Notes.svelte';
	import PublishCard from '$lib/components/PublishCard.svelte';
	import { isYours, byHand, isVideo, ownTarget, planFor, X_LIMIT, xLength } from '$lib/social';
	import { scriptReader } from '$lib/script-reader';
	import Won from '$lib/components/Won.svelte';
	import { keepForm } from '$lib/keep-form';
	import { CHANNELS } from '$lib/learn/formats';
	import { POST_XP } from '$lib/learn/course';

	let { data } = $props();
	const piece = $derived(data.piece);
	const format = $derived(CHANNELS.flatMap((c) => c.formats).find((f) => f.id === piece.format));
	const many = $derived(piece.posts.length > 1);
	/** Parts with a name, such as Script and Caption, belong to one post; without names they are a thread. */
	const heading = (i: number) => piece.posts[i].label ?? (many ? `${i + 1} of ${piece.posts.length}` : '');
	const thread = $derived(many && !piece.posts.some((post) => post.label));
	const src = (name: string) => `/api/v1/media/${name}`;
	const own = $derived(ownTarget(piece.channel));
	const plan = $derived(own && planFor(own, piece.channel, piece.posts));
	/** A carousel or a photo post, on Instagram or X: its pictures can come from Figma. */
	const pictures = $derived((own === 'instagram' || own === 'x') && (data.figma.url !== null || (piece.format !== 'ig-reel' && !piece.posts.some((p) => p.label?.startsWith('Script') || p.media.some(isVideo)))));
	const filmed = $derived(piece.posts.some((p) => p.media.some(isYours)));
	/** One of your own videos: you film, Claude edits. */
	const raw = $derived(data.dish !== null && own !== 'x');
	const unfilmed = $derived(raw && !filmed && !piece.posted_day && !data.outs.length);
	const takes = $derived(data.dish?.takes ?? []);
	const is = (...status: string[]) => data.outs.some((o) => status.includes(o.status));
	const sending = $derived(is('sending'));
	/** Has a time, is going out, or maybe out: its words and files stay as you approved them. */
	const locked = $derived(sending || is('scheduled', 'reminded', 'unsure'));
	const ownOut = $derived(data.outs.find((o) => o.platform === own));

	// A video takes minutes, so the page asks how it is going until it is out. While one waits for its time, it looks now and then.
	const every = $derived(sending ? 2500 : is('scheduled') ? 15_000 : 0);
	$effect(() => {
		if (!every) return;
		const timer = setInterval(async () => {
			const before = piece.posted_day;
			await invalidateAll();
			if (!before && piece.posted_day) won = true;
		}, every);
		return () => clearInterval(timer);
	});

	onDestroy(() => scriptReader.set(null));

	const OFFLINE = 'No connection. Nothing is lost, so try again.';
	let editing = $state(false);
	let drafts = $state<string[]>([]);
	let copied = $state<number | null>(null);
	let saved = $state<string | null>(null);
	let broken = $state<string[]>([]);
	let error = $state('');
	let won = $state(false);
	let dropping = $state(false);
	let ending = $state('');

	/** `index` is the post it belongs to, or -1 for one that shows its own answer. */
	async function copy(index: number, text: string): Promise<boolean> {
		error = '';
		try {
			await navigator.clipboard.writeText(text);
			copied = index;
			return true;
		} catch {
			error = 'The browser blocked the copy. Press and hold the text instead.';
			return false;
		}
	}

	/** On a phone the share sheet can put it straight into Photos; anywhere else it downloads. */
	const held = new Map<string, Promise<File>>();
	/** Safari opens the share sheet only right after a tap, so files for it are fetched before. */
	function hold(name: string): Promise<File> {
		let file = held.get(name);
		if (!file) {
			file = fetch(src(name)).then(async (response) => {
				if (!response.ok) throw new Error('missing');
				return new File([await response.blob()], name, { type: response.headers.get('content-type') ?? '' });
			});
			held.set(name, file);
			file.catch(() => held.delete(name));
		}
		return file;
	}
	async function save(...names: string[]) {
		error = '';
		try {
			const files = await Promise.all(names.map(hold));
			if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
				await navigator.share({ files });
			} else for (const file of files) {
				const link = document.createElement('a');
				link.href = URL.createObjectURL(file);
				link.download = file.name;
				link.click();
				setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
			}
			saved = names[0];
		} catch (cause) {
			// Closing the share sheet is not a failure.
			if (cause instanceof DOMException && cause.name === 'NotAllowedError') error = 'It is ready now. Tap once more.';
			else if (!(cause instanceof DOMException && cause.name === 'AbortError')) error = 'Could not save it. Try once more.';
		}
	}
</script>

<svelte:head><title>{piece.title} · Pokedex</title></svelte:head>

<main class="piece">
	<header>
	<Back href={data.dish?.waiting ? '/learn/bank' : '/roadmap'} label={data.dish?.waiting ? 'Bank' : 'Roadmap'} />
	<h1 style="margin-top: 16px">{piece.title}</h1>
	<div class="chips">
		{#if piece.posted_day}<span class="chip">Posted {formatShort(piece.posted_day)}</span>{:else if piece.goes_at}<span class="chip">{piece.reminds ? 'Reminds you' : 'Goes out'} {whenOf(piece.goes_at)}</span>{:else if piece.post_on}<span class="chip">{formatShort(piece.post_on)}</span>{/if}
		{#if piece.brand}<span class="chip">{piece.brand}</span>{/if}
		{#if piece.channel}<span class="chip">{piece.channel}</span>{/if}
		{#if thread}<span class="chip">Thread of {piece.posts.length}</span>{/if}
	</div>
	{#if format}<a class="built" href="/learn/formats#{format.id}">Built as {format.name.toLowerCase()}<span aria-hidden="true">→</span></a>{/if}
	{#if piece.note && !piece.posted_day}
		<div class="card check-first"><p class="guide-title">Check before you post</p><p class="meta">{piece.note}</p></div>
	{/if}
	{#if data.missing}<p class="error" role="alert">{data.missing === 1 ? 'A picture or video has' : `${data.missing} pictures or videos have`} not arrived yet. Tell Claude below before you post.</p>{/if}
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	</header>

	{#if editing}
		<form
			class="words"
			method="POST"
			action="?/save"
			use:enhance={keepForm((end) => {
				if (end === 'saved') editing = false;
				error = end === 'saved' ? '' : end === 'offline' ? OFFLINE : 'Not saved. Every post needs some text.';
			})}
		>
			{#each piece.posts as _, i}
				<label class="edit-label" for="post-{i}">{heading(i) || 'Post'}
					{#if piece.channel === 'X'}<span class:is-over={xLength(drafts[i]) > X_LIMIT}>{xLength(drafts[i])} / {X_LIMIT}</span>{/if}
				</label>
				<textarea id="post-{i}" class="field edit" name="text" maxlength="25000" required bind:value={drafts[i]} {@attach (field) => { if (i === 0) field.focus(); }}></textarea>
			{/each}
			<div class="edit-end">
				<button class="pill">Save changes</button>
				<button class="text-btn" type="button" onclick={() => (editing = false)}>Cancel</button>
			</div>
		</form>
	{:else}
		<div class="words">
		{#if data.dish && !piece.posted_day && !locked}<DishPlan stage={data.dish.stage} dish={data.dish} video={raw} {filmed} />{/if}
		<ol class="posts">
			{#each piece.posts as post, i}
				{#if post.text || post.media.length}<li class="card">
					{#if heading(i)}<p class="post-n">{heading(i)}</p>{/if}
					<p class="post-text">{post.text}</p>
					{#each post.media as name (name)}
						{#if isVideo(name)}
							<!-- The #t makes Safari on a phone draw the first frame instead of an empty box. -->
							<video src="{src(name)}#t=0.001" controls playsinline muted loop preload="metadata" aria-label="Goes with {post.label ?? `post ${i + 1}`}" onerror={() => (broken = [...broken, name])} {@attach (video) => { if (video.error) broken = [...untrack(() => broken), name]; }}></video>
							{#if broken.includes(name)}<p class="error" role="alert">This video did not load. Check your connection and open this page again.</p>{/if}
						{:else}
							<img src={src(name)} alt="Goes with {post.label ?? `post ${i + 1}`}" loading="lazy" decoding="async" />
						{/if}
					{/each}
					<div class="post-actions">
						{#if post.label?.startsWith('Script')}<button class="pill" type="button" onclick={() => scriptReader.set({ title: piece.title, text: post.text })}>Read the script</button>{/if}
						<button class="pill secondary" type="button" onclick={() => copy(i, post.text)}>{copied === i ? 'Copied' : 'Copy text'}</button>
						{#each post.media as name (name)}
							<button class="pill secondary" type="button" onclick={() => save(name)}>{saved === name ? 'Saved' : isVideo(name) ? 'Save video' : 'Save picture'}</button>
							{#if isYours(name) && !piece.posted_day && !locked}
								<form method="POST" action="?/detach" use:enhance={keepForm((end) => (error = end === 'saved' ? '' : end === 'offline' ? OFFLINE : 'That file could not be taken off.'))}>
									<input type="hidden" name="name" value={name} />
									<button class="text-btn">Take it off</button>
								</form>
							{/if}
						{/each}
					</div>
				</li>{/if}
			{/each}
		</ol>
		</div>
		<div class="act">
		{#if raw && !locked}
			{#snippet footage()}
				{#each takes as name, i (name)}
					<div class="take">
						<p class="post-n">{takes.length > 1 ? `Your video ${i + 1}` : 'Your video'}</p>
						<!-- svelte-ignore a11y_media_has_caption -->
						<video src="{src(name)}#t=0.001" controls playsinline preload="metadata" aria-label="Your video {i + 1}"></video>
						<form class="post-actions" method="POST" action="?/endTake" use:enhance={keepForm((end) => (error = end === 'saved' ? '' : end === 'offline' ? OFFLINE : 'That did not work. A video over 300 MB can not go out as it is.'))}>
							<input type="hidden" name="name" value={name} />
							{#if ending === name}<button class="pill secondary" type="button" onclick={() => (ending = '')} {@attach (button) => button.focus()}>Keep it</button><button class="text-btn is-danger">Delete it for good</button>
							{:else}{#if !piece.posted_day}<button class="pill secondary" name="use" value="1">Use it as it is</button>{/if}<button class="text-btn" type="button" onclick={() => (ending = name)}>Delete it</button>{/if}
						</form>
					</div>
				{/each}
			{/snippet}
			{#if takes.length && (filmed || piece.posted_day)}<details class="card more footage"><summary>What you filmed</summary>{@render footage()}</details>
			{:else if takes.length}<div class="card footage">{@render footage()}</div>{/if}
			{#if !piece.posted_day}
				{#if !piece.posts.some((p) => p.media.some((name) => name.startsWith('own-')))}<AddMedia raw first={!filmed && !takes.length} any={takes.length > 0} />{/if}
				{#if own === 'instagram'}<AddMedia first={false} any={filmed} />{/if}
			{/if}
		{:else if plan && (plan.platform === 'instagram' || byHand(plan.platform) || data.dish) && !piece.posted_day && !locked}<AddMedia first={plan.needsMedia} any={filmed} />{/if}
		{#if data.hyperframes}{#key piece.id}<FromHyperFrames {...data.hyperframes} video={piece.posts.flatMap((p) => p.media.filter(isVideo)).join()} fixed={locked || piece.posted_day !== null} />{/key}{/if}
		{#if pictures}<FromFigma {...data.figma} fixed={locked || piece.posted_day !== null} />{/if}
		{#if data.dish && !piece.posted_day && !locked}
			<form class="card day" method="POST" action="?/serve" use:enhance={keepForm((end) => (error = end === 'offline' ? OFFLINE : end === 'refused' ? 'Pick today or a later day.' : ''))}>
				<label for="day">{data.dish.waiting ? 'In the Bank. Give it a day on the Roadmap' : 'Its day on the Roadmap'}</label>
				<div class="day-row">
					{#key piece.post_on}<input id="day" class="field" type="date" name="day" required min={data.now.slice(0, 10)} value={piece.post_on ?? data.dish.free} />{/key}
					<button class="pill secondary">{data.dish.waiting ? 'Put it there' : 'Move it'}</button>
				</div>
				{#if data.dish.waiting}<p class="small muted">{formatShort(data.dish.free)} is the first day without a post.</p>
				{:else}<button class="text-btn" formnovalidate formaction="?/bank">Back to the Bank</button>{/if}
			</form>
		{/if}
		<!-- Nothing to send yet: the video is still on its way. -->
		{#if !unfilmed}<PublishCard {piece} outs={data.outs} accounts={data.accounts} last={data.last} missing={data.missing > 0} now={data.now} {save} {hold} {copy} onposted={() => (won = true)} />{/if}
		{#if piece.posted_day}
			<NextUp except={piece.id} />
			<a class="row brought" href="/learn/review"><div class="row-main"><p class="row-title">What it brought</p><p class="row-sub">Log its replies, chats and clients</p></div><span class="row-end"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
			{#if !data.keepsPosted}<form class="undo" method="POST" action="?/unpost" use:enhance={keepForm((end) => (error = end === 'offline' ? OFFLINE : ''))}><button class="text-btn">It did not go out after all</button></form>{/if}
		{:else if !sending && (!ownOut || ownOut.status === 'failed')}
			<form
				class="finish"
				method="POST"
				action="?/posted"
				use:enhance={keepForm((end) => {
					won = end === 'saved';
					error = end === 'offline' ? OFFLINE : '';
				})}
			>
				{#if ownOut}<!-- Its row above has the way out. -->{:else if unfilmed || (plan && !plan.needsMedia)}<button class="text-btn">I posted it by hand · +{POST_XP} XP</button>{:else}<button class="pill-btn"><span>I posted it · +{POST_XP} XP</span><span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>{/if}
				{#if !locked}<button class="text-btn" type="button" onclick={() => { drafts = piece.posts.map((p) => p.text); editing = true; }}>Edit the text</button>{/if}
			</form>
			{#if data.dish && !locked}
				<form class="undo" method="POST" action="?/drop" use:enhance={keepForm((end) => (error = end === 'offline' ? OFFLINE : end === 'refused' ? 'It could not be thrown away.' : ''))}>
					{#if dropping}<button class="text-btn" type="button" onclick={() => (dropping = false)} {@attach (button) => button.focus()}>Keep it</button><button class="text-btn is-danger">Throw it away for good</button>
					{:else}<button class="text-btn" type="button" onclick={() => (dropping = true)}>Throw it away</button>{/if}
				</form>
			{/if}
		{/if}
		</div>
	{/if}

	<section class="section talk">
		<h2>Notes to Claude</h2>
		<Notes notes={data.notes} about={{ kind: 'piece', id: piece.id }} placeholder="What should change here, or in the next one?" />
	</section>
</main>

{#if won}<Won tag="+{POST_XP} XP" sub={piece.title} onclose={() => (won = false)}>Posted for <em class="serif">real</em></Won>{/if}

<style>
	.built { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; color: var(--muted); font-size: 14px; }
	.piece { max-width: 640px !important; }
	/* The post on the left, what you do with it on the right, in reach without scrolling to the end. */
	@media (min-width: 1000px) {
		.piece { max-width: 1040px !important; display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); grid-template-rows: auto auto 1fr; column-gap: 40px; align-items: start; }
		header { grid-column: 1 / -1; }
		.words { grid-row: 2 / span 2; }
		.act, .talk { grid-column: 2; }
		.act > :global(:first-child) { margin-top: 24px; }
	}
	.day { margin-top: 24px; }
	.day label { font-size: 14px; font-weight: 500; }
	.day-row { display: flex; gap: 8px; margin-top: 12px; }
	.day-row .field { flex: 1; min-width: 0; appearance: none; -webkit-appearance: none; }
	.day-row .pill { flex: none; }
	.day .small { margin-top: 12px; }
	.undo { display: flex; justify-content: center; gap: 24px; }
	.words { min-width: 0; }
	.footage { margin-top: 24px; }
	.footage video { max-height: 420px; }
	.take + .take, details .take { margin-top: 24px; }
	.is-danger { color: var(--danger); }
	.check-first { margin-top: 16px; }
	.posts { list-style: none; display: grid; gap: 12px; margin-top: 24px; }
	.post-n { margin-bottom: 8px; overflow-wrap: anywhere; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.post-text { font-size: 16px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; -webkit-user-select: text; user-select: text; }
	img, video { display: block; width: 100%; height: auto; margin-top: 16px; border-radius: 12px; background: var(--fill); }
	.post-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
	.undo { margin-top: 8px; text-align: center; }
	.finish { display: flex; flex-direction: column; align-items: center; gap: 8px; margin-top: 24px; }
	.edit-label { display: flex; justify-content: space-between; margin: 24px 0 8px; font-size: 14px; font-weight: 500; }
	.edit-label span { font-weight: 400; color: var(--muted); font-variant-numeric: tabular-nums; }
	.edit-label .is-over { color: var(--danger); }
	.edit { min-height: 160px; background: var(--card); line-height: 1.5; field-sizing: content; }
	.edit-end { display: flex; gap: 16px; margin-top: 24px; }
</style>
