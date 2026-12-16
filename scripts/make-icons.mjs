import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const dir = path.resolve('src/lib/brand/icons');
fs.mkdirSync(dir, { recursive: true });

/**
 * The icon is a tech notebook built from stacked layers: wall, pages, first page, cover.
 * src/app.html carries the same layers for the opening animation. Keep them identical.
 */
export const markDefs = `
  <linearGradient id="pk-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5cf0"/><stop offset="1" stop-color="#1a33a8"/></linearGradient>
  <linearGradient id="pk-cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3e8fb"/></linearGradient>
  <radialGradient id="pk-glass" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#6f8cff"/><stop offset="0.55" stop-color="#2443c9"/><stop offset="1" stop-color="#0f1b46"/></radialGradient>
`;

export const markShapes = `
  <g transform="rotate(-7 64 64)">
    <rect class="pk-shadow" x="27" y="30" width="74" height="86" rx="13" fill="#060b22" fill-opacity=".3"/>
    <g class="pk-l1"><rect x="27" y="27" width="74" height="86" rx="13" fill="#0f1b46"/></g>
    <g class="pk-l2">
      <rect x="27" y="22.5" width="74" height="86" rx="13" fill="#c5cff5"/>
      <path d="M40 105.2 H90 M40 107.2 H90" stroke="#8d9fe0" stroke-width=".8" stroke-linecap="round"/>
      <g class="pk-tab"><rect x="90" y="56.5" width="20" height="13" rx="3.5" fill="#0f1b46"/><rect x="90" y="54" width="20" height="13" rx="3.5" fill="#9fb4ff"/></g>
    </g>
    <g class="pk-l3">
      <g class="pk-page">
        <rect x="27" y="18" width="74" height="86" rx="13" fill="#fff"/>
        <path d="M48 38 H72" stroke="#2443c9" stroke-width="4" stroke-linecap="round"/>
        <path d="M48 52 H90 M48 64 H90 M48 76 H80" stroke="#c9d4ff" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g class="pk-cover">
        <rect x="27" y="18" width="74" height="86" rx="13" fill="url(#pk-cover)"/>
        <path d="M42 18 V104" stroke="#c3cdf5" stroke-width="1.2"/>
        <path d="M42 68 H72 V80 H101" fill="none" stroke="#c9d4ff" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="62" cy="47.5" r="14" fill="#0f1b46"/>
        <circle cx="62" cy="45" r="14" fill="url(#pk-glass)"/>
        <circle cx="62" cy="45" r="6.5" fill="#0a1233"/>
        <circle class="pk-glint" cx="57" cy="40" r="3" fill="#fff"/>
        <circle class="pk-led" cx="82" cy="33" r="2.8" fill="#2443c9"/>
        <circle class="pk-led" cx="89.5" cy="33" r="2.8" fill="#2443c9" fill-opacity=".6"/>
        <circle class="pk-led" cx="97" cy="33" r="2.8" fill="#2443c9" fill-opacity=".3"/>
        <rect x="50" y="88" width="30" height="6" rx="3" fill="#d5dcf8"/>
      </g>
      <g class="pk-rings" fill="#0f1b46"><rect x="21" y="34" width="15" height="6" rx="3"/><rect x="21" y="60" width="15" height="6" rx="3"/><rect x="21" y="86" width="15" height="6" rx="3"/><g fill="#fff"><rect x="21" y="32" width="15" height="6" rx="3"/><rect x="21" y="58" width="15" height="6" rx="3"/><rect x="21" y="84" width="15" height="6" rx="3"/></g></g>
    </g>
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
