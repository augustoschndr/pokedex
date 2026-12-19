<script lang="ts">
	import { goto } from '$app/navigation';
	import Art from '$lib/components/Art.svelte';
	import { createPasskey } from '$lib/passkey';

	let { data, form } = $props();
	let error = $state('');
	let busy = $state(false);

	async function passkey() {
		error = '';
		busy = true;
		try {
			const next = await createPasskey();
			await goto(next);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Passkey was not created. Try again';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Pokedex</title></svelte:head>

<section class="step">
	{#if data.step === 'welcome'}
		<div class="step-main">
			<p class="kicker">Pokedex</p>
			<h1 class="title-light">Make it, post it, <em class="serif">earn it</em></h1>
			<p class="lede">Your story and your business, turned into posts. One thing to do each day.</p>
			<Art name="welcome" />
			<ol class="intro-steps">
				<li><b>Today</b><span>The one thing to do, and how to prepare</span></li>
				<li><b>Learn</b><span>Steal the move, write your version, step by step</span></li>
				<li><b>Post</b><span>XP, a streak, and a week that adds up</span></li>
			</ol>
		</div>
		<div class="step-footer">
			<a class="pill-btn" href="/setup?step=code">Get started <span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></a>
		</div>
	{:else if data.step === 'code'}
		<form method="POST" action="?/code" class="step-main">
			<p class="kicker">First</p>
			<h1>Enter the setup code</h1>
			<p class="lede">{data.hasPasskey ? 'Get it on a device where you are signed in: Settings, Another device.' : 'It is printed once in the server log when Pokedex starts.'}</p>
			<label class="sr" for="code" style="position:absolute;width:1px;height:1px;overflow:hidden">Setup code</label>
			<input
				id="code"
				name="code"
				class="field"
				style="margin-top: 24px"
				autocomplete="one-time-code"
				autocapitalize="characters"
				spellcheck="false"
				inputmode="text"
				maxlength="11"
				required
			/>
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			<div class="step-footer" style="margin-top: auto">
				<a class="text-btn" href="/setup">Back</a>
				<button class="pill-btn" type="submit">Next <span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span></button>
			</div>
		</form>
	{:else}
		<div class="step-main">
			<p class="kicker">{data.hasPasskey ? 'Another device' : 'Only you'}</p>
			<h1>{data.hasPasskey ? 'Add a passkey' : 'Create your passkey'}</h1>
			<p class="lede">Touch ID confirms it is you. The passkey stays on this device.</p>
			<Art name="passkey" />
			{#if error}<p class="error" role="alert">{error}</p>{/if}
		</div>
		<div class="step-footer">
			<a class="text-btn" href="/setup?step=code">Back</a>
			<button class="pill-btn" type="button" disabled={busy} onclick={passkey}>
				{busy ? 'Waiting' : 'Create passkey'} <span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
			</button>
		</div>
	{/if}
</section>
