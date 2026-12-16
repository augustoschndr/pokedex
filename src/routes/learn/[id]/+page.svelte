<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { assemble, findLesson, graded, lessonXp, slotsOf, type Step } from '$lib/learn/course';
	import { scriptReader } from '$lib/script-reader';
	import { seededShuffle, TONES } from '$lib/learn/tones';

	let { data } = $props();

	const found = $derived(findLesson(data.id));
	const lesson = $derived(found!.lesson);
	const tone = $derived(TONES[found!.unit.tone]);
	const steps = $derived(lesson.steps);

	let index = $state(0);
	let right = $state(0);
	let checked = $state<null | { ok: boolean; title: string; body: string }>(null);
	let finished = $state(false);
	let sending = $state(false);

	// Per-step answer state, reset on every step.
	let picked = $state<number | null>(null);
	// What you write survives across steps and lands in the finished piece. Prefilled from your last run.
	// svelte-ignore state_referenced_locally
	let answers = $state<Record<string, string>>({ ...data.drafts });
	let copied = $state(false);
	let saveError = $state(false);
	let order = $state<string[]>([]);
	let matched = $state<string[]>([]);
	let left = $state<string | null>(null);
	let wrongTap = $state<string | null>(null);
	let slipped = $state(false);

	const step = $derived<Step>(steps[index]);
	const gradedCount = $derived(steps.filter(graded).length);
	const pct = $derived(((index + (checked || finished ? 1 : 0)) / steps.length) * 100);
	const xp = $derived(lessonXp(lesson, right));

	const bank = $derived(step.kind === 'order' ? seededShuffle(step.items, `${lesson.id}:${index}`) : []);
	const rights = $derived(
		step.kind === 'match' ? seededShuffle(step.pairs.map((p) => p[1]), `${lesson.id}:${index}:r`) : []
	);
	const options = $derived(
		step.kind === 'choice' ? seededShuffle(step.options.map((text, i) => ({ text, i })), `${lesson.id}:${index}:o`) : []
	);

	const ready = $derived.by(() => {
		if (step.kind === 'choice') return picked !== null;
		if (step.kind === 'order') return order.length === step.items.length;
		if (step.kind === 'write') return (answers[step.slot] ?? '').trim().length > 0;
		if (step.kind === 'match') return matched.length === step.pairs.length;
		return true;
	});

	function reset() {
		picked = null;
		copied = false;
		order = [];
		matched = [];
		left = null;
		wrongTap = null;
		slipped = false;
		checked = null;
	}

	function check() {
		if (!ready) return;
		const s = step;
		if (s.kind === 'learn' || s.kind === 'mission' || s.kind === 'ship') return next();
		if (s.kind === 'choice') {
			const ok = picked === s.answer;
			if (ok) right++;
			checked = { ok, title: ok ? 'Nice.' : `Answer: ${s.options[s.answer]}`, body: s.why };
		} else if (s.kind === 'order') {
			const ok = order.every((item, i) => item === s.items[i]);
			if (ok) right++;
			checked = { ok, title: ok ? 'In order.' : 'The order is:', body: ok ? '' : s.items.join(' → ') };
		} else if (s.kind === 'match') {
			if (!slipped) right++;
			checked = { ok: !slipped, title: slipped ? 'All matched, with a slip.' : 'All matched.', body: '' };
		} else if (s.kind === 'write') {
			void saveDraft(s.slot, answers[s.slot]);
			const same = answers[s.slot].trim() === s.example.trim();
			checked = { ok: true, title: 'In your piece.', body: same ? '' : `Another way to say it: ${s.example}` };
		}
	}

	function next() {
		if (index + 1 >= steps.length) {
			finished = true;
			checked = null;
			return;
		}
		index++;
		reset();
	}

	function tapLeft(term: string) {
		if (matched.includes(term)) return;
		left = left === term ? null : term;
	}

	function tapRight(value: string) {
		if (step.kind !== 'match' || !left) return;
		const pair = step.pairs.find((p) => p[0] === left);
		if (pair && pair[1] === value) {
			matched = [...matched, left];
			left = null;
		} else {
			slipped = true;
			wrongTap = value;
			setTimeout(() => (wrongTap = null), 450);
		}
	}

	function isMatchedRight(value: string) {
		return step.kind === 'match' && step.pairs.some((p) => p[1] === value && matched.includes(p[0]));
	}

	const piece = $derived(assemble(lesson, answers));

	/** Every Save goes to the server right away, so leaving midway loses nothing. */
	async function saveDraft(slot: string, text: string) {
		const body = new FormData();
		body.set('slot', slot);
		body.set('text', text);
		try {
			const res = await fetch('?/draft', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
			saveError = deserialize(await res.text()).type !== 'success';
		} catch {
			saveError = true;
		}
	}

	async function copy() {
		try {
			await navigator.clipboard.writeText(piece);
			copied = true;
		} catch {
			copied = false;
		}
	}

	function onKey(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.target instanceof HTMLTextAreaElement || finished) return;
		if (checked) next();
		else if (ready) check();
	}
