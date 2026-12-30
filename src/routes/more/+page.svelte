<script lang="ts">
	import Back from '$lib/components/Back.svelte';
	import WornCard from '$lib/components/WornCard.svelte';

	let { data } = $props();

	const groups = $derived([
		{
			name: 'Yours',
			rows: [
				{ href: '/learn/journal', title: 'Journal', sub: `${data.journaled} days this week`.replace(/^1 days/, '1 day'), end: `${data.journalCount} ${data.journalCount === 1 ? 'page' : 'pages'}` },
				{ href: '/talk', title: 'Claude', sub: 'Your notes and the answers', end: data.unread ? `${data.unread} new` : '', hot: data.unread > 0 },
				{ href: '/belt', title: 'Belts and achievements', sub: 'Every card, tree and dragon', end: '' }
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
	<Back href="/today" label="Today" />
	<h1 class="head">You <span class="soft">and how far you have come</span></h1>
	<div class="dash">
		<div>
			<WornCard belt={data.belt} trees={data.trees} dragons={data.dragons} />
			<div class="lstats" role="group" aria-label="So far">
				<div class="lstat"><b>{data.streak}</b><span>day streak</span></div>
				<div class="lstat"><b>{data.xp}</b><span>XP</span></div>
				<div class="lstat"><b>{data.rest.left}</b><span>{data.rest.left === 1 ? 'day' : 'days'} off to take</span></div>
			</div>
		</div>
		<div>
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
	.head { margin: 16px 0 28px; }
	.lstats { margin-top: 28px; }
	@media (min-width: 820px) { .dash > div > .section:first-child { margin-top: 0; } }
</style>
