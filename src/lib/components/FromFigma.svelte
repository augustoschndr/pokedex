<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';

	/** `on`: Figma is connected. `url`: where the slides of this post are drawn, once you gave a link. `fixed`: it has a time or is posted, so its pictures stay. */
	let { on, ready, url, fixed }: { on: boolean; ready: boolean; url: string | null; fixed: boolean } = $props();

	let asks = $state(false);
	let busy = $state(false);
	let problem = $state('');
	let said = $state('');
	let opener = $state<HTMLButtonElement>();
	async function close() {
		asks = false;
		problem = '';
		await tick();
		opener?.focus();
	}
	const send = () => {
		busy = true;
		problem = said = '';
		return async ({ result, update }: { result: import('@sveltejs/kit').ActionResult; update: (o: { reset: boolean }) => Promise<void> }) => {
			// No signal would open the error page, and the link you pasted would be gone.
			if (result.type !== 'error') await update({ reset: false });
			busy = false;
			if (result.type === 'success') {
				asks = false;
				said = 'Updated. Look at it once before you post.';
			} else problem = result.type === 'failure' ? String(result.data?.message) : 'No connection. Try again.';
		};
	};
</script>

<div class="figma">
	{#if fixed || !on}
		{#if url}<a class="text-btn" href={url} target="_blank" rel="noreferrer">Open in Figma</a>{/if}
	{/if}
	{#if fixed}<!-- Only the way to the design. -->
	{:else if !on}
		<p class="small muted"><a href="/settings/accounts#figma">{ready ? 'Connect Figma' : 'Set up Figma'}</a> to bring your design here.</p>
	{:else if url && !asks}
		<form method="POST" action="?/figma" use:enhance={send}>
			<input type="hidden" name="link" value={url} />
			<button class="pill secondary" disabled={busy}>{busy ? 'Getting it…' : 'Update from Figma'}</button>
		</form>
		<div class="more">
			<a class="text-btn" href={url} target="_blank" rel="noreferrer">Open in Figma</a>
			<button class="text-btn" type="button" bind:this={opener} onclick={() => (asks = true)}>Change the link</button>
		</div>
	{:else if asks}
		<form class="card" method="POST" action="?/figma" use:enhance={send}>
			<label for="figma-link">Link to the first slide</label>
			<input id="figma-link" class="field" name="link" type="url" inputmode="url" required maxlength="500" placeholder="https://www.figma.com/design/…" autocomplete="off" {@attach (field) => (field as HTMLInputElement).focus()} />
			<p class="meta">In Figma, tap a slide and copy its link. Pokedex takes it and the ones beside it, left to right. They take the place of the pictures here. In Figma, leave at least half a slide of space between two posts.</p>
			<div class="ends">
				<button class="pill" disabled={busy}>{busy ? 'Getting the slides…' : 'Get the slides'}</button>
				<button class="text-btn" type="button" disabled={busy} onclick={close}>Not now</button>
			</div>
		</form>
	{:else}
		<button class="pill secondary" type="button" bind:this={opener} onclick={() => (asks = true)}>Get it from Figma</button>
	{/if}
	{#if said}<p class="meta" role="status">{said}</p>{/if}
	{#if problem}<p class="error" role="alert">{problem}{#if /Settings/.test(problem)} <a href="/settings/accounts#figma">Open Accounts</a>{/if}</p>{/if}
</div>

<style>
	.figma { margin-top: 16px; text-align: center; }
	.card { text-align: left; }
	label { display: block; margin-bottom: 8px; font-size: 13px; font-weight: 600; }
	.field { width: 100%; min-height: 48px; font-size: 16px; }
	.meta { margin-top: 8px; }
	.more { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 16px; margin-top: 4px; }
	.ends { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 16px; }
	a:not(.text-btn) { color: var(--ink); }
</style>
