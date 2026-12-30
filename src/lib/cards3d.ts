import * as THREE from 'three';

// The only file that touches three.js. Import it with `import()` from a mounted component, so no other page pays for it.

const W = 2.52, H = 3.52, D = 0.045, R = 0.13;
/** The see-through window of the printed fronts: left, top, width, height. CardArt.svelte uses the same numbers. */
const WIN = [0.0759, 0.1416, 0.8487, 0.6632];
/** By belt, white to black: how much foil the card has, and how much gold dust is around it. */
const FOIL = [0, 0.06, 0.14, 0.22, 0.32, 0.45, 0.62, 1];
const DUST = [0, 0, 6, 14, 26, 44, 80, 260];
const FOV = 28;
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

type Held = { rx: number; ry: number; held: boolean; tap: () => void; hover?: (x: number, y: number) => void };

function stage(canvas: HTMLCanvasElement, draw: (dt: number, t: number) => void, fit: (cam: THREE.PerspectiveCamera, px: number, h: number) => void) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	const scene = new THREE.Scene();
	const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
	let ratio = Math.min(devicePixelRatio, 2), last = 0, frames = 0, spent = 0;
	const size = () => {
		const w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setPixelRatio(ratio);
		renderer.setSize(w, h, false);
		cam.aspect = w / h;
		fit(cam, ratio, h);
		cam.updateProjectionMatrix();
		renderer.render(scene, cam); // a new size clears the canvas, so it is never left empty
	};
	const tick = (ms: number) => {
		const gap = last ? ms - last : 16;
		last = ms;
		// A device that can't keep up gets fewer pixels, once, instead of dropped frames. Low Power Mode's 33 ms is not that.
		if (frames < 60 && gap < 200) {
			spent += gap;
			if (++frames === 60 && spent / 60 > 40 && ratio > 1) { ratio = 1; size(); }
		}
		draw(Math.min(0.05, gap / 1000), ms / 1000);
		renderer.render(scene, cam);
	};
	const resize = new ResizeObserver(size);
	// Nothing is drawn while it is scrolled out of sight.
	const sight = new IntersectionObserver(([entry]) => { last = 0; renderer.setAnimationLoop(entry.isIntersecting ? tick : null); });
	return {
		renderer, scene, cam,
		start() { size(); resize.observe(canvas); sight.observe(canvas); },
		stop() {
			resize.disconnect();
			sight.disconnect();
			renderer.setAnimationLoop(null);
			scene.traverse((o) => {
				if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
				o.geometry.dispose();
				const m = o.material as THREE.Material & { map?: THREE.Texture | null };
				m.map?.dispose();
				m.dispose();
			});
			renderer.dispose();
			renderer.forceContextLoss();
		}
	};
}

/** Drag to turn, tap to answer. The page still scrolls up and down: the canvas has touch-action: pan-y. */
function hand(canvas: HTMLCanvasElement, pick: (x: number) => Held) {
	let from: { id: number; x: number; y: number; it: Held } | null = null, moved = 0;
	const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
	canvas.addEventListener('pointerdown', (e) => {
		if (from || e.button) return;
		const it = pick(at(e)[0]);
		from = { id: e.pointerId, x: e.clientX, y: e.clientY, it };
		moved = 0;
		it.held = true;
		canvas.setPointerCapture(e.pointerId);
	});
	canvas.addEventListener('pointermove', (e) => {
		if (!from) { if (e.pointerType === 'mouse') { const [x, y] = at(e); pick(x).hover?.(x - 0.5, y - 0.5); } return; }
		if (e.pointerId !== from.id) return;
		const dx = e.clientX - from.x, dy = e.clientY - from.y;
		from.x = e.clientX; from.y = e.clientY;
		moved += Math.abs(dx) + Math.abs(dy);
		from.it.ry += dx * 0.009;
		from.it.rx = THREE.MathUtils.clamp(from.it.rx + dy * 0.007, -0.6, 0.6);
	});
	const up = (e: PointerEvent) => {
		if (from?.id !== e.pointerId) return;
		from.it.held = false;
		if (e.type === 'pointerup' && moved < 6) from.it.tap();
		from = null;
	};
	canvas.addEventListener('pointerup', up);
	canvas.addEventListener('pointercancel', up);
	canvas.addEventListener('pointerleave', () => { if (!from) pick(0).hover?.(0, 0); });
}

// Plain requests, like an <img> makes, so the pictures the still card already loaded are used again.
const loader = new THREE.TextureLoader();
Object.assign(loader, { crossOrigin: undefined });
const loadMap = async (src: string, sharp: number) => { const t = await loader.loadAsync(src); t.anisotropy = sharp; return t; };
const TURN = 2 * Math.PI;

