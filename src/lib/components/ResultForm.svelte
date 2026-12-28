<script lang="ts">
	import { enhance } from '$app/forms';
	import Won from '$lib/components/Won.svelte';
	import ResultSheet from '$lib/components/ResultSheet.svelte';
	import SeenPost from '$lib/components/SeenPost.svelte';
	import type { Counted } from '$lib/server/social';
	import { CLIENT_XP, LIMITS, LOG_XP, resultXp, type Brought } from '$lib/learn/results';

	let { post, connected = false, preview = true }: { post: { id: number; brought: Brought | null; result_note: string | null; counted: Counted | null }; /** An account is connected, so replies can be counted. */ connected?: boolean; /** Show the post as it looks out there, beside its numbers. */ preview?: boolean } = $props();

	const FIELDS: { key: keyof Brought; label: string; hint: string }[] = [
		{ key: 'replies', label: 'Replies', hint: 'Comments and DMs' },
		{ key: 'convos', label: 'Chats', hint: 'Real back and forth' },
		{ key: 'clients', label: 'Clients', hint: 'Signed or paying' }
	];

	// Prefilled once from what was saved; after that the inputs are yours.
	// svelte-ignore state_referenced_locally
	const start = $state.snapshot(post);
	let values = $state<Brought>(start.brought ? { ...start.brought } : { replies: Math.min(LIMITS.replies, start.counted?.replies ?? 0), convos: 0, clients: 0 });
	let saved = $state(false);
	let busy = $state(false);
	let problem = $state<string | null>(null);
	// A client from a post is the win this whole game is for, so a new one gets the full-screen moment, even weeks later.
	let won = $state<number | null>(null);
	// The reload can move this post to another list and unmount the form, so it waits until the moment is closed.
	let reload: (() => Promise<void>) | null = null;
	/** The wheel you tapped, while the sheet is open. */
	let picking = $state<keyof Brought | null>(null);
	let linking = $state(false);
	let linkProblem = $state('');

	const first = $derived(!post.brought);
	const xp = $derived(resultXp(values));
</script>

{#if preview && post.counted}
	<div class="seen">{#each post.counted.links as link (link.url)}<SeenPost {link} />{/each}</div>
{/if}
<form
	class="result"
	method="POST"
	action="?/result"
	use:enhance={() => {
		busy = true;
		const newClients = values.clients - (post.brought?.clients ?? 0);
		return async ({ result, update }) => {
			busy = false;
			problem = result.type === 'failure' ? String(result.data?.message ?? 'Could not save') : null;
			if (result.type === 'success') saved = true;
			if (result.type === 'success' && newClients > 0) {
				won = newClients;
				reload = () => update({ reset: false });
			} else if (result.type !== 'failure') await update({ reset: false });
		};
	}}
>
	<input type="hidden" name="id" value={post.id} />
	<p class="tag">What it brought</p>
	<div class="values" role="group" aria-label="What it brought">
		{#each FIELDS as field (field.key)}
			<input type="hidden" name={field.key} value={values[field.key]} />
			<button type="button" class="value" aria-haspopup="dialog" onclick={() => (picking = field.key)}>
				<span class="label">{field.label}</span>
				<span class="number" class:is-hot={values[field.key] > 0 && field.key !== 'replies'}>{values[field.key]}<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m5 6.2 3-3 3 3M5 9.8l3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
				<span class="hint">{field.hint}</span>
			</button>
		{/each}
	</div>
	<input class="field note" name="note" maxlength="4000" placeholder="Who, and what happened (optional)" value={start.result_note ?? ''} oninput={() => (saved = false)} />
	<div class="save-row">
		<button class="save" disabled={busy}>{first ? 'Log it' : 'Update'}</button>
		<span class="small muted" aria-live="polite">
			{#if problem}<span class="problem">{problem}</span>{:else if saved}Saved{:else if first}+{xp} XP · an honest zero still pays {LOG_XP}{:else}Clients often come later. Update any time.{/if}
		</span>
	</div>
</form>
{#if !post.counted && connected}
	<form
		class="link-row"
		method="POST"
		action="?/link"
		use:enhance={() => {
			linking = true;
			linkProblem = '';
			return async ({ result, update }) => {
				linking = false;
				if (result.type === 'success') {
					await update({ reset: false });
					values.replies = Math.max(values.replies, Math.min(LIMITS.replies, post.counted?.replies ?? 0));
				} else linkProblem = result.type === 'failure' ? String(result.data?.message) : 'No connection. Try again.';
			};
		}}
	>
		<input type="hidden" name="id" value={post.id} />
		<label class="visually-hidden" for="l-{post.id}">Link to the post</label>
		<input id="l-{post.id}" class="field" name="link" type="url" inputmode="url" required placeholder="Paste its link to count replies" />
		<button class="chip count-btn" disabled={linking}>{linking ? 'Looking' : 'Count'}</button>
		{#if linkProblem}<p class="error" role="alert">{linkProblem}</p>{/if}
	</form>
{/if}

{#if picking}<ResultSheet fields={FIELDS} {values} at={picking} ondone={(next) => { values = next; saved = false; }} onclose={() => (picking = null)} />{/if}

{#if won}<Won tag="+{won * CLIENT_XP} XP" sub="A post brought {won === 1 ? 'a client' : `${won} clients`}" onclose={() => { won = null; reload?.(); reload = null; }}>Content that <em class="serif">pays</em></Won>{/if}

<style>
	.result { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
	/* One card in three parts, each a way into the wheels. */
	.values { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 12px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); overflow: hidden; }
	.value { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 12px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
	.value:not(:last-child) { border-right: 1px solid var(--line); }
	.value:active { background: var(--fill); }
	.value:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 14px; }
	.label { font-size: 13px; font-weight: 500; color: var(--ink-soft); }
	.number { display: flex; align-items: center; justify-content: space-between; font-size: 28px; font-weight: 500; line-height: 1.15; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
	.number svg { flex: none; color: var(--muted); }
	.number.is-hot { color: var(--accent); }
	.hint { font-size: 12px; line-height: 1.3; color: var(--muted); }
	.note { margin-top: 12px; min-height: 44px; border-radius: 12px; }
	.save-row { display: flex; align-items: center; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
	.seen { display: grid; gap: 8px; margin-top: 16px; }
	.link-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
	.link-row .field { flex: 1; min-width: 0; min-height: 44px; }
	.link-row .error { flex-basis: 100%; margin: 0; }
	.count-btn { flex: none; border: 0; padding: 0 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
	.save { min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px; font: inherit; font-size: 15px; font-weight: 600; background: var(--ink); color: var(--bg); cursor: pointer; touch-action: manipulation; }
	.save:active { opacity: 0.8; }
	.save:disabled { opacity: 0.6; }
	.problem { color: var(--accent); font-weight: 600; }
</style>
