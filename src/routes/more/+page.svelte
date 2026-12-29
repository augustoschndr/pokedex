<script lang="ts">
	let { data } = $props();

	const groups = $derived([
		{
			name: 'You and Claude',
			rows: [
				{ href: '/talk', title: 'Claude', sub: 'Your notes and the answers', end: data.unread ? `${data.unread} new` : '', hot: data.unread > 0 },
				{ href: '/roadmap', title: 'Roadmap', sub: 'What you built, told in posts', end: data.roadmap.total ? `${data.roadmap.posted} of ${data.roadmap.total}` : '' },
				{ href: '/belt', title: 'Belt', sub: 'Trees, dragons and achievements', end: data.belt }
			]
		},
		{
			name: 'Your writing',
			rows: [
				{ href: '/learn/journal', title: 'Journal', sub: 'Your notebook, one page a day', end: `${data.journalCount}` },
				{ href: '/learn/bank', title: 'Bank', sub: 'Written and waiting to go out', end: `${data.ready} ready`, hot: data.ready > 0 },
				{ href: '/published', title: 'Posts', sub: 'As people see them, with their numbers', end: '' },
				{ href: '/learn/bank#posted', title: 'Posted', sub: 'Your log, and what each one brought', end: `${data.posted}` },
				{ href: '/learn/review', title: 'Sunday review', sub: 'What each post brought', end: '' }
			]
		},
		{
			name: 'Reference',
			rows: [
				{ href: '/study', title: 'Study', sub: 'Frameworks and rules to reread', end: `${data.studyCount}` },
				{ href: '/briefs', title: 'Briefs', sub: 'Every brief that was posted', end: `${data.briefCount}` },
				{ href: '/plan', title: 'Missions', sub: 'The plan, and what each part needs', end: '' },
				{ href: '/decisions', title: 'Decisions', sub: 'Asked and answered', end: data.pending ? `${data.pending} waiting` : '', hot: data.pending > 0 }
			]
		},
		{ name: 'App', rows: [{ href: '/settings', title: 'Settings', sub: 'Accounts, theme, notifications', end: '' }] }
	]);
</script>

<main class="cols">
	<p class="page-head"><span>(05)</span><span>Archive</span></p>
	<h1>Library <span class="soft">what you made and saved</span></h1>
	{#each groups as group (group.name)}
		<section class="section">
			<h2>{group.name}</h2>
			<div class="rows">
				{#each group.rows as row, index (row.href)}
					<a class="row" href={row.href}>
						<span class="row-n" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
						<div class="row-main">
							<p class="row-title">{row.title}</p>
							<p class="row-sub">{row.sub}</p>
						</div>
						<span class="row-end" class:is-hot={row.hot}>{row.end} <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
					</a>
				{/each}
			</div>
		</section>
	{/each}
</main>
