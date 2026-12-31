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

const isSlide = (n: FigmaNode): n is Slide => ['FRAME', 'COMPONENT', 'INSTANCE'].includes(n.type) && n.visible !== false && !!n.absoluteBoundingBox;

/**
 * The slides of the carousel at `node`, left to right. For a slide: it and the ones beside it, as long as they have
 * its size and less than half a slide between them. For a section: every frame in it, row by row. Null when it is gone.
 */
export function slidesAt(root: FigmaNode, node: string): string[] | null {
	const find = (parent: FigmaNode): { it: FigmaNode; around: FigmaNode[] } | null => {
		for (const it of parent.children ?? []) {
			const found = it.id === node ? { it, around: parent.children! } : find(it);
			if (found) return found;
		}
		return null;
	};
	const spot = find(root);
	if (!spot) return null;
	const { it, around } = spot;
	if (it.type === 'SECTION') {
		return (it.children ?? [])
			.filter(isSlide)
			.sort(({ absoluteBoundingBox: a }, { absoluteBoundingBox: b }) => (Math.abs(a.y - b.y) > a.height / 2 ? a.y - b.y : a.x - b.x))
			.map((n) => n.id);
	}
	if (!isSlide(it)) return [];
	const { y, width, height } = it.absoluteBoundingBox;
	const row = around
		.filter(isSlide)
		.filter(({ absoluteBoundingBox: b }) => Math.abs(b.y - y) < height / 2 && Math.abs(b.width - width) < 2 && Math.abs(b.height - height) < 2)
		.sort((a, b) => a.absoluteBoundingBox.x - b.absoluteBoundingBox.x);
	const beside = (i: number) => row[i + 1] && row[i + 1].absoluteBoundingBox.x - row[i].absoluteBoundingBox.x - width < width / 2;
	let from = row.findIndex((n) => n.id === node);
	let to = from;
	while (from > 0 && beside(from - 1)) from--;
	while (beside(to)) to++;
	return row.slice(from, to + 1).map((n) => n.id);
}
