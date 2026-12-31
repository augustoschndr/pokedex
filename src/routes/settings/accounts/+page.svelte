<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	import { enhance } from '$app/forms';
	import PlatformIcon from '$lib/components/PlatformIcon.svelte';
	import { PLATFORM_NAME, type Platform } from '$lib/social';

	let { data } = $props();

	const GUIDE = 'https://github.com/augustoschndr/pokedex/blob/main/docs/SOCIAL.md';
	const PLATFORMS: { id: Platform; does: string; keys: string[] }[] = [
		{ id: 'x', does: 'Posts from the Roadmap and reads your posts once a day. X charges per use, usually less than US$5 a month.', keys: ['X_CLIENT_ID', 'X_CLIENT_SECRET'] },
		{ id: 'instagram', does: 'Posts Reels, pictures and carousels, and reads views, likes and comments. Free. Needs a Business or Creator profile.', keys: ['META_APP_ID', 'META_APP_SECRET', 'META_CONFIG_ID'] },
		{ id: 'youtube', does: 'Reads views, likes and comments. Free, no sign-in. Uploads stay by hand.', keys: ['YOUTUBE_API_KEY', 'YOUTUBE_CHANNEL'] },
		{ id: 'tiktok', does: 'Reads views, likes and comments of your public videos. Free. Posts stay by hand.', keys: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'] }
	];

	let busy = $state(false);
	let note = $state('');
	let error = $state('');
	let leaving = $state<string | null>(null);

	const ago = (at: number | null) => {
		if (!at) return 'Not counted yet';
		const minutes = Math.round((Date.now() - at) / 60_000);
		return minutes < 2 ? 'Counted just now' : minutes < 90 ? `Counted ${minutes} min ago` : minutes < 2880 ? `Counted ${Math.round(minutes / 60)} h ago` : `Counted ${Math.round(minutes / 1440)} days ago`;
	};
</script>

<svelte:head><title>Accounts · Pokedex</title></svelte:head>

<main class="cols">
	<Back href="/settings" label="Settings" />
	<h1 style="margin-top: 16px">Accounts <span class="soft">where your posts go out</span></h1>
	{#if data.connected}<p class="meta" role="status">Connected: {data.connected}</p>{/if}
	{#if data.problem}<p class="error" role="alert">Not connected. {data.problem}</p>{/if}

	{#each PLATFORMS as platform (platform.id)}
		{@const mine = data.accounts.filter((a) => a.platform === platform.id)}
		<section class="section">
			<h2 class="mark"><PlatformIcon platform={platform.id} named />{PLATFORM_NAME[platform.id]}</h2>
			<p class="meta does">{platform.does}</p>
			{#if mine.length}
				<div class="rows">
					{#each mine as account (account.id)}
						<div class="row">
							<div class="row-main">
								<p class="row-title">{account.handle}</p>
								<p class="row-sub" class:is-bad={account.problem}>{account.problem ?? ago(account.synced)}</p>
							</div>
							{#if platform.id !== 'youtube'}
								{#if leaving === account.id}
									<form method="POST" action="?/forget" use:enhance={() => async ({ update }) => { leaving = null; await update(); }}>
										<input type="hidden" name="platform" value={platform.id} />
										<input type="hidden" name="id" value={account.id} />
										<button class="text-btn is-bad">Yes, disconnect</button>
									</form>
								{:else}
									<button class="text-btn" type="button" onclick={() => (leaving = account.id)} aria-label="Disconnect {account.handle}">Disconnect</button>
								{/if}
							{/if}
						</div>
					{/each}
				</div>
			{/if}
			{#if !data.ready[platform.id]}
				<div class="card setup">
					<p class="guide-title">Not set up yet</p>
					<p class="meta">Add {#each platform.keys as key, i (key)}{!i ? '' : i === platform.keys.length - 1 ? ' and ' : ', '}<code>{key}</code>{/each} in Coolify, then redeploy. <a href="{GUIDE}#{platform.id}" target="_blank" rel="noreferrer">Steps</a></p>
					{#if platform.id !== 'youtube'}<p class="meta">Callback address:<br /><code class="address">{data.callback}{platform.id}/callback</code></p>{/if}
				</div>
			{:else if platform.id === 'youtube'}
				{#if !mine.length}<p class="meta does">Ready. Tap “Count now” below to find your channel.</p>{/if}
			{:else}
				<a class="pill" class:secondary={mine.length > 0 && !mine.some((a) => a.problem)} href="/api/v1/social/{platform.id}/start" data-sveltekit-reload>{mine.some((a) => a.problem) ? 'Sign in again' : mine.length ? 'Add another account' : `Connect ${PLATFORM_NAME[platform.id]}`}</a>
				{#if platform.id === 'instagram'}<p class="small muted extra">One sign-in covers all your profiles. Tick every one on Meta’s screen, also those already connected.</p>{/if}
				{#if platform.id === 'x' && mine.length}<p class="small muted extra">X counts replies for US$0.001 a post only on the account that owns the app. A second account costs US$0.005.</p>{/if}
			{/if}
		</section>
	{/each}

	<section class="section" id="figma">
		<h2>Figma</h2>
		<p class="meta does">Brings a carousel or a photo onto its post, and gets it again after you change it in Figma. Pokedex can only read.</p>
		{#if data.figma}
			<div class="rows">
				<div class="row">
					<div class="row-main"><p class="row-title">{data.figma.problem ? 'Connection ended' : 'Connected'}</p>{#if data.figma.problem}<p class="row-sub is-bad">{data.figma.problem}</p>{/if}</div>
					{#if leaving === data.figma.id}
						<form method="POST" action="?/forget" use:enhance={() => async ({ update }) => { leaving = null; await update(); }}>
							<input type="hidden" name="platform" value="figma" />
							<input type="hidden" name="id" value={data.figma.id} />
							<button class="text-btn is-bad">Yes, disconnect</button>
						</form>
					{:else}
						<button class="text-btn" type="button" onclick={() => (leaving = data.figma!.id)} aria-label="Disconnect Figma">Disconnect</button>
					{/if}
				</div>
			</div>
		{/if}
		{#if !data.ready.figma}
			<div class="card setup">
				<p class="guide-title">Not set up yet</p>
				<p class="meta">Add <code>FIGMA_CLIENT_ID</code> and <code>FIGMA_CLIENT_SECRET</code> in Coolify, then redeploy. <a href="{GUIDE}#figma" target="_blank" rel="noreferrer">Steps</a></p>
				<p class="meta">Callback address:<br /><code class="address">{data.callback}figma/callback</code></p>
			</div>
		{:else if !data.figma || data.figma.problem}
			<a class="pill" href="/api/v1/social/figma/start" data-sveltekit-reload>{data.figma ? 'Sign in again' : 'Connect Figma'}</a>
		{/if}
	</section>

	{#if data.accounts.length || data.ready.youtube}
		<section class="section">
			<h2>Your posts</h2>
			<p class="meta does">Pokedex reads your posts with their numbers, and fills in the replies of the ones you logged. Chats and clients stay yours to log. <a href="/published">See your posts</a></p>
			<form
				method="POST"
				action="?/count"
				use:enhance={() => {
					busy = true;
					note = error = '';
					return async ({ result, update }) => {
						await update();
						busy = false;
						if (result.type === 'success') note = 'Counted.';
						else error = result.type === 'failure' ? String(result.data?.message) : 'No connection. Try again.';
					};
				}}
			>
				<button class="pill secondary" disabled={busy}>{busy ? 'Counting' : 'Count now'}</button>
			</form>
			{#if note}<p class="meta" role="status" style="margin-top: 12px">{note}</p>{/if}
			{#if error}<p class="error" role="alert">{error}</p>{/if}
		</section>
	{/if}
</main>

<style>
	.mark { display: flex; align-items: center; gap: 8px; }
	.does { margin: 8px 0 16px; }
	.extra { margin-top: 12px; }
	.rows { margin: 0 0 16px; }
	.row { align-items: center; }
	.is-bad { color: var(--danger); }
	code { font-family: var(--mono); font-size: 12px; overflow-wrap: anywhere; }
	.address { user-select: all; -webkit-user-select: all; }
</style>