</script>

<svelte:window onkeydown={onKey} />
<svelte:head><title>{lesson.title} · Learn · Pokedex</title></svelte:head>

<div class="player" style:--tone={tone.fill} style:--tone-edge={tone.edge} style:--tone-tint={tone.tint}>
	<header class="bar">
		<a class="close" href="/learn" aria-label="Close lesson">
			<svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
				<path d="M5 5l12 12M17 5 5 17" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
			</svg>
		</a>
		<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(pct)} aria-label="Lesson progress">
			<span style:width="{pct}%"></span>
		</div>
	</header>

	{#if finished}
		<section class="body done">
			<p class="kicker">{found!.unit.title}</p>
			<h1>Post ready</h1>
			<div class="tiles">
				<div class="tile">
					<p class="tile-label">XP</p>
					<p class="tile-num">+{xp}</p>
				</div>
				<div class="tile">
					<p class="tile-label">First try</p>
					<p class="tile-num">{gradedCount ? Math.round((right / gradedCount) * 100) : 100}%</p>
				</div>
			</div>
			<p class="lede">Your draft is saved. Post it for real and mark it in the Content bank for <strong>+50 XP</strong>.</p>
		</section>
		<footer class="foot">
			<form
				method="POST"
				action="?/complete"
				use:enhance={() => {
					sending = true;
					return async ({ update }) => {
						await update();
						sending = false;
					};
				}}
			>
				<input type="hidden" name="right" value={right} />
				{#each slotsOf(lesson) as slot}
					<input type="hidden" name="slot_{slot}" value={answers[slot] ?? ''} />
				{/each}
				<button class="press" disabled={sending}>{sending ? 'Saving…' : 'Continue'}</button>
			</form>
		</footer>
	{:else}
		{#key index}
			<section class="body">
				{#if step.kind === 'learn'}
					<h1>{step.title}</h1>
					<p class="lede prose">{step.body}</p>
					{#if step.points}
						<ul class="points-list">
							{#each step.points as point}<li>{point}</li>{/each}
						</ul>
					{/if}
				{:else if step.kind === 'choice'}
					<h1 class="q">{step.prompt}</h1>
					<div class="choices" role="radiogroup" aria-label={step.prompt}>
						{#each options as option (option.i)}
							<button
								class="tilekey"
								role="radio"
								aria-checked={picked === option.i}
								class:is-picked={picked === option.i}
								class:is-right={checked && option.i === step.answer}
								class:is-wrong={checked && !checked.ok && picked === option.i}
								disabled={Boolean(checked)}
								onclick={() => (picked = option.i)}>{option.text}</button
							>
						{/each}
					</div>
				{:else if step.kind === 'match'}
					<h1 class="q">{step.prompt}</h1>
					<div class="match">
						<div class="col">
							{#each step.pairs as pair (pair[0])}
								<button
									class="tilekey"
									class:is-picked={left === pair[0]}
									class:is-gone={matched.includes(pair[0])}
									disabled={matched.includes(pair[0]) || Boolean(checked)}
									onclick={() => tapLeft(pair[0])}>{pair[0]}</button
								>
							{/each}
						</div>
						<div class="col">
							{#each rights as value (value)}
								<button
									class="tilekey"
									class:is-gone={isMatchedRight(value)}
									class:is-shake={wrongTap === value}
									disabled={isMatchedRight(value) || Boolean(checked)}
									onclick={() => tapRight(value)}>{value}</button
								>
							{/each}
						</div>
					</div>
				{:else if step.kind === 'order'}
					<h1 class="q">{step.prompt}</h1>
					<ol class="slots" aria-label="Your order">
						{#each order as item, i (item)}
							<li>
								<button class="tilekey is-placed" disabled={Boolean(checked)} onclick={() => (order = order.filter((o) => o !== item))}>
									<span class="n">{i + 1}</span>{item}
								</button>
							</li>
						{/each}
						{#each Array(Math.max(0, step.items.length - order.length)) as _, i}
							<li class="slot" aria-hidden="true"><span class="n">{order.length + i + 1}</span></li>
						{/each}
					</ol>
					<div class="bank">
						{#each bank as item (item)}
							<button class="tilekey" class:is-gone={order.includes(item)} disabled={order.includes(item) || Boolean(checked)} onclick={() => (order = [...order, item])}>{item}</button>
						{/each}
					</div>
				{:else if step.kind === 'write'}
					<h1 class="q">{step.prompt}</h1>
					<p class="small muted" style="margin-top: 8px">{step.hint}</p>
					<label class="visually-hidden" for="write">Your answer</label>
					<textarea id="write" class="write" rows="5" bind:value={answers[step.slot]} readonly={Boolean(checked)} placeholder="Type it the way you would say it"></textarea>
					{#if !checked && !(answers[step.slot] ?? '').trim()}
						<button class="text-btn use" onclick={() => (answers[step.slot] = step.example)}>Start from an example</button>
					{/if}
				{:else if step.kind === 'ship'}
					<h1 class="q">Your piece is ready</h1>
					<p class="small muted" style="margin-top: 6px">{lesson.format} · modeled on {lesson.model}</p>
					<pre class="piece">{piece}</pre>
					<div class="piece-actions">
						<button class="tilekey act" onclick={() => scriptReader.set({ title: lesson.title, text: piece })}>Teleprompter</button>
						<button class="tilekey act" onclick={copy}>{copied ? 'Copied' : 'Copy'}</button>
					</div>
				{:else if step.kind === 'mission'}
					<p class="kicker">Mission</p>
					<div class="mission">
						<h1>{step.title}</h1>
						<p class="lede prose">{step.body}</p>
					</div>
					<p class="small muted" style="margin-top: 12px">Do it this week. It stays here when you replay the lesson.</p>
				{/if}
			</section>
		{/key}

		<footer class="foot" class:is-ok={checked?.ok} class:is-no={checked && !checked.ok}>
			{#if checked}
				<div class="verdict" role="status">
					<p class="verdict-title">{checked.title}</p>
					{#if checked.body}<p class="verdict-body">{checked.body}</p>{/if}
				</div>
				{#if saveError}<p class="small" style="color: var(--danger); margin-bottom: 8px">Not saved yet. It will save again when you finish.</p>{/if}
				<button class="press" onclick={next}>Continue</button>
			{:else}
				<button class="press" disabled={!ready} onclick={check}>
					{step.kind === 'learn' ? 'Got it' : step.kind === 'mission' ? 'I’ll do it' : step.kind === 'ship' ? 'Keep it' : step.kind === 'write' ? 'Save' : 'Check'}
				</button>
			{/if}
		</footer>
	{/if}
</div>

<style>
	.player {
		position: fixed;
		inset: 0;
		display: flex;
		flex-direction: column;
		background: var(--bg);
		padding-top: var(--sat);
	}
	.bar { display: flex; align-items: center; gap: 14px; padding: 14px var(--pad) 6px; }
	.close { display: grid; place-items: center; width: 40px; height: 40px; margin-left: -8px; color: var(--muted); border-radius: 12px; }
	.close:active { background: var(--fill); }
	.progress { flex: 1; height: 14px; border-radius: 999px; background: var(--fill); overflow: hidden; }
	.progress span { display: block; height: 100%; border-radius: inherit; background: var(--tone); transition: width 360ms var(--ease); }

	.body { flex: 1; overflow-y: auto; padding: 18px var(--pad) 24px; animation: enter 260ms var(--ease) both; }
	@keyframes enter { from { opacity: 0; transform: translateX(14px); } }
	.body h1 { font-size: 26px; line-height: 1.15; margin-top: 2px; }
	.body h1.q { font-size: 22px; line-height: 1.25; }
	.prose { margin-top: 12px; }
	.points-list { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-top: 18px; }
	.points-list li { padding: 12px 14px; border-radius: 14px; background: var(--card); border: 1px solid var(--line); line-height: 1.4; font-size: 15px; }

	.tilekey {
		display: block;
		width: 100%;
		text-align: left;
		padding: 13px 14px;
		border-radius: 14px;
		background: var(--card);
		border: 2px solid var(--line);
		border-bottom-width: 4px;
		line-height: 1.3;
		font-size: 15px;
		font-weight: 500;
		transition: transform 100ms var(--ease), border-color 140ms var(--ease), opacity 200ms var(--ease);
		touch-action: manipulation;
	}
	.tilekey:active:not(:disabled) { transform: translateY(2px); border-bottom-width: 2px; margin-bottom: 2px; }
	.tilekey:focus-visible { outline: 3px solid var(--tone); outline-offset: 2px; }
	.tilekey.is-picked { border-color: var(--tone); background: var(--tone-tint); }
	.tilekey.is-right { border-color: var(--ok); background: color-mix(in srgb, var(--ok) 12%, var(--card)); }
	.tilekey.is-wrong { border-color: var(--danger); background: color-mix(in srgb, var(--danger) 10%, var(--card)); }
	.tilekey.is-gone { opacity: 0.32; }
	.tilekey:disabled { cursor: default; color: inherit; }
	.tilekey.is-shake { border-color: var(--danger); animation: shake 380ms var(--ease); }
	@keyframes shake { 20%, 60% { transform: translateX(-5px); } 40%, 80% { transform: translateX(5px); } }

	.choices { display: flex; flex-direction: column; gap: 10px; margin-top: 20px; }
	.match { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 20px; }
	.col { display: flex; flex-direction: column; gap: 10px; }
	.match .tilekey { text-align: center; min-height: 64px; font-size: 14px; }

	.slots { list-style: none; display: flex; flex-direction: column; gap: 8px; margin-top: 20px; }
	.slot { display: flex; align-items: center; min-height: 50px; padding: 0 14px; border-radius: 14px; border: 2px dashed var(--line); color: var(--muted); }
	.n { display: inline-grid; place-items: center; width: 22px; height: 22px; margin-right: 10px; border-radius: 50%; background: var(--fill); font-size: 12px; font-weight: 700; vertical-align: 1px; }
	.is-placed { border-color: var(--tone); }
	.bank { display: flex; flex-direction: column; gap: 8px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--line-soft); }

	.write { width: 100%; margin-top: 16px; padding: 14px; border-radius: 14px; border: 2px solid var(--line); background: var(--card); resize: none; font-size: 16px; line-height: 1.45; }
	.write:focus { outline: none; border-color: var(--tone); }
	.use { margin-top: 10px; color: var(--tone); font-weight: 600; }
	.piece {
		margin: 16px 0 0;
		padding: 16px;
		border-radius: var(--radius-card);
		background: var(--card);
		border: 2px solid var(--tone);
		font-family: var(--font);
		font-size: 15px;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.piece-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
	.act { text-align: center; font-weight: 600; }
	.mission { margin-top: 8px; padding: 18px; border-radius: var(--radius-card); background: var(--tone-tint); border: 2px solid var(--tone); }

	.done { text-align: center; padding-top: 56px; }
	.done h1 { font-size: 32px; color: var(--tone); }
	.done .lede { text-wrap: balance; }
	.tiles { display: flex; gap: 12px; justify-content: center; margin: 28px 0 22px; }
	.tile { width: 132px; border-radius: 16px; border: 2px solid var(--tone); overflow: hidden; }
	.tile-label { padding: 6px; background: var(--tone); color: #fff; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
	.tile-num { padding: 14px 6px 16px; font-family: var(--display); font-size: 28px; font-weight: 600; font-variant-numeric: tabular-nums; }

	.foot { padding: 14px var(--pad) calc(16px + var(--sab)); border-top: 1px solid var(--line-soft); transition: background-color 180ms var(--ease); }
	.foot.is-ok { background: color-mix(in srgb, var(--ok) 12%, var(--bg)); border-top-color: transparent; }
	.foot.is-no { background: color-mix(in srgb, var(--danger) 10%, var(--bg)); border-top-color: transparent; }
	.verdict { margin-bottom: 12px; animation: rise 220ms var(--ease) both; }
	@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
	.verdict-title { font-weight: 700; font-size: 18px; }
	.is-ok .verdict-title { color: var(--ok); }
	.is-no .verdict-title { color: var(--danger); }
	.verdict-body { margin-top: 4px; font-size: 15px; line-height: 1.4; color: var(--ink-soft); }

	.press {
		width: 100%;
		height: 52px;
		border: 0;
		border-radius: 16px;
		background: var(--tone);
		border-bottom: 4px solid var(--tone-edge);
		color: #fff;
		font-weight: 700;
		font-size: 16px;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		transition: transform 100ms var(--ease);
	}
	.is-ok .press, .is-no .press { color: var(--bg); }
	.is-ok .press { background: var(--ok); border-bottom-color: color-mix(in srgb, var(--ok) 70%, #000); }
	.is-no .press { background: var(--danger); border-bottom-color: color-mix(in srgb, var(--danger) 70%, #000); }
	.press:active:not(:disabled) { transform: translateY(3px); border-bottom-width: 1px; }
	.press:disabled { background: var(--fill); border-bottom-color: var(--line); color: var(--muted); cursor: default; }

	@media (prefers-reduced-motion: reduce) {
		.body, .verdict, .tilekey.is-shake { animation: none; }
		.progress span, .tilekey, .press, .foot { transition: none; }
	}
</style>
