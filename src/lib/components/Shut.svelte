<script lang="ts">
	// The closed window of a belt not won yet, the same place and size as the belt in the Avatar's picture.
	// `open` lifts the lock and slides the two halves apart, once. It moves with Reduce Motion on too: Baltha asked for that.
	let { open = false }: { open?: boolean } = $props();
</script>

<svg class:is-open={open} viewBox="0 0 800 905" fill="none" aria-hidden="true">
	<clipPath id="shut-hole"><circle cx="392" cy="390" r="314" /></clipPath>
	<g clip-path="url(#shut-hole)"><path class="half is-left" d="M70 70h323v640H70z" /><path class="half is-right" d="M391 70h323v640H391z" /></g>
	<g class="ring"><circle cx="392" cy="390" r="330" /><circle class="stitch" cx="392" cy="390" r="330" /></g>
	<g class="lock"><path class="bow" d="M356 374v-30a36 36 0 0 1 72 0v30" /><path d="M338 374h108v84H338z" /></g>
</svg>

<style>
	svg { display: block; width: 100%; height: 100%; }
	.half { fill: var(--fill); transition: transform 640ms 420ms cubic-bezier(0.77, 0, 0.175, 1); }
	.ring { transition: opacity 300ms 420ms var(--ease); }
	.ring circle { stroke: color-mix(in srgb, var(--ink) 16%, var(--bg)); stroke-width: 36; }
	.ring .stitch { stroke: var(--bg); stroke-width: 2; stroke-dasharray: 10 8; }
	.lock { stroke: var(--muted); stroke-width: 12; stroke-linejoin: round; stroke-linecap: round; transform-origin: 392px 400px; transition: opacity 160ms 380ms var(--ease), transform 160ms 380ms var(--ease); }
	/* The bow swings on its left leg, like a real lock. */
	.bow { transform-origin: 356px 374px; transition: transform 260ms 60ms cubic-bezier(0.34, 1.56, 0.64, 1); }
	.is-open .bow { transform: translateY(-20px) rotate(-14deg); }
	.is-open .lock { opacity: 0; transform: scale(1.12); }
	.is-open .is-left { transform: translateX(-330px); }
	.is-open .is-right { transform: translateX(330px); }
	.is-open .ring { opacity: 0; }
</style>
