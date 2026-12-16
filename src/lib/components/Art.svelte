<script lang="ts">
	import { iconSvgHref } from '$lib/icons';
	let { name }: { name: 'welcome' | 'passkey' | 'bell' | 'home' | 'empty' } = $props();
</script>

<div class="art" aria-hidden="true">
	{#if name === 'welcome' || name === 'passkey'}
		<span class="art-mark" class:is-key={name === 'passkey'}><img src={iconSvgHref} alt="" width="128" height="128" /></span>
	{:else if name === 'bell'}
		<svg viewBox="0 0 280 200" fill="none">
			<path
				d="M140 42c-28 0-46 22-46 48v22c0 10-8 16-18 22h128c-10-6-18-12-18-22V90c0-26-18-48-46-48z"
				stroke="currentColor"
				stroke-width="1.7"
				stroke-linejoin="round"
			/>
			<path d="M126 142c2 12 12 18 28 14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
			<path d="M140 42v-8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
			<path d="M196 58c8-6 14-6 22-2M208 78c8-2 16 0 22 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
			<circle cx="214" cy="48" r="8" fill="currentColor" />
		</svg>
	{:else if name === 'home'}
		<svg viewBox="0 0 280 210" fill="none">
			<rect x="96" y="28" width="88" height="154" rx="16" stroke="currentColor" stroke-width="1.7" />
			<rect x="104" y="42" width="72" height="104" rx="4" stroke="currentColor" stroke-width="1.4" />
			<circle cx="140" cy="162" r="8" stroke="currentColor" stroke-width="1.6" />
			<path d="M124 78h20M124 92h28M124 106h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
			<path d="M48 118h28" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
			<path d="M66 108l12 10-12 10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
			<circle cx="214" cy="52" r="11" fill="currentColor" />
		</svg>
	{:else}
		<svg viewBox="0 0 160 80" fill="none">
			<path d="M28 28h46l6 8h36v28H28z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
			<path d="M28 44h88" stroke="currentColor" stroke-width="1.6" />
			<circle cx="124" cy="24" r="7" fill="currentColor" />
		</svg>
	{/if}
</div>
