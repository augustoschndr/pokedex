import type { Tone } from './course';

/** Lab = Signal Blue cobalt, Package = purple, story = Signal Blue navy (red is kept for wrong answers only), study = ink (lifted in dark mode, see app.css). The darker shade is the 3D press edge. */
export const TONES: Record<Tone, { fill: string; edge: string; tint: string }> = {
	study: { fill: 'var(--study)', edge: 'var(--study-edge)', tint: 'rgba(120, 110, 100, 0.16)' },
	lab: { fill: '#2443c9', edge: '#162c8a', tint: 'rgba(36, 67, 201, 0.1)' },
	pkg: { fill: '#7931ff', edge: '#5219c4', tint: 'rgba(121, 49, 255, 0.1)' },
	story: { fill: 'var(--story)', edge: 'var(--story-edge)', tint: 'rgba(63, 95, 224, 0.14)' }
};

/** Same order every time for the same seed, so the server and the phone render the same shuffle. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
	let h = 2166136261;
	for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
		const j = h % (i + 1);
		[out[i], out[j]] = [out[j], out[i]];
	}
	// A shuffle that changes nothing teaches nothing.
	if (out.length > 1 && out.every((v, i) => v === items[i])) out.push(out.shift() as T);
	return out;
}
