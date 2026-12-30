<script lang="ts">
	const bits = Array.from({ length: 16 }, (_, i) => ({
		x: Math.round(Math.cos((i / 16) * Math.PI * 2) * (90 + (i % 3) * 34)),
		y: Math.round(Math.sin((i / 16) * Math.PI * 2) * (90 + (i % 3) * 34)) - 40,
		r: (i * 47) % 360,
		c: ['var(--accent)', 'var(--story)', 'var(--ink)'][i % 3]
	}));
</script>

<span class="burst" aria-hidden="true">
	{#each bits as bit}<i style:--x="{bit.x}px" style:--y="{bit.y}px" style:--r="{bit.r}deg" style:background={bit.c}></i>{/each}
</span>

<style>
	.burst { position: absolute; top: 62px; left: 50%; }
	i { position: absolute; width: 8px; height: 14px; border-radius: 2px; opacity: 0; animation: fly 900ms 120ms var(--ease) both; }
	@keyframes fly {
		from { opacity: 1; transform: translate(0, 0) rotate(0); }
		to { opacity: 0; transform: translate(var(--x), var(--y)) rotate(var(--r)); }
	}
</style>
