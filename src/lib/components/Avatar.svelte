<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Back from './Back.svelte';
	import ShareIcon from './ShareIcon.svelte';
	import Shut from './Shut.svelte';
	import { ARTS, beltAsk, beltOf, BELTS, BLACK, cardId, type BeltView } from '$lib/learn/belt';
	import STAGES from '$lib/learn/stages.json';

	// The Avatar stands in front of his world, and the belt runs around it. The still picture is there with the page; the
	// moving one takes over when it is ready, and if it can't, the still one stays.
	// He moves with Reduce Motion on too: Baltha asked for that.
	// shortcut: one world and the beginner's look for every belt; each later look is made only once its card is won.
	// The still picture wears white until then too, whatever the belt.
	let { belt, name, full = $bindable(false) }: { belt: BeltView; name: string; /** On a phone the world takes the whole screen, and gives it back once the window has closed. */ full?: boolean } = $props();

	const WORLD = '/avatar/turkey';
	const art = $derived(ARTS[belt.now.art]);
	/** The belt in the middle of the row: the one you wear until you swipe. */
	let picked = $state<number | null>(null);
	const at = $derived(picked ?? belt.now.step);
	const own = $derived(at <= belt.now.step);
	const need = $derived(beltOf(belt.now.art * BLACK + at));
	/** Words on the belt's own colour: black up to green, then white. All above 4.5 to 1. */
	const onBelt = $derived(at < 4 ? '#000' : '#fff');
	const n = (value: number) => value.toLocaleString('en');
	const line = $derived(
		at === belt.now.step || at === belt.now.step + 1
			? beltAsk(belt)
			: own
				? `Won. You wear the ${belt.now.name.toLowerCase()} now.`
				: `Asks for ${n(need.xp)} XP and ${need.posts} posts${need.followers ? `, and ${n(need.followers)} followers` : ''}`
	);

	let scene: HTMLElement, spot: HTMLElement, row: HTMLElement, canvas: HTMLCanvasElement, sheet: HTMLDialogElement;
	let him = $state.raw<Awaited<ReturnType<typeof import('$lib/avatar3d').mountAvatar>> | null>(null);
	let lost = $state(false);
	let move = $state<string | null>(null);
	/** Standing inside the world, with the words out of the way. */
	let inside = $state(false);
	let rest = $state(0);
	let leave = $state<HTMLButtonElement>(), enter = $state<HTMLButtonElement>();
	const on = $derived(him && !lost);

	onMount(() => {
		let gone = false, floor = 0;
		const room = () => {
			if (!full) floor = spot.offsetTop + spot.offsetHeight;
			return { top: spot.offsetTop, foot: canvas.clientHeight - floor };
		};
		// iOS can take the drawing away from an app in the background. The still one fills in until it is back.
		canvas.addEventListener('webglcontextlost', () => { lost = true; if (inside) go(false); });
		canvas.addEventListener('webglcontextrestored', () => (lost = false));
		const wait = setTimeout(async () => {
			try {
				const { mountAvatar } = await import('$lib/avatar3d');
				if (gone) return;
				const made = await mountAvatar(canvas, WORLD, room, (name) => (move = name));
				if (gone) return made.stop();
				made.wear(BELTS[Math.min(at, belt.now.step)].color, true);
				made.start();
				him = made;
			} catch {
				// The still one stays.
			}
		}, 60);
		return () => {
			gone = true;
			clearTimeout(wait);
			clearTimeout(closing);
			clearTimeout(settling);
			him?.stop();
		};
	});

	// ---------------------------------------------- the belts you swipe
	let settling: ReturnType<typeof setTimeout>;
	const step = () => (row.children[1] as HTMLElement).offsetLeft - (row.children[0] as HTMLElement).offsetLeft;
	function wear(i: number) {
		picked = i;
		// Only the Avatars you have are shown. A belt not won yet is a closed window.
		if (i <= belt.now.step) him?.wear(BELTS[i].color);
	}
	function onscroll() {
		const i = Math.min(BELTS.length - 1, Math.max(0, Math.round(row.scrollLeft / step())));
		if (i === at) return;
		wear(i);
		clearTimeout(settling);
		settling = setTimeout(() => { if (i <= belt.now.step) him?.play('Ties his belt'); }, 350);
	}

	$effect(() => him?.hide(!own));

	// ---------------------------------------------- in and out of the world
	let closing: ReturnType<typeof setTimeout>;
	async function go(to: boolean) {
		clearTimeout(closing);
		if (to && !full && matchMedia('(max-width: 743px)').matches) {
			rest = scene.offsetHeight;
			scene.parentElement?.scrollIntoView({ block: 'start' });
			full = true;
		}
		inside = to;
		him?.open(to);
		// The words fade in first: a hidden button can't take the focus.
		if (!to) closing = setTimeout(() => { full = false; enter?.focus({ preventScroll: true }); }, 700);
		await tick();
		if (to) leave?.focus({ preventScroll: true });
	}

	// The menu under the full screen can't be reached while it is covered.
	$effect(() => {
		const menu = document.querySelector('.tabbar');
		menu?.toggleAttribute('inert', full);
		return () => menu?.removeAttribute('inert');
	});

	// ---------------------------------------------- share what you see, 1080 by 1920
	let file = $state.raw<File | null>(null);
	let shot = $state('');
	let said = $state('');
	const canShare = $derived.by(() => { try { return !!file && !!navigator.canShare?.({ files: [file] }); } catch { return false; } });
	async function picture() {
		const words = { belt: `${BELTS[at].name} belt`, stage: STAGES[belt.now.art][at][0].toLowerCase(), world: `World ${belt.now.art + 1} of ${ARTS.length}, ${art.from}, ${art.name.toLowerCase()}` };
		const look = getComputedStyle(scene), font = look.fontFamily, ink = look.color, page = getComputedStyle(document.body).backgroundColor;
		await Promise.all([document.fonts.load(`600 80px ${font}`), document.fonts.load(`400 80px ${font}`)]).catch(() => {});
		const drawn = him!.still(inside), out = document.createElement('canvas'), c = out.getContext('2d')!;
		out.width = 1080; out.height = 1920;
		c.fillStyle = page;
		c.fillRect(0, 0, 1080, 1920);
		c.drawImage(drawn, 0, 0);
		const y = inside ? -1138 : 0; // inside, the words go up into the sky, so his feet stay clear
		if (inside) {
			const sky = c.createLinearGradient(0, 0, 0, 720);
			sky.addColorStop(0, 'rgba(30,38,78,.78)'); sky.addColorStop(0.62, 'rgba(30,38,78,.5)'); sky.addColorStop(1, 'rgba(30,38,78,0)');
			c.fillStyle = sky;
			c.fillRect(0, 0, 1080, 720);
		}
		c.fillStyle = inside ? '#fff' : ink;
		// A long name gets smaller letters, never cut ones.
		const say = (text: string, down: number, weight: number, size: number, tight = 0) => {
			c.letterSpacing = `${tight}px`;
			do { c.font = `${weight} ${size}px ${font}`; size -= 2; } while (c.measureText(text).width > 912 && size > 24);
			c.fillText(text, 84, down + y);
		};
		say(words.belt, 1408, 600, 40);
		say(name, 1504, 600, 104, -4);
		say(words.stage, 1600, 400, 104, -4);
		say(words.world, 1668, 400, 40);
		shot = out.toDataURL('image/png'); // the content policy lets the page show data: pictures, not blob: ones
		const blob = await new Promise<Blob>((ok, no) => out.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), 'image/png'));
		return new File([blob], `${words.belt}-${art.from}.png`.toLowerCase().replaceAll(' ', '-'), { type: 'image/png' });
	}
	async function openShare() {
		said = shot = '';
		try { file = await picture(); } catch { file = null; shot = ''; said = 'The picture did not work. Close this and try again.'; }
		sheet.showModal();
	}
	async function send() {
		if (!file) return;
		said = '';
		try {
			if (canShare) return await navigator.share({ files: [file] });
			const a = document.createElement('a');
			a.href = shot; a.download = file.name;
			a.click();
			said = 'Saved to your downloads.';
		} catch (error) {
			if ((error as Error)?.name !== 'AbortError') said = 'Not saved. Hold the picture to save it.';
		}
	}
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && inside && !sheet.open) go(false); }} />

