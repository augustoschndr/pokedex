<script lang="ts">
	let { color, dan = 0, width = 240 }: { color: string; dan?: number; width?: number } = $props();
	// The cloth's own shade for the seams and the edge, so a white belt still reads on paper and a black one on ink.
	const seam = $derived(`color-mix(in srgb, ${color} ${dan ? '35%, #fff' : '72%, #000'})`);
</script>

<svg class="belt-art" {width} viewBox="0 0 240 104" fill="none" aria-hidden="true" stroke-linejoin="round">
	<g fill={color} stroke={seam} stroke-width="1.5">
		<path d="M112 38 78 92l19 9 33-54Z" />
		<path d="M128 38l34 54-19 9-33-54Z" />
		<rect x="1" y="22" width="238" height="24" rx="3" />
	</g>
	<g stroke={seam} stroke-width="1">
		<path d="M2 28h236M2 34h236M2 40h236" />
		<path d="m105 56-25 40M111 58 86 99M135 56l25 40M129 58l25 41" />
	</g>
	{#each Array(Math.min(dan, 9)) as _, i}<path d="m{155 - i * 4.4} {88 - i * 7}-15 7.4" stroke="#d9ab3f" stroke-width="3.2" />{/each}
	<path d="M103 17c10-4 24-4 34 0l5 33c-13 6-31 6-44 0Z" fill={color} stroke={seam} stroke-width="1.5" />
	<path d="M103 27c11-3 23-3 34 0M101 38c12-3 26-3 38 0" stroke={seam} />
</svg>

<style>
	.belt-art { display: block; flex: none; height: auto; max-width: 100%; }
</style>