const VERT = `varying vec2 vUv; varying vec3 vView;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.);
 vView=normalize(transpose(mat3(modelMatrix))*(cameraPosition-w.xyz));
 gl_Position=projectionMatrix*viewMatrix*w; }`;
// Depth is drawn, not built: each layer of the picture slides by how far behind or in front of the card it sits.
const FRONT = `precision highp float; varying vec2 vUv; varying vec3 vView;
uniform sampler2D frame,bg,hero; uniform float foil,t; uniform vec4 win;
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
void main(){
 vec4 f=texture2D(frame,vUv);
 vec2 par=vView.xy/max(vView.z,.35);
 vec2 a=(vec2(vUv.x,1.-vUv.y)-win.xy)/win.zw; a.y=1.-a.y; a=(a-.5)*.93+.5;
 vec3 back=texture2D(bg,clamp(a-par*.055,.004,.996)).rgb;
 float band=vUv.x*.9+vUv.y*.7+par.x*.9-par.y*.7;
 vec3 holo=.5+.5*cos(6.28318*(band*1.4+vec3(0.,.33,.67)));
 float sweep=pow(.5+.5*sin(band*5.2),3.);
 float h=hash(floor(vUv*vec2(150.,210.)));
 float spark=smoothstep(.965,1.,h)*pow(.5+.5*sin(h*400.+par.x*22.+par.y*17.+t*1.2),8.);
 back=mix(back,1.-(1.-back)*(1.-holo*.62),foil*(.16+.62*sweep))+spark*foil*.9;
 back*=1.-.32*texture2D(hero,clamp(a+vec2(.022,.02)+par*.012,0.,1.)).a;
 vec2 at=a+par*.022;
 vec4 d=texture2D(hero,clamp(at,0.,1.));
 float rim=clamp(d.a-texture2D(hero,clamp(at+vec2(par.x,-abs(par.y)-.2)*.03,0.,1.)).a,0.,1.);
 vec3 pic=mix(back,d.rgb+rim*foil*holo*.5,d.a);
 float in_=min(min(vUv.x,1.-vUv.x)*63.,min(vUv.y,1.-vUv.y)*88.); float edge=1.-smoothstep(2.24-fwidth(in_),2.24+fwidth(in_),in_);
 vec3 paper=mix(f.rgb,mix(vec3(.42,.29,.08),vec3(1.,.9,.6),pow(.5+.5*sin(band*7.),2.)),edge*step(.99,foil))+foil*.10*holo*sweep*(1.-edge);
 gl_FragColor=vec4(mix(pic,paper,f.a)+pow(max(0.,1.-abs(band-.55)*1.5),4.)*.13,1.); }`;
const BACK = `varying vec2 vUv; varying vec3 vView; uniform sampler2D map;
void main(){ float b=vUv.x+vUv.y*.7+vView.x*1.4; gl_FragColor=vec4(texture2D(map,vUv).rgb+.10*pow(max(0.,1.-abs(b-.85)*1.7),3.),1.); }`;

