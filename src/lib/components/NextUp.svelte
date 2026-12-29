<script lang="ts">
	import { page } from '$app/state';

	/** What to open after finishing something: the post of today, then today’s tasks, then what waits for a decision. */
	let { except = '' }: { except?: string } = $props();
	const tabs = $derived(page.data.tabs as import("$lib/server/tabs").TabsData | null | undefined);
	const next = $derived.by(() => {
		if (!tabs) return null;
		const { due } = tabs.today;
		if (due && due.id !== except) return { title: due.title, sub: `${due.channel ?? 'Post'}, its day is here`, href: `/roadmap/${encodeURIComponent(due.id)}` };
		const task = tabs.you.items.find((item) => !item.done && item.id !== except && item.date && item.date <= tabs.you.date);
		if (task) return { title: task.text, sub: 'Today', href: `/you/${encodeURIComponent(task.id)}` };
		const planned = tabs.week.days.find((d) => d.day === tabs.today.date)?.tasks.find((item) => !item.done && item.id !== except);
		if (planned) return { title: planned.title, sub: 'Today', href: planned.href };
		if (tabs.side.decide) return { title: `${tabs.side.decide} to decide`, sub: 'Questions from Claude', href: '/decisions' };
		return { title: 'Nothing else has today’s date', sub: 'Back to Today', href: '/today' };
	});
</script>

{#if next}
	<a class="next-up" href={next.href} data-sveltekit-replacestate>
		<span><span class="tag">Next up</span><b>{next.title}</b><small>{next.sub}</small></span>
		<span class="arr" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
	</a>
{/if}

<style>
	.next-up { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 16px; padding: 16px 16px 16px 20px; border-radius: var(--radius-card); background: var(--ink); color: var(--bg); text-decoration: none; touch-action: manipulation; transition: opacity 110ms var(--ease); animation: next-in 240ms var(--ease); }
	.next-up:active { opacity: 0.7; }
	.next-up > span:first-child { min-width: 0; }
	.tag { display: block; color: inherit; opacity: 0.6; }
	b { display: block; margin-top: 6px; font-size: 18px; font-weight: 500; line-height: 1.25; letter-spacing: -0.015em; overflow-wrap: anywhere; }
	small { display: block; margin-top: 4px; font-size: 14px; opacity: 0.78; }
	.arr { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 50%; background: #a9c5f0; color: #0f1b46; }
	@keyframes next-in { from { opacity: 0; transform: translateY(8px); } }
</style>
