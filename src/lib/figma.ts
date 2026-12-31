/** Where a carousel is drawn: the file, and one of its slides or the section around them. */
export type FigmaSpot = { file: string; node: string };

/** Reads a link copied in Figma. Null when it does not point at something in a design file. */
export function readFigmaLink(link: string): FigmaSpot | null {
	let url: URL;
	try {
		url = new URL(link.trim());
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' || !/^(www\.)?figma\.com$/.test(url.hostname)) return null;
	const [, file, branch] = /^\/(?:design|file)\/(\w{10,128})(?:\/branch\/(\w{10,128}))?(?:\/|$)/.exec(url.pathname) ?? [];
	const node = url.searchParams.get('node-id')?.replace('-', ':');
	return file && node && /^\d+:\d+$/.test(node) ? { file: branch ?? file, node } : null;
}

export const figmaUrl = (spot: FigmaSpot) => `https://www.figma.com/design/${spot.file}?node-id=${spot.node.replace(':', '-')}`;

type Box = { x: number; y: number; width: number; height: number };
export type FigmaNode = { id: string; type: string; visible?: boolean; absoluteBoundingBox?: Box | null; children?: FigmaNode[] };
type Slide = FigmaNode & { absoluteBoundingBox: Box };
const sameSize = ({ absoluteBoundingBox: a }: Slide, { absoluteBoundingBox: b }: Slide) => Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2;

const isSlide = (n: FigmaNode): n is Slide => ['FRAME', 'COMPONENT', 'INSTANCE'].includes(n.type) && n.visible !== false && !!n.absoluteBoundingBox;

/**
 * The slides of the carousel at `node`, left to right. For a slide: it and the ones beside it, as long as they have
 * its size and less than half a slide between them. For a section, or one wide frame around the slides: every slide in
 * it, row by row. A link to something inside a slide counts as that slide. Null when it is not there.
 */
export function slidesAt(root: FigmaNode, node: string): string[] | null {
	const find = (parent: FigmaNode): { it: FigmaNode; around: FigmaNode[] } | null => {
		for (const it of parent.children ?? []) {
			if (it.id === node) return { it, around: parent.children! };
			const found = find(it);
			// The outermost frame is the slide: a tap in Figma often lands on something inside it.
			if (found) return isSlide(it) ? { it, around: parent.children! } : found;
		}
		return null;
	};
	const spot = find(root);
	if (!spot) return null;
	const { it, around } = spot;
	const inside = (it.children ?? [])
		.filter(isSlide)
		.sort(({ absoluteBoundingBox: a }, { absoluteBoundingBox: b }) => (Math.abs(a.y - b.y) > a.height / 2 ? a.y - b.y : a.x - b.x));
	if (it.type === 'SECTION') return inside.map((n) => n.id);
	if (!isSlide(it)) return [];
	const { y, width, height } = it.absoluteBoundingBox;
	const strip = inside.length > 1 && width > height && inside.every((n) => sameSize(n, inside[0]) && n.absoluteBoundingBox.height > height / 2);
	const row = around
		.filter(isSlide)
		.filter(({ absoluteBoundingBox: b }) => Math.abs(b.y - y) < height / 2)
		.filter((n) => sameSize(n, it))
		.sort((a, b) => a.absoluteBoundingBox.x - b.absoluteBoundingBox.x);
	const beside = (i: number) => row[i + 1] && row[i + 1].absoluteBoundingBox.x - row[i].absoluteBoundingBox.x - width < width / 2;
	let from = row.findIndex((n) => n.id === it.id);
	let to = from;
	while (from > 0 && beside(from - 1)) from--;
	while (beside(to)) to++;
	return (from === to && strip ? inside : row.slice(from, to + 1)).map((n) => n.id);
}
