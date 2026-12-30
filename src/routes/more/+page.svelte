<script lang="ts">
	import Avatar from '$lib/components/Avatar.svelte';

	let { data } = $props();
	let full = $state(false);

	const groups = $derived([
		{
			name: 'Yours',
			rows: [
				{ href: '/learn/journal', title: 'Journal', sub: `${data.journaled} days this week`.replace(/^1 days/, '1 day'), end: `${data.journalCount} ${data.journalCount === 1 ? 'page' : 'pages'}` },
				{ href: '/talk', title: 'Claude', sub: 'Your notes and the answers', end: data.unread ? `${data.unread} new` : '', hot: data.unread > 0 },
				{ href: '/belt', title: 'Belts and achievements', sub: `${data.trees} ${data.trees === 1 ? 'tree' : 'trees'}, ${data.dragons} ${data.dragons === 1 ? 'dragon' : 'dragons'} and every card`, end: '' }
			]
		},
		{
			name: 'To reread',
			rows: [
				{ href: '/study', title: 'Study', sub: 'Frameworks and rules', end: `${data.studyCount}` },
				{ href: '/briefs', title: 'Briefs', sub: 'Every brief that was posted', end: `${data.briefCount}` }
			]
		},
		{ name: 'App', rows: [{ href: '/settings', title: 'Settings', sub: 'Accounts, theme, notifications', end: '' }] }
	]);
</script>

<svelte:head><title>You · Pokedex</title></svelte:head>

<main>
	<div class="dash">
		<Avatar belt={data.belt} name={data.user?.displayName ?? 'You'} bind:full />
		<div inert={full}>
			<div class="lstats" role="group" aria-label="So far">
				<div class="lstat"><b>{data.streak}</b><span>day streak</span></div>
				<div class="lstat"><b>{data.xp}</b><span>XP</span></div>
				<div class="lstat"><b>{data.rest.left}</b><span>{data.rest.left === 1 ? 'day' : 'days'} off to take</span></div>
			</div>
			{#each groups as group (group.name)}
				<section class="section">
					<h2>{group.name}</h2>
					<div class="rows">
						{#each group.rows as row (row.href)}
							<a class="row" href={row.href}>
								<div class="row-main">
									<p class="row-title">{row.title}</p>
									<p class="row-sub">{row.sub}</p>
								</div>
								<span class="row-end" class:is-hot={row.hot}>{row.end}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
							</a>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	</div>
</main>

<style>
	.lstats { margin-top: 20px; }
	@media (min-width: 820px) { .dash, .lstats { margin-top: 0; } }
</style>
