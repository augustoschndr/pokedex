<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { isVideo, planPost, PLATFORM_NAME, xCost } from '$lib/social';
	import type { PieceView } from '$lib/server/pieces';

	type Account = { id: string; handle: string; longPosts: boolean; problem: string | null };
	type Publish = { status: string; account: string; out: number; detail: string | null } | null;
	let { piece, publish, accounts, last, missing }: { piece: PieceView; publish: Publish; accounts: Account[]; last: string | null; missing: boolean } = $props();

	let asking = $state(false);
	let busy = $state(false);
	let problem = $state('');
	let picked = $state<string | null>(null);

	/** Something is public already, or may be: it can only go on from the same account. */
	const going = $derived(publish && (publish.out > 0 || publish.status === 'unsure') ? publish : null);
	// With several accounts and no history, you pick: a post on the wrong profile can't be taken back quietly.
	const chosen = $derived(accounts.find((a) => a.id === (going?.account ?? picked ?? last)) ?? (accounts.length === 1 && !going ? accounts[0] : null));
	const plan = $derived(planPost(piece.channel, piece.posts, chosen?.longPosts)!);
	const name = $derived(PLATFORM_NAME[plan.platform]);
	const left = $derived(plan.parts.slice(publish?.out ?? 0));
	const files = $derived(left.flatMap((p) => p.media));
	const videos = $derived(files.filter(isVideo).length);
	const pictures = $derived(files.length - videos);
	const count = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? '' : 's'}` : '');
	const stop = $derived(plan.problems[0] ?? (missing ? 'A picture or video has not arrived yet.' : going && !chosen ? 'Connect the account it started on again, in Settings.' : ''));
	const what = $derived(
		[
			going && left.length < plan.parts.length ? 'The rest: ' + (left.length > 1 ? `${left.length} posts` : 'one post') : left.length > 1 ? `${left.length} posts, one under the other,` : 'One post',
			[count(videos, 'video'), count(pictures, 'picture')].filter(Boolean).join(' and ')
		]
			.filter(Boolean)
			.join(' with ')
	);
	const cost = $derived(plan.platform === 'x' ? `About US$${xCost(left.map((p) => p.text)).toFixed(2)} of your X credits.` : 'Free.');
	const arrow = 'M4 9h10M10 5l4 4-4 4';
</script>

{#if publish?.status === 'sending'}
	<div class="card out" role="status">
		<p class="guide-title">Going out on {name}</p>
		<p class="meta">{plan.parts.length > 1 ? `${publish.out} of ${plan.parts.length} posts are public.` : 'A video can take a few minutes.'} You can close the app.</p>
		<div class="track" aria-hidden="true"><span></span></div>
	</div>
{:else if !accounts.length}
	<p class="small muted connect"><a href="/settings/accounts">Connect {name}</a> to post this from here.</p>
{:else if !plan.needsMedia}
	{#if publish?.detail && (publish.status === 'failed' || publish.status === 'unsure')}
		<div class="card out" role="alert">
			<p class="guide-title">{publish.status === 'unsure' ? 'It may have gone out' : going ? `${publish.out} of ${plan.parts.length} posts went out` : 'It did not go out'}</p>
			<p class="meta">{publish.detail} {publish.status === 'unsure' ? 'Pokedex looks at your profile before it sends anything more.' : ''}</p>
		</div>
	{/if}
	{#if asking}
		<form
			class="card out"
			method="POST"
			action="?/publish"
			use:enhance={() => {
				busy = true;
				problem = '';
				return async ({ result, update }) => {
					busy = false;
					if (result.type === 'success') {
						asking = false;
						await update({ reset: false });
						return;
					}
					// It may have changed under you, so show what is there now.
					if (result.type === 'failure') await invalidateAll();
					problem = result.type === 'failure' ? String(result.data?.message) : 'No connection. Look at the post again before you retry.';
				};
			}}
		>
			<p class="guide-title">{publish?.status === 'unsure' ? 'Look, then finish' : going ? 'Post the rest' : 'Post this now'}{chosen ? ` as ${chosen.handle}` : ''}?</p>
			<p class="meta">{what}. {cost} Everyone can see it right away.</p>
			{#if accounts.length > 1 && !going}
				<fieldset>
					<legend>Account</legend>
					{#each accounts as account (account.id)}
						<label><input type="radio" name="pick" value={account.id} checked={chosen?.id === account.id} onchange={() => (picked = account.id)} /><span>{account.handle}</span></label>
					{/each}
				</fieldset>
			{/if}
			<input type="hidden" name="account" value={chosen?.id ?? ''} />
			<input type="hidden" name="shown" value={JSON.stringify(plan.parts)} />
			{#if stop || problem}<p class="error" role="alert">{problem || stop}</p>{/if}
			<div class="ends">
				<button class="pill" disabled={busy || !chosen || Boolean(stop)}>{busy ? 'Starting' : chosen ? 'Post it' : 'Pick an account'}</button>
				<button class="text-btn" type="button" onclick={() => (asking = false)}>Not yet</button>
			</div>
		</form>
	{:else}
		<div class="go">
			<button class="pill-btn" type="button" onclick={() => (asking = true)}>
				<span>{going ? 'Finish posting' : publish?.status === 'failed' ? 'Try again' : `Post to ${name}`}</span>
				<span class="arr" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d={arrow} stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</button>
		</div>
	{/if}
{/if}

<style>
	.out { margin-top: 24px; }
	.go { display: flex; justify-content: center; margin-top: 24px; }
	.connect { margin-top: 24px; text-align: center; }
	.connect a { color: var(--ink); }
	fieldset { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; border: 0; }
	legend { margin-bottom: 8px; padding: 0; font-size: 13px; font-weight: 600; }
	fieldset label { position: relative; cursor: pointer; }
	fieldset input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
	fieldset span { display: flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; font-weight: 500; }
	fieldset input:checked + span { background: var(--ink); border-color: var(--ink); color: var(--bg); }
	fieldset input:focus-visible + span { outline: 3px solid var(--accent); outline-offset: 3px; }
	.ends { display: flex; align-items: center; gap: 16px; margin-top: 16px; }
	.track { height: 4px; margin-top: 16px; border-radius: 4px; overflow: hidden; background: var(--fill); }
	.track span { display: block; width: 30%; height: 100%; border-radius: inherit; background: var(--accent); animation: slide 1.4s ease-in-out infinite alternate; }
	@keyframes slide { to { transform: translateX(233%); } }
</style>