<div class="avatar">
	<div class="scene" class:is-shut={!own} class:is-inside={inside} class:is-full={full} style:--rest="{rest}px" style:--belt={BELTS[at].color} style:--on-belt={onBelt} bind:this={scene}>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_interactive_element_to_noninteractive_role -->
		<canvas bind:this={canvas} class:is-on={on} tabindex={on && own ? 0 : -1} aria-hidden={!own} role="img" aria-label="Your Avatar in {art.from}. Press Enter for a move, or the arrow keys to turn him."></canvas>
		<div class="top"><Back href="/today" label="Today" /></div>
		<div class="spot" bind:this={spot}><img class:is-over={on} src="{WORLD}-still.webp?v=2" alt="" width="800" height="905" />
			<div class="shut"><Shut /></div>
			<p class="move" class:is-on={move && own} aria-hidden="true">{move ?? ''}</p>
		</div>
		<div class="panel" inert={inside}>
			<div class="words" aria-live="polite">
				<p class="level">{BELTS[at].name} belt</p>
				<h1><span class="who">{name}</span> <span class="soft">{own ? STAGES[belt.now.art][at][0].toLowerCase() : 'still locked'}</span></h1>
				<p class="world">World {belt.now.art + 1} of {ARTS.length}, {art.from}, {art.name.toLowerCase()}</p>
			</div>
			<ol class="belts" aria-label="Swipe through the belts" bind:this={row} {onscroll} {@attach () => { row.scrollLeft = belt.now.step * step(); }}>
				{#each BELTS as b, i (b.name)}
					<li>
						<button class:is-here={i === at} aria-current={i === at ? 'true' : undefined} style:--c={b.color} onclick={() => row.scrollTo({ left: i * step(), behavior: 'smooth' })}>
							{#if i <= belt.now.step}
								<img src="/cards/{cardId({ art: belt.now.art, step: i })}-bg.webp" alt="" loading="lazy" /><img src="/cards/{cardId({ art: belt.now.art, step: i })}-char.webp" alt="" loading="lazy" />
							{:else}
								<svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 7V5.2a3.5 3.5 0 0 1 7 0V7M3.5 7h9v6h-9z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /></svg>
							{/if}
							<span class="visually-hidden">{b.name} belt{i > belt.now.step ? ', not won yet' : ''}</span>
						</button>
					</li>
				{/each}
			</ol>
			<div class="drawer">
				<p>{line}</p>
				{#if on && own}<button bind:this={enter} onclick={() => go(true)}>Step inside</button>{/if}
			</div>
		</div>

		{#if on}
			{#if own}<button class="share" onclick={openShare} aria-label="Share a picture of him"><ShareIcon size={28} /></button>{/if}
		{/if}
		{#if inside}<button class="leave" bind:this={leave} onclick={() => go(false)}>Step out</button>{/if}
	</div>
</div>

<dialog class="sheet" bind:this={sheet} aria-label="Share the picture" onclick={(e) => { if (e.target === sheet) sheet.close(); }}>
	{#if shot}<img src={shot} alt="Your Avatar in {art.from}, {BELTS[at].name} belt" />{/if}
	<p role="status">{said}</p>
	{#if shot}<button class="send" onclick={send}>{canShare ? 'Share picture' : 'Save picture'}</button>{/if}
	<button class="close" onclick={() => sheet.close()}>Close</button>
</dialog>

<style>
	/* A phone: from edge to edge, with the start of the page showing under it. */
	.avatar { display: flex; min-height: clamp(540px, calc(100svh - var(--tab-clear) - 48px), 800px); margin: calc(-16px - var(--sat)) calc(var(--pad) * -1) 0; }
	.scene { position: relative; display: flex; flex-direction: column; flex: 1; min-width: 0; overflow: hidden; background: var(--bg); }
	canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; touch-action: pan-y; cursor: grab; outline-offset: -4px; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
	canvas.is-on { opacity: 1; }
	/* The sky gets darker behind the buttons, so white words read on it. */
	.scene::after { content: ''; position: absolute; inset: 0 0 auto; height: calc(96px + var(--sat)); background: linear-gradient(rgba(36, 48, 92, 0.6), rgba(36, 48, 92, 0.24) 55%, transparent); opacity: 0; transition: opacity 300ms var(--ease); pointer-events: none; }
	.is-inside::after { opacity: 1; }
	.top { position: relative; z-index: 2; align-self: flex-start; padding: calc(16px + var(--sat)) var(--pad) 0; }
	.is-inside .top { visibility: hidden; }
	/* His head comes up between the two buttons at the top, so the window can be bigger. */
	.spot { position: relative; flex: 1 0 300px; height: 0; margin-top: -44px; pointer-events: none; }
	/* The still picture sits where the moving one is, to the pixel. */
	.spot img { display: block; width: 100%; height: 100%; object-fit: contain; }
	.spot img.is-over { visibility: hidden; }
	.shut { position: absolute; inset: 0; opacity: 0; }
	canvas, .spot img, .shut { transition: opacity 200ms var(--ease); }
	.is-shut :is(canvas, .spot img) { opacity: 0; pointer-events: none; }
	.is-shut .shut { opacity: 1; }
	/* On the line of the belt's name, clear of him. */
	.move { position: absolute; z-index: 2; right: var(--pad); bottom: -26px; padding: 5px 12px; border-radius: 99px; background: rgba(23, 21, 19, 0.9); color: #fff; font-size: 14px; font-weight: 500; white-space: nowrap; opacity: 0; transform: translateY(6px); transition: opacity 200ms var(--ease), transform 200ms var(--ease); }
	.is-inside .move { right: auto; left: 50%; top: 48px; bottom: auto; translate: -50%; }
	.move:empty { background: none; }
	.move.is-on { opacity: 1; transform: none; }

	.panel { position: relative; z-index: 1; transition: transform 300ms var(--ease), opacity 200ms var(--ease), visibility 300ms; }
	.is-inside .panel { opacity: 0; transform: translateY(40px); visibility: hidden; }
	.words { padding: 0 var(--pad); }
	.level { font-size: 14px; font-weight: 600; }
	h1 { margin-top: 2px; font-size: 32px; overflow-wrap: anywhere; }
	.who { font-weight: 600; }
	.world { margin-top: 6px; font-size: 14px; line-height: 1.35; color: var(--ink-soft); }

	/* The browser's own scrolling and snapping: it follows the finger and can be caught half way. */
	.belts { --w: 52px; display: flex; gap: 10px; margin-top: 10px; padding: 8px calc(50% - var(--w) / 2); overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; list-style: none; touch-action: pan-x pan-y; }
	.belts li { flex: none; width: var(--w); scroll-snap-align: center; }
	.belts button { position: relative; display: grid; place-items: center; width: 100%; height: 60px; padding: 0; border: 0; border-bottom: 5px solid var(--c); border-radius: 12px; overflow: hidden; background: var(--fill); color: var(--muted); transform: scale(0.84); transition: transform 160ms var(--ease), opacity 160ms var(--ease); touch-action: manipulation; }
	.belts button.is-here { transform: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ink); }
	.belts button:active { opacity: 0.7; }
	.belts img { position: absolute; left: 0; top: 0; width: 100%; height: auto; }

	/* Dark in both themes, like the one black card on every screen. */
	.drawer { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 68px; margin: 16px var(--pad) 8px; padding: 12px 12px 12px 20px; border-radius: 24px; background: #171513; color: #fff; font-size: 15px; line-height: 1.3; font-variant-numeric: tabular-nums; }
	:global([data-theme='dark']) .drawer { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12); } /* inside: the scene cuts off what sticks out */
	.drawer p { text-wrap: balance; }
	.drawer p:only-child { margin-right: 8px; }
	.drawer button, .leave, .send { flex: none; min-height: 44px; padding: 0 20px; border: 0; border-radius: 99px; background: #f0b840; color: #171513; font-weight: 600; white-space: nowrap; touch-action: manipulation; transition: transform 140ms var(--ease); }
	.drawer button { background: var(--belt); color: var(--on-belt); box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.28); } /* the black belt on the black drawer */
	.share { position: absolute; z-index: 2; right: calc(var(--pad) - 6px); top: calc(8px + var(--sat)); display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--fill); color: var(--ink); touch-action: manipulation; transition: transform 140ms var(--ease); }
	.share :global(svg) { color: inherit; }
	.is-inside .share { background: rgba(23, 21, 19, 0.6); color: #fff; }
	.leave { position: absolute; z-index: 2; left: var(--pad); top: calc(8px + var(--sat)); }
	:is(.drawer button, .leave, .send, .share, .close):active { transform: scale(0.97); }
	:is(button, canvas):focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }

	.sheet { width: min(360px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); padding: 16px; border: 0; border-radius: 28px; background: var(--card); color: var(--ink); transition: opacity 220ms var(--ease), transform 280ms var(--ease); }
	.sheet::backdrop { background: rgba(23, 21, 19, 0.6); }
	.sheet img { display: block; height: min(58dvh, 520px); max-width: 100%; aspect-ratio: 9 / 16; margin: 0 auto; border-radius: 16px; box-shadow: 0 0 0 1px var(--line); }
	.sheet p { min-height: 20px; margin: 12px 0 8px; font-size: 14px; line-height: 20px; text-align: center; color: var(--muted); }
	.sheet button { width: 100%; min-height: 48px; }
	.close { margin-top: 4px; border: 0; border-radius: 99px; background: none; font-weight: 600; transition: transform 140ms var(--ease); }
	@starting-style { .sheet[open] { opacity: 0; transform: translateY(16px) scale(0.97); } }

	/* A short phone: the whole "Step inside" container stays above the tab bar. */
	@media (max-width: 743px) and (max-height: 700px) {
		.spot { flex-basis: 270px; }
	}
	@media (max-width: 743px) {
		/* The words keep their place while the scene grows to the whole screen. */
		.scene.is-full { position: fixed; inset: 0; height: 100dvh; padding-bottom: calc(100dvh - var(--rest)); }
	}
	@media (min-width: 744px) {
		.avatar { min-height: clamp(560px, calc(100dvh - 56px), 900px); margin: 0; }
		.scene { border-radius: 28px; }
		.top { padding-top: 0; padding-left: 0; }
		.is-inside .top { visibility: hidden; }
		.drawer { margin-inline: 0; }
		.words { padding: 0; }
		.move { right: 0; }
		.share { top: 0; right: 0; }
		.is-inside .share { top: 16px; right: 16px; }
		.leave { top: 16px; left: 16px; }
	}
	@media (min-width: 820px) { .avatar { position: sticky; top: 0; } }
</style>
