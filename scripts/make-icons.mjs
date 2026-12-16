import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const dir = path.resolve('src/lib/brand/icons');
fs.mkdirSync(dir, { recursive: true });

/**
 * The icon is a lens built from stacked layers, each with a wall under it.
 * src/app.html carries the same layers for the opening animation. Keep them identical.
 */
export const markDefs = `
  <linearGradient id="pk-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5cf0"/><stop offset="1" stop-color="#1a33a8"/></linearGradient>
  <linearGradient id="pk-ring" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe5fb"/></linearGradient>
  <linearGradient id="pk-barrel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16245c"/><stop offset="1" stop-color="#2a3f96"/></linearGradient>
  <radialGradient id="pk-glass" cx="0.5" cy="0.5" r="0.5"><stop offset="0.3" stop-color="#101c4c"/><stop offset="1" stop-color="#070d28"/></radialGradient>
  <radialGradient id="pk-iris" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#9fb4ff"/><stop offset="0.6" stop-color="#3f62ff"/><stop offset="1" stop-color="#2443c9"/></radialGradient>
  <clipPath id="pk-clip"><circle cx="64" cy="62" r="24"/></clipPath>
`;

export const markShapes = `
  <g class="pk-dot"><circle cx="103" cy="26.5" r="5.5" fill="#0f1b46"/><circle cx="103" cy="24" r="5.5" fill="#fff"/></g>
  <ellipse class="pk-shadow" cx="64" cy="84" rx="42" ry="34" fill="#060b22" fill-opacity=".3"/>
  <g class="pk-l1"><circle cx="64" cy="71" r="43" fill="#0f1b46"/><circle cx="64" cy="62" r="43" fill="url(#pk-ring)"/></g>
  <g class="pk-l2"><circle cx="64" cy="62" r="33" fill="url(#pk-barrel)"/><circle cx="64" cy="64.5" r="30.5" fill="#2f4fd8"/><circle cx="64" cy="62" r="27.5" fill="#0a1233"/></g>
  <g class="pk-l3">
    <circle cx="64" cy="62" r="24" fill="url(#pk-glass)"/>
    <g clip-path="url(#pk-clip)"><path d="M66.7 51.85 L86.04 71.12 M74.14 59.26 L67.12 85.65 M71.44 69.41 L45.08 76.52 M61.3 72.15 L41.96 52.88 M53.86 64.74 L60.88 38.35 M56.56 54.59 L82.92 47.48" stroke="#2c3f8f" stroke-width="1.1" fill="none"/></g>
    <polygon class="pk-iris" points="66.7,51.85 74.14,59.26 71.44,69.41 61.3,72.15 53.86,64.74 56.56,54.59" fill="url(#pk-iris)"/>
    <path class="pk-glint" d="M47 51 A21 21 0 0 1 62 41.2" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>
    <circle cx="78" cy="75" r="2" fill="#fff" fill-opacity=".45"/>
  </g>
`;

/** round > 0 cuts the corners (browser tab, launch image). Home Screen icons stay square: the phone masks them. */
function tile({ scale = 1, round = 0, x = 0, y = 0, size = 128 } = {}) {
	const mark =
		scale === 1
			? markShapes
			: `<g transform="translate(64 64) scale(${scale}) translate(-64 -64)">${markShapes}</g>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 128 128">
  <defs>${markDefs}<clipPath id="pk-tile"><rect width="128" height="128" rx="${round}"/></clipPath></defs>
  <g clip-path="url(#pk-tile)">
    <rect width="128" height="128" fill="url(#pk-bg)"/>
    ${mark}
  </g>
</svg>`;
}

function svg(options) {
	return `<?xml version="1.0" encoding="UTF-8"?>\n${tile(options)}`;
}

function render(name, size, options = {}) {
	const rendered = new Resvg(svg(options), { fitTo: { mode: 'width', value: size } }).render();
	if (!options.round) {
		const pixels = rendered.pixels;
		for (let i = 3; i < pixels.length; i += 4) {
			if (pixels[i] !== 255) {
				throw new Error(`${name} has a transparent pixel`);
			}
		}
	}
	fs.writeFileSync(path.join(dir, name), rendered.asPng());
}

const light = { bg: '#FBF7F3' };
const dark = { bg: '#1C1916' };

// The tile is the brand colour in both themes, so the dark files carry the same art.
const tab = { round: 28 };
fs.writeFileSync(path.join(dir, 'icon.svg'), svg(tab));
fs.writeFileSync(path.join(dir, 'icon-dark.svg'), svg(tab));

render('icon-192.png', 192);
render('icon-512.png', 512);
render('apple-touch-icon.png', 180);
render('icon-maskable-192.png', 192, { scale: 0.84 });
render('icon-maskable-512.png', 512, { scale: 0.84 });
render('favicon-32.png', 32, tab);
render('favicon-32-dark.png', 32, tab);
render('apple-touch-icon-dark.png', 180);

const startupDir = path.resolve('src/lib/brand/startup');
fs.mkdirSync(startupDir, { recursive: true });

function startupSvg(width, height, status, bg) {
	const mark = Math.round(Math.min(width, height) * 0.28);
	const x = (width - mark) / 2;
	const y = (height + status - mark) / 2;
	return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${bg}"/>
  ${tile({ round: 29, x, y, size: mark })}
</svg>`;
}

function renderStartup(name, width, height, status, bg) {
	const resvg = new Resvg(startupSvg(width, height, status, bg), {
		fitTo: { mode: 'width', value: width },
		background: bg
	});
	const rendered = resvg.render();
	if (rendered.width !== width || rendered.height !== height) {
		throw new Error(`${name} rendered ${rendered.width}x${rendered.height}`);
	}
	fs.writeFileSync(path.join(startupDir, name), rendered.asPng());
}

renderStartup('startup-750x1334.png', 750, 1334, 40, light.bg);
renderStartup('startup-750x1334-dark.png', 750, 1334, 40, dark.bg);

console.log('icons written');
