<script lang="ts">
	import { WEEKLY_LETTERS, WEEKLY_POSTS } from '$lib/learn/course';
	import { iconSvgHref } from '$lib/icons';

	let {
		path,
		pending = 0,
		side = null
	}: { path: string; pending?: number; side?: import('$lib/server/tabs').TabsData['side'] | null } = $props();

	// The week as one row of segments: posts, then the Letter, then journal days.
	const segments = $derived(
		side
			? [
					...Array.from({ length: WEEKLY_POSTS }, (_, i) => i < side.rhythm.posts),
					...Array.from({ length: WEEKLY_LETTERS }, (_, i) => i < side.rhythm.letters),
					...Array.from({ length: side.rhythm.ask.journal }, (_, i) => i < side.rhythm.journal)
				]
			: []
	);

	const tabs = [
		{ href: '/today', label: 'Today', icon: 'today' },
		{ href: '/learn', label: 'Learn', icon: 'learn' },
		{ href: '/week', label: 'Week', icon: 'week' },
		{ href: '/you', label: 'Tasks', icon: 'tasks' },
		{ href: '/more', label: 'Library', icon: 'library' }
	] as const;

	const isAt = (href: string) => path === href || path.startsWith(`${href}/`);
	const at = $derived(tabs.findIndex((tab) => isAt(tab.href)));
</script>

<nav class="tabbar" aria-label="Sections">
	<a class="side-brand wide-only" href="/today"><img src={iconSvgHref} width="28" height="28" alt="" /><span>Pokedex</span></a>
	{#if at >= 0}<i class="tab-mark narrow-only" style:--at={at}></i>{/if}
	{#each tabs as tab}
		<a href={tab.href} aria-current={isAt(tab.href) ? 'page' : undefined}>
			<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
				{#if tab.icon === 'learn'}
					<path class="shape" d="M6.5 11.2v4.6c1.5 1.5 3.4 2.2 5.5 2.2s4-.7 5.5-2.2v-4.6" />
					<path class="shape top" d="M12 4.6 3 9.2l9 4.6 9-4.6-9-4.6Z" />
					<path d="M21 9.4v5" />
				{:else if tab.icon === 'today'}
					<circle class="shape" cx="12" cy="12" r="4.1" />
					<path d="M12 3.2v1.9M12 18.9v1.9M3.2 12h1.9M18.9 12h1.9M5.8 5.8l1.3 1.3M16.9 16.9l1.3 1.3M18.2 5.8l-1.3 1.3M7.1 16.9l-1.3 1.3" />
				{:else if tab.icon === 'week'}
					<rect class="shape" x="3.8" y="5" width="16.4" height="15" rx="3.6" />
					<path d="M8.2 3.2v3M15.8 3.2v3" />
					<path class="cut" d="M7.4 10.2h9.2" />
				{:else if tab.icon === 'tasks'}
					<circle class="shape" cx="12" cy="12" r="8.4" />
					<path class="cut" d="m8.4 12.3 2.4 2.4 4.8-5.2" />
				{:else}
					<rect class="shape top" x="3.4" y="4.4" width="5" height="15.4" rx="1.6" />
					<rect class="shape top" x="8.4" y="7.4" width="5" height="12.4" rx="1.6" />
					<rect class="shape top" x="14.7" y="5.2" width="4.8" height="14.4" rx="1.6" transform="rotate(-12 17.1 12.4)" />
				{/if}
			</svg>
			<span class="tab-label">{tab.label}</span>
			{#if tab.href === '/you' && side && side.open > 0}<span class="tab-count wide-only">{side.open}</span>{/if}
			{#if tab.href === '/you' && pending > 0}
				<span class="tab-dot" aria-label="{pending} waiting"></span>
			{/if}
		</a>
	{/each}
	{#if side}
		<div class="side-more wide-only">
			{#if side.brands.length}
				<p class="side-label">Brands</p>
				{#each side.brands as brand, i (brand.name)}
					<a class="side-row" href="/you"><i class="side-dot" data-n={i % 3}></i><span>{brand.name}</span><span class="side-n">{brand.open}</span></a>
				{/each}
			{/if}
			<a class="side-card" href="/week">
				<p class="side-card-head"><span>Your rhythm</span><b>{Math.min(side.rhythm.posts, WEEKLY_POSTS)} of {WEEKLY_POSTS} posts</b></p>
				<span class="side-segs" aria-hidden="true">{#each segments as on}<i class:is-on={on}></i>{/each}</span>
				<p class="side-card-sub">Letter {Math.min(side.rhythm.letters, WEEKLY_LETTERS)} of {WEEKLY_LETTERS}, journal {Math.min(side.rhythm.journal, side.rhythm.ask.journal)} of {side.rhythm.ask.journal}, Trees {Math.min(side.rhythm.trees, side.rhythm.ask.trees)} of {side.rhythm.ask.trees}</p>
			</a>
			<a class="side-row side-settings" href="/settings"><svg class="rail-only" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h7M17 7.5h3M4 16.5h3M13 16.5h7" /><circle class="shape" cx="14" cy="7.5" r="2.7" /><circle class="shape" cx="10" cy="16.5" r="2.7" /></svg><span>Settings</span><span class="side-n">{side.streak}-day streak</span></a>
		</div>
	{/if}
</nav>