/** Card ids are two digits, art and belt from 1: "18" is the black belt in the first art. */
export async function mountCard(canvas: HTMLCanvasElement, first: string, down = false) {
	const u = { frame: { value: null as THREE.Texture | null }, bg: { value: null as THREE.Texture | null }, hero: { value: null as THREE.Texture | null }, foil: { value: 0 }, t: { value: 0 }, win: { value: new THREE.Vector4(...WIN) } };
	const face0 = down ? Math.PI : 0;
	const pose = { rx: 0, ry: face0, tx: 0, ty: 0, rest: face0, held: false, tap() { this.rest += Math.PI; }, hover(x: number, y: number) { this.ty = x * 0.9; this.tx = y * 0.6; } };
	/** With a `set` it changes into another card on the way. Without one it turns over, slowly: the day it is won. */
	let turn: { t: number; id: string; set?: THREE.Texture[]; worn: boolean } | null = null;
	let born = 0;

	const card = new THREE.Group();
	const dustSize = { t: { value: 0 }, px: { value: 1 } };
	const s = stage(canvas, (dt, t) => {
		born ||= t;
		const sway = Math.min(1, (t - born) / 1.5), k = 1 - Math.exp(-dt * 7);
		if (pose.held) pose.rest = Math.round(pose.ry / Math.PI) * Math.PI;
		else {
			pose.rest += Math.round((pose.ry - pose.rest) / TURN) * TURN;
			pose.ry += (pose.rest + pose.ty + Math.sin((t - born) * 0.8) * 0.24 * sway - pose.ry) * k;
			pose.rx += (pose.tx + Math.sin((t - born) * 1.1) * 0.06 * sway - pose.rx) * k;
		}
		let spin = 0, lift = 0;
		if (turn) {
			turn.t += dt / (turn.set ? 1.15 : 2.4);
			const x = Math.min(1, turn.t), e = x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2;
			spin = e * (turn.set ? TURN : TURN * 2.5);
			lift = Math.sin(x * Math.PI);
			// Halfway through the spin the back is showing, so that is when it changes.
			if (turn.set && !turn.worn && e >= 0.5) { wear(turn.set, turn.id); turn.worn = true; }
			if (x === 1) {
				if (!turn.set) { pose.ry -= Math.PI; pose.rest -= Math.PI; spin = 0; }
				turn = null;
			}
		}
		card.rotation.set(pose.rx, pose.ry + spin, 0);
		card.scale.setScalar(1 + lift * 0.06);
		u.t.value = dustSize.t.value = t;
	}, (cam, px, h) => {
		cam.position.z = H / 0.8 / (2 * HALF) + D / 2; // the card fills 80% of the height, like the still picture under it
		dustSize.px.value = (px * h) / 800;
	});
	const sharp = s.renderer.capabilities.getMaxAnisotropy();

	const shape = new THREE.Shape();
	shape.moveTo(-W / 2 + R, -H / 2).lineTo(W / 2 - R, -H / 2).absarc(W / 2 - R, -H / 2 + R, R, -Math.PI / 2, 0, false)
		.lineTo(W / 2, H / 2 - R).absarc(W / 2 - R, H / 2 - R, R, 0, Math.PI / 2, false)
		.lineTo(-W / 2 + R, H / 2).absarc(-W / 2 + R, H / 2 - R, R, Math.PI / 2, Math.PI, false)
		.lineTo(-W / 2, -H / 2 + R).absarc(-W / 2 + R, -H / 2 + R, R, Math.PI, Math.PI * 1.5, false);
	const face = new THREE.ShapeGeometry(shape, 12);
	const p = face.attributes.position, uv = face.attributes.uv;
	for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
	const side = new THREE.MeshBasicMaterial();
	const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false, curveSegments: 12 }), side);
	body.position.z = -D / 2;
	const front = new THREE.Mesh(face, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRONT }));
	front.position.z = D / 2 + 0.002;
	const map = { value: null as THREE.Texture | null };
	const rear = new THREE.Mesh(face, new THREE.ShaderMaterial({ uniforms: { map }, vertexShader: VERT, fragmentShader: BACK }));
	rear.rotation.y = Math.PI;
	rear.position.z = -D / 2 - 0.002;
	card.add(body, front, rear);

	const spots = new Float32Array(DUST[7] * 3);
	for (let i = 0; i < DUST[7]; i++) { const w = i * 2.399963, r = 1.5 + 1.5 * ((i * 0.618) % 1); spots.set([Math.cos(w) * r, ((i * 0.37) % 1) * 5 - 2.5, Math.sin(w) * r * 0.7], i * 3); }
	const dust = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3));
	const motes = new THREE.Points(dust, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, uniforms: dustSize,
		vertexShader: `uniform float t,px; varying float a; void main(){ vec3 p=position; float s=fract(sin(position.x*91.7)*437.5);
 p.y=mod(p.y+2.5+t*(.12+.2*s),5.)-2.5; p.x+=sin(t*.6+s*20.)*.12; a=(1.-abs(p.y)/2.5)*(.35+.65*s);
 vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=px*(14.+34.*s*s)/-m.z; }`,
		fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.93,.69,.24,a*smoothstep(.5,.1,length(gl_PointCoord-.5))); }'
	}));
	s.scene.add(motes, card);

	const sets = new Map<string, Promise<THREE.Texture[]>>();
	const load = (id: string) => {
		const have = sets.get(id) ?? Promise.all(['frame', 'bg', 'char'].map((part) => loadMap(`/cards/${id}-${part}.webp`, sharp)));
		sets.set(id, have);
		return have;
	};
	function wear([frame, bg, hero]: THREE.Texture[], id: string) {
		const step = Number(id[1]) - 1;
		u.frame.value = frame; u.bg.value = bg; u.hero.value = hero;
		u.foil.value = FOIL[step];
		dust.setDrawRange(0, DUST[step]);
		side.color.set(step === 7 ? '#c79a3c' : '#efe9dd');
	}
	const stop = () => {
		s.stop();
		map.value?.dispose();
		for (const set of sets.values()) set.then((all) => all.forEach((t) => t.dispose()), () => undefined);
	};

	let now = first;
	try {
		const [set, rearMap] = await Promise.all([load(first), loadMap('/cards/back.webp', sharp)]);
		wear(set, first);
		map.value = rearMap;
	} catch (e) {
		stop();
		throw e;
	}
	hand(canvas, () => pose);
	s.start();
	return {
		stop,
		/** A card that lies face down turns over. `atOnce` skips the turn. */
		uncover(atOnce = false) {
			if (!down) return;
			down = false;
			if (atOnce) pose.ry = pose.rest = 0;
			else turn = { t: 0, id: now, worn: true };
		},
		/** Spins to another card. */
		async show(id: string) {
			if (id === now) return;
			now = id;
			const set = await load(id);
			if (now !== id) return;
			set.forEach((t) => s.renderer.initTexture(t)); // on the GPU before the spin, so it never stutters
			pose.rest = Math.round(pose.rest / TURN) * TURN; // a flipped card comes back to its front
			turn = { t: 0, id, set, worn: false };
		}
	};
}

