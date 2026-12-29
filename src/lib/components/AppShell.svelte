<script lang="ts">
	import { afterNavigate, goto, invalidateAll, onNavigate } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import LearnPage from '../../routes/learn/+page.svelte';
	import RoadmapPage from '../../routes/roadmap/+page.svelte';
	import TodayPage from '../../routes/today/+page.svelte';
	import WeekPage from '../../routes/week/+page.svelte';
	import YouPage from '../../routes/you/+page.svelte';
	import {
		aimedVelocity,
		commitDirection,
		follow,
		isTab,
		sectionTab,
		stepSpring,
		TAB_HREFS,
		tabIndex,
		tabRoot,
		type TabHref
	} from '$lib/tabs';
	import { ARTS, beltAsk, beltOf, BLACK, cardId } from '$lib/learn/belt';
	import { markedTab } from '$lib/trail';
	import CardArt from './CardArt.svelte';
	import TabBar from './TabBar.svelte';
	import Won from './Won.svelte';

	let {
		path,
		pending = 0,
		tabs,
		children
	}: {
		path: string;
		pending?: number;
		tabs: import('$lib/server/tabs').TabsData;
		children: import('svelte').Snippet;
	} = $props();

	const titles: Record<TabHref, string> = {
		'/today': 'Today',
		'/week': 'Week',
		'/you': 'Tasks',
		'/roadmap': 'Posts',
		'/learn': 'Learn'
	};

	let shell = $state<HTMLDivElement | null>(null);
	let parked = $state<number | null>(null);
	let offset = $state(0);
	let dragging = $state(false);
	let animating = $state(false);
	let pathNow = $state('');
	// Where a tap or swipe is going: the bar marks it at once, not after the slide.
	let heading = $state<TabHref | null>(null);

	const shown = $derived(parked ?? Math.max(0, tabIndex(path)));
	const onTab = $derived(isTab(path));
	const moving = $derived(dragging || animating);
	// A page keeps the mark on the tab you opened it from. Known only in the browser, so the first paint uses the page's own tab.
	let marked = $state<string | null>(null);
	const barPath = $derived(heading ?? (onTab ? (TAB_HREFS[shown] ?? path) : (marked ?? tabRoot(path) ?? path)));
	/** How a page arrives: forward from the right, back from the left, and still between the views of one tab. */
	let move = $state<'in' | 'back' | null>(null);
	onNavigate((navigation) => {
		const from = navigation.from?.url.pathname ?? '';
		const to = navigation.to?.url.pathname ?? '';
		if (from === to) return;
		move = sectionTab(from) && sectionTab(to) ? null : navigation.type === 'popstate' && (navigation.delta ?? 0) < 0 ? 'back' : 'in';
	});
	afterNavigate(() => {
		marked = markedTab(path);
	});
	const title = $derived(isTab(path) ? titles[path] : '');

	// A new belt is announced once, on the first tab you open after earning it.
	let bowed = $state(0);
	const belt = $derived(tabs.side.belt);
	const seen = $derived(Math.max(tabs.side.beltSeen, bowed));
	/** Work saved up while waiting for followers can carry you past a black belt in one go. The black belt still gets the moment. */
	const lastBlack = $derived(Math.floor(belt.now.rank / BLACK) * BLACK);
	const won = $derived(lastBlack > seen ? beltOf(lastBlack) : belt.now);
	const art = $derived(ARTS[won.art]);
	async function bow() {
		bowed = belt.now.rank;
		await fetch('/api/v1/me/belt', { method: 'POST' }).catch(() => undefined);
		await invalidateAll();
	}

	$effect(() => {
		pathNow = path;
		// Arrived, or went somewhere else instead: either way the mark follows the page again.
		heading = null;
	});

	$effect(() => {
		if (parked !== null && tabIndex(path) === parked) parked = null;
	});

	function reduced() {
		return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function runSpring(target: number, velocity: number) {
		return new Promise<void>((resolve) => {
			let speed = velocity;
			let last = performance.now();
			const started = last;
			const frame = (now: number) => {
				if (now - started > 900) {
					offset = target;
					resolve();
					return;
				}
				const step = stepSpring(offset, target, speed, Math.min(0.032, (now - last) / 1000));
				last = now;
				offset = step.offset;
				speed = step.velocity;
				if (step.settled) resolve();
				else requestAnimationFrame(frame);
			};
			requestAnimationFrame(frame);
		});
	}

	/** One pane's width: the stage, which is narrower than the shell once the tabs sit in a sidebar. */
	function paneWidth() {
		return shell?.querySelector('.stage')?.clientWidth || window.innerWidth;
	}

	async function go(href: string, tail = '') {
		// goto also resolves when another navigation replaced this one, so check where we are.
		await goto(href + tail, { noScroll: true, keepFocus: true, invalidateAll: false });
		await tick();
		if (heading === href && path !== href) heading = null;
	}

	async function settle(target: number, velocity: number, href: TabHref | null, tail = '') {
		if (href) heading = href;
		if (href && reduced()) {
			parked = TAB_HREFS.indexOf(href);
			offset = 0;
			dragging = false;
			animating = false;
			try {
				await go(href, tail);
			} catch {
				parked = null;
				heading = null;
				offset = 0;
			}
			return;
		}
		animating = true;
		dragging = false;
		if (reduced()) offset = target;
		else await runSpring(target, velocity);
		if (!href) {
			offset = 0;
			animating = false;
			return;
		}
		parked = TAB_HREFS.indexOf(href);
		offset = 0;
		animating = false;
		try {
			await go(href, tail);
		} catch {
			parked = null;
			heading = null;
			offset = 0;
		}
	}

	async function travelTo(href: string, tail: string) {
		if (animating || href === pathNow) return;
		if (!isTab(pathNow) || !isTab(href) || !shell) {
			await go(href, tail);
			return;
		}
		const from = TAB_HREFS.indexOf(pathNow);
		const to = TAB_HREFS.indexOf(href);
		const width = paneWidth();
		await settle((from - to) * width, 0, href, tail);
	}

	// The window bar (and Android's status bar) takes the colour behind the tabs, whatever the theme or width.
	onMount(() => {
		const meta = document.querySelector('meta[name="theme-color"]');
		const paint = (from: Element = shell ?? document.documentElement) => meta?.setAttribute('content', getComputedStyle(from).backgroundColor);
		const wide = window.matchMedia('(min-width: 744px)');
		// The theme code sets the meta itself, then this runs and has the last word.
		const themed = new MutationObserver(() => paint());
		themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
		const onWide = () => paint();
		wide.addEventListener('change', onWide);
		paint();
		return () => {
			themed.disconnect();
			wide.removeEventListener('change', onWide);
			paint(document.documentElement);
		};
	});

	onMount(() => {
		const node = shell;
		if (!node) return;

		let pointerId = -1;
		let startX = 0;
		let startY = 0;
		let lastX = 0;
		let lastT = 0;
		let velocity = 0;
		let rawX = 0;
		let locked: 'x' | 'y' | null = null;
		let active = false;
		let suppressClick = false;
		let edgeBack = false;
		let queued = 0;

		const skipTarget = (target: EventTarget | null) =>
			target instanceof Element &&
			Boolean(target.closest('input, textarea, select, button, .check, [contenteditable="true"], .tabbar'));

		function onDown(event: PointerEvent) {
			if (animating || event.button !== 0 || skipTarget(event.target)) return;
			pointerId = event.pointerId;
			startX = lastX = event.clientX;
			startY = event.clientY;
			lastT = performance.now();
			velocity = 0;
			rawX = 0;
			locked = null;
			active = true;
			edgeBack = false;
		}

		function paint(next: number) {
			rawX = next;
			if (queued) return;
			queued = requestAnimationFrame(() => {
				queued = 0;
				const width = paneWidth();
				const index = TAB_HREFS.indexOf(pathNow as TabHref);
				offset = follow(rawX, width, index <= 0, index === TAB_HREFS.length - 1);
			});
		}

		function onMove(event: PointerEvent) {
			if (!node || !active || event.pointerId !== pointerId) return;
			const dx = event.clientX - startX;
			const dy = event.clientY - startY;
			if (!locked) {
				if (Math.hypot(dx, dy) < 10) return;
				locked = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
				if (locked === 'y') {
					active = false;
					return;
				}
				if (!isTab(pathNow)) {
					if (startX <= 32 && dx >= 72) edgeBack = true;
					return;
				}
				node.setPointerCapture(event.pointerId);
				dragging = true;
			}
			if (!isTab(pathNow)) {
				if (startX <= 32 && dx >= 72) edgeBack = true;
				return;
			}
			if (locked !== 'x') return;
			event.preventDefault();
			const now = performance.now();
			const dt = now - lastT;
			if (dt > 0) velocity = (event.clientX - lastX) / dt;
			lastX = event.clientX;
			lastT = now;
			paint(dx);
		}

		async function finish(event: PointerEvent, cancel: boolean) {
			if (!node || !active || event.pointerId !== pointerId) return;
			const wasX = locked === 'x';
			const goBack = edgeBack && !cancel;
			active = false;
			locked = null;
			edgeBack = false;
			if (queued) {
				cancelAnimationFrame(queued);
				queued = 0;
				const width = paneWidth();
				const index = TAB_HREFS.indexOf(pathNow as TabHref);
				offset = follow(rawX, width, index <= 0, index === TAB_HREFS.length - 1);
			}
			if (goBack) {
				dragging = false;
				history.back();
				return;
			}
			if (!wasX || !isTab(pathNow)) {
				dragging = false;
				return;
			}
			suppressClick = true;
			window.setTimeout(() => {
				suppressClick = false;
			}, 400);
			const width = paneWidth();
			const dir = cancel ? 0 : commitDirection(rawX, width, velocity);
			const href = dir === 0 ? null : (TAB_HREFS[TAB_HREFS.indexOf(pathNow) + dir] ?? null);
			const target = href ? (dir === 1 ? -width : width) : 0;
			await settle(target, aimedVelocity(offset, target, velocity), href);
		}

		function onClickCapture(event: Event) {
			if (!suppressClick) return;
			suppressClick = false;
			event.preventDefault();
			event.stopPropagation();
		}

		function onLinkClick(event: MouseEvent) {
			if (
				event.defaultPrevented ||
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}
			const anchor = event.target instanceof Element ? event.target.closest('a') : null;
			if (!anchor || anchor.target || anchor.hasAttribute('download')) return;
			const url = new URL(anchor.href, location.origin);
			if (url.origin !== location.origin) return;
			if (!isTab(url.pathname) || !isTab(pathNow)) return;
			if (url.pathname === pathNow) {
				// The tab you are on takes you back to its top.
				if (!anchor.closest('.tabbar') || url.search !== location.search) return;
				event.preventDefault();
				node?.querySelector('.pager > .pane.is-active')?.scrollTo({ top: 0, behavior: 'smooth' });
				return;
			}
			event.preventDefault();
			void travelTo(url.pathname, url.search + url.hash);
		}

		function onEdge(event: TouchEvent) {
			const touch = event.touches[0];
			if (!touch || touch.clientX > 28) return;
			if (event.target instanceof Element && event.target.closest('a, button, input, textarea, select')) return;
			event.preventDefault();
		}

		const onUp = (event: PointerEvent) => void finish(event, false);
		const onCancel = (event: PointerEvent) => void finish(event, true);
		node.addEventListener('pointerdown', onDown);
		node.addEventListener('pointermove', onMove, { passive: false });
		node.addEventListener('pointerup', onUp);
		node.addEventListener('pointercancel', onCancel);
		node.addEventListener('click', onClickCapture, true);
		node.addEventListener('click', onLinkClick);
		node.addEventListener('touchstart', onEdge, { passive: false });

		return () => {
			node.removeEventListener('pointerdown', onDown);
			node.removeEventListener('pointermove', onMove);
			node.removeEventListener('pointerup', onUp);
			node.removeEventListener('pointercancel', onCancel);
			node.removeEventListener('click', onClickCapture, true);
			node.removeEventListener('click', onLinkClick);
			node.removeEventListener('touchstart', onEdge);
			if (queued) cancelAnimationFrame(queued);
		};
	});
</script>

<svelte:head>
	{#if title}<title>{title} · Pokedex</title>{/if}
</svelte:head>

<div class="app-shell" class:is-quiet={path === '/learn/journal'} bind:this={shell}>
	<div class="stage" data-move={move}>
		<div
			class="pager"
			class:is-moving={moving}
			class:is-covered={!onTab}
			style:transform="translate3d(calc({shown} * -100% + {offset}px), 0, 0)"
			inert={!onTab}
			aria-hidden={!onTab}
		>
			{#each TAB_HREFS as href, i (href)}
				<div
					class="pane"
					class:is-active={onTab && i === shown}
					inert={onTab ? i !== shown && !moving : true}
					aria-hidden={onTab ? i !== shown && !moving : true}
				>
					{#if href === '/learn'}
						<LearnPage data={tabs.learn as never} />
					{:else if href === '/today'}
						<TodayPage data={tabs.today as never} />
					{:else if href === '/week'}
						<WeekPage data={tabs.week as never} />
					{:else if href === '/you'}
						<YouPage data={tabs.you as never} />
					{:else}
						<RoadmapPage data={tabs.roadmap as never} />
					{/if}
				</div>
			{/each}
		</div>
		{#if !onTab}
			<!-- A new pane for each page, so it opens at the top. The layout's snapshot brings the place back on Back. -->
			{#key path}
				<div class="pane is-active detail">
					{@render children()}
				</div>
			{/key}
		{/if}
	</div>
	<TabBar path={barPath} pending={pending} side={tabs.side} />
</div>
{#if onTab && belt.now.rank > seen}
	<Won tag={won.black ? 'New card' : 'New belt'} sub={won.black ? `${art.name}, ${art.from}. ${art.lesson}` : beltAsk(belt)} stay={0} onclose={bow}>
		{#snippet seal()}<div class="won-badge"><CardArt id={cardId(won)} from={cardId(beltOf(won.rank - 1))} /></div>{/snippet}
		{won.name}{#if !won.black}, {art.name}{/if}
	</Won>
{/if}

<style>
	.won-badge { width: min(100vw, 460px); height: min(62vh, 520px); margin: -10px -24px; }
</style>
