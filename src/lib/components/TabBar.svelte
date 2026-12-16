<script lang="ts">
	let { path, pending = 0 }: { path: string; pending?: number } = $props();

	const tabs = [
		{ href: '/today', label: 'Today', icon: 'today' },
		{ href: '/learn', label: 'Learn', icon: 'learn' },
		{ href: '/week', label: 'Week', icon: 'week' },
		{ href: '/you', label: 'Tasks', icon: 'tasks' },
		{ href: '/more', label: 'Library', icon: 'library' }
	] as const;
</script>

<nav class="tabbar" aria-label="Sections">
	{#each tabs as tab}
		<a href={tab.href} aria-current={path === tab.href || path.startsWith(`${tab.href}/`) ? 'page' : undefined}>
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
				{#if tab.icon === 'learn'}
					<path d="M12 4.5 3.5 9 12 13.5 20.5 9 12 4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
					<path d="M7 11.2v4.3c1.4 1.3 3 2 5 2s3.6-.7 5-2v-4.3M20.5 9v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
				{:else if tab.icon === 'today'}
					<circle cx="12" cy="12" r="7.25" stroke="currentColor" stroke-width="1.5" />
					<path d="M12 8.5V12l2.5 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
				{:else if tab.icon === 'week'}
					<rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" stroke-width="1.5" />
					<path d="M4 9h16M8 3.5V6M16 3.5V6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
				{:else if tab.icon === 'tasks'}
					<circle cx="12" cy="12" r="7.25" stroke="currentColor" stroke-width="1.5" />
					<path d="M8.8 12.2l2.2 2.2 4.2-4.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
				{:else}
					<path d="M5 5.5h14M5 5.5v13h14v-13M9 10h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
				{/if}
			</svg>
			<span class="tab-label">{tab.label}</span>
			{#if tab.href === '/you' && pending > 0}
				<span class="tab-dot" aria-label="{pending} waiting"></span>
			{/if}
		</a>
	{/each}
</nav>