/** One light file per figure: vertex count, index count and scale, then positions, UVs, normals and indices. */
async function loadFigure(name: string, sharp: number) {
	const [res, map] = await Promise.all([fetch(`/cards/${name}.bin`), loadMap(`/cards/${name}-skin.webp`, sharp)]);
	if (!res.ok) throw new Error(`${name} did not load`);
	const b = await res.arrayBuffer();
	const [verts, count] = new Uint32Array(b, 0, 2);
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, 16, verts * 3), 3, true));
	g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, 16 + verts * 6, verts * 2), 2, true));
	g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(b, 16 + verts * 10, verts * 4), 4), 3, 0, true));
	g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 16 + verts * 14, count), 1));
	map.flipY = false;
	map.colorSpace = THREE.SRGBColorSpace;
	const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.62 }));
	mesh.scale.setScalar(new Float32Array(b, 8, 1)[0]);
	return mesh;
}

/** The insignias, side by side on one canvas. They breathe, and a tap makes one jump and turn. */
export async function mountFigures(canvas: HTMLCanvasElement, names: string[]) {
	const all = names.map((name, i) => ({
		// The dragon looks better from its side.
		o: new THREE.Group(), rx: 0, rest: name === 'dragon' ? -0.55 : 0, ry: name === 'dragon' ? -0.55 : 0, held: false, hop: 1, x: (i + 0.5) / names.length - 0.5,
		tap() { if (this.hop >= 1) this.hop = 0; }
	}));
	let born = 0;
	const s = stage(canvas, (dt, t) => {
		born ||= t;
		for (const [i, f] of all.entries()) {
			const time = (t - born) * 0.9 + i * Math.PI;
			if (!f.held) {
				const near = Math.round((f.ry - f.rest) / TURN) * TURN + f.rest;
				f.ry += (near + Math.sin(time) * 0.5 * Math.min(1, (t - born) / 1.5) - f.ry) * (1 - Math.exp(-dt * 4));
				f.rx += (0 - f.rx) * (1 - Math.exp(-dt * 4));
			}
			f.hop = Math.min(1, f.hop + dt / 0.9);
			const up = Math.sin(f.hop * Math.PI), breath = Math.sin(time * 2.4) * 0.012;
			f.o.rotation.set(f.rx, f.ry + (1 - (1 - f.hop) ** 3) * TURN, 0);
			f.o.position.y = up * 0.2;
			f.o.scale.set(1 - breath, 1 + breath, 1 - breath);
		}
	}, (cam) => {
		cam.fov = 9; // from far away, so the two stand straight beside each other
		cam.position.set(0, 4.4, 14.6);
		cam.lookAt(0, -0.02, 0);
		for (const f of all) f.o.position.x = f.x * 2.4 * cam.aspect;
	});
	s.scene.add(new THREE.HemisphereLight('#fff8ec', '#a8977f', 2.7));
	const sun = new THREE.DirectionalLight('#fff3dd', 2.9);
	sun.position.set(-2, 3, 4);
	const rim = new THREE.DirectionalLight('#bcd0ff', 1.4);
	rim.position.set(3, 1, -3);
	s.scene.add(sun, rim, ...all.map((f) => f.o));
	try {
		const sharp = s.renderer.capabilities.getMaxAnisotropy();
		(await Promise.all(names.map((n) => loadFigure(n, sharp)))).forEach((mesh, i) => { if (all[i].rest) mesh.scale.multiplyScalar(0.92); all[i].o.add(mesh); });
	} catch (e) {
		s.stop();
		throw e;
	}
	hand(canvas, (x) => all[Math.min(all.length - 1, Math.max(0, Math.floor(x * all.length)))]);
	s.start();
	return { stop: s.stop };
}
