<script lang="ts">
	import { enhance } from '$app/forms';
	import Won from '$lib/components/Won.svelte';
	import { PLATFORM_NAME } from '$lib/social';
	import type { Counted } from '$lib/server/social';
	import { CLIENT_XP, LIMITS, LOG_XP, resultXp, type Brought } from '$lib/learn/results';

	let { post, connected = false }: { post: { id: number; brought: Brought | null; result_note: string | null; counted: Counted | null }; /** An account is connected, so replies can be counted. */ connected?: boolean } = $props();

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
	let linking = $state(false);
	let linkProblem = $state('');

	const first = $derived(!post.brought);
	const xp = $derived(resultXp(values));
	const bump = (key: keyof Brought, by: number) => {
		values[key] = Math.min(LIMITS[key], Math.max(0, (values[key] || 0) + by));
		saved = false;
	};
</script>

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
	<div class="counters">
		{#each FIELDS as field (field.key)}
			<div class="counter">
				<label for="r-{post.id}-{field.key}">{field.label}</label>
				<div class="stepper">
					<button type="button" aria-label="Take one from {field.label}" onclick={() => bump(field.key, -1)} disabled={values[field.key] <= 0}>−</button>
					<input
						id="r-{post.id}-{field.key}"
						name={field.key}
						type="number"
						inputmode="numeric"
						min="0"
						max={LIMITS[field.key]}
						bind:value={values[field.key]}
						oninput={() => (saved = false)}
					/>
					<button type="button" aria-label="Add one to {field.label}" onclick={() => bump(field.key, 1)} disabled={values[field.key] >= LIMITS[field.key]}>+</button>
				</div>
				<span class="hint">{field.hint}</span>
			</div>
		{/each}
	</div>
	<input class="field note" name="note" maxlength="4000" placeholder="Who, and what happened (optional)" value={start.result_note ?? ''} oninput={() => (saved = false)} />
	<div class="save-row">
		<button class="chip save" disabled={busy}>{first ? 'Log it' : 'Update'}</button>
		<span class="small muted" aria-live="polite">
			{#if problem}<span class="problem">{problem}</span>{:else if saved}Saved{:else if first}+{xp} XP · an honest zero still pays {LOG_XP}{:else}Clients often come later. Update any time.{/if}
		</span>
	</div>
</form>
{#if post.counted}
	<p class="small muted counted">
		Counted by itself:
		{#each post.counted.links as link, i (link.url)}{i ? ', ' : ''}<a href={link.url} target="_blank" rel="noreferrer">{link.replies} on {PLATFORM_NAME[link.platform]}</a>{/each}
	</p>
{:else if connected}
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

{#if won}<Won tag="+{won * CLIENT_XP} XP" sub="A post brought {won === 1 ? 'a client' : `${won} clients`}" onclose={() => { won = null; reload?.(); reload = null; }}>Content that <em class="serif">pays</em></Won>{/if}

<style>
	.result { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
	.counters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 12px; }
	.counter { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
	.counter label { font-size: 13px; font-weight: 600; }
	.hint { font-size: 12px; line-height: 1.3; color: var(--muted); }
	.stepper { display: flex; align-items: stretch; height: 44px; border: var(--hairline) solid var(--line); border-radius: 14px; overflow: hidden; }
	.stepper button { flex: none; width: 34px; border: 0; background: var(--fill); color: var(--ink); font-size: 18px; line-height: 1; cursor: pointer; touch-action: manipulation; }
	.stepper button:disabled { color: var(--muted); cursor: default; }
	.stepper button:active:not(:disabled) { background: var(--line); }
	.stepper input { flex: 1; min-width: 0; border: 0; background: transparent; text-align: center; font-size: 17px; font-variant-numeric: tabular-nums; -moz-appearance: textfield; appearance: textfield; }
	.stepper input::-webkit-inner-spin-button, .stepper input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
	.stepper:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
	.stepper input:focus { outline: none; }
	.note { margin-top: 12px; min-height: 44px; }
	.save-row { display: flex; align-items: center; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
	.counted { margin-top: 12px; }
	.counted a { color: inherit; font-variant-numeric: tabular-nums; }
	.link-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
	.link-row .field { flex: 1; min-width: 0; min-height: 44px; }
	.link-row .error { flex-basis: 100%; margin: 0; }
	.count-btn { flex: none; border: 0; padding: 0 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
	.save { border: 0; min-height: 40px; padding: 0 16px; font-size: 14px; font-weight: 600; background: var(--ink); color: var(--bg); cursor: pointer; }
	.save:disabled { opacity: 0.6; }
	.problem { color: var(--accent); font-weight: 600; }
</style>
