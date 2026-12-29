import { TREE_POINTS } from './board.ts';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const part = (x: number, from: number, to: number) => clamp((x - from) / (to - from));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where the ground and the fork of the trunk sit in the pictures, in % from the top. */
const GROUND = 83;
const FORK = 51;

/**
 * How the plant stands with these points: bare earth, a sprout, a sapling, then branch after branch until the whole
 * tree at 25. Every point changes something. Scales only, so the pictures can move without being drawn again.
 */
export function treeShape(points: number, won = false) {
	const p = won ? 1 : clamp(points / TREE_POINTS);
	const wood = part(p, 0.16, 1);
	const tall = mix(0.32, 1, wood ** 0.9);
	const puff = (from: number) => part(p, from, from + 0.34);
	return {
		sprout: { on: p > 0 && p < 0.2, scale: mix(0.5, 1.15, part(p, 0, 0.2)) },
		trunk: { on: p >= 0.2, x: mix(0.18, 1, wood ** 1.15), y: tall },
		// The crown sits on the fork, so it comes down as far as the trunk is short.
		crown: { on: p >= 0.2, drop: (GROUND - FORK) * (1 - tall), scale: mix(0.28, 1, wood ** 0.95), middle: mix(0.66, 1, part(p, 0.55, 1)) },
		puffs: [puff(0.3), puff(0.42), puff(0.54)]
	};
}
