import * as THREE from 'three';

// The Avatar on the You page: short painted clips of him, cut out, in front of a painted world. Import it with `import()` from
// a mounted component, like cards3d.ts, so no other page pays for it.
// Units are the painting's own: 787 wide, 1400 high, y downwards. The camera has no perspective; the world's depth map gives the distances.

const W = 787, H = 1400, TAU = Math.PI * 2;
/** Where he stands in the painting. */
const FEET = [345, 1282];
/** His picture in the painting: left, top, width, height. Every clip and turned view is this same 3 by 4 picture. */
const HIM = [22, 392, 692, 924];
/** How near he is in the depth map: 0 the horizon, 1 the lens. */
const HERO = 0.72;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/**
 * A white belt's moves: shy and curious. He tries, wobbles, and is a little surprised when it works.
 * Each is a clip `<world>-<file>.mp4`: his colours on the left half, his shape in grey on the right. It starts and ends in the pose
 * he stands in. `tall`: a picture that also has room over his head. `air`: from when to when his feet are off the ground.
 * `waist`: where his belt goes when his body leaves its place, as [picture number, how far down], so its colour follows.
 */
const MOVES: Record<string, { file: string; tall?: number; air?: [number, number]; waist?: [number, number][] }> = {
	'Ties his belt': { file: 'tie' },
	'Looks around': { file: 'look' },
	'Tries to balance': { file: 'balance' },
	'Small hop': { file: 'hop', tall: 1.125, air: [0.61, 1.38], waist: [[5, 0], [7, 0.015], [8, 0.032], [10, 0.059], [12, 0.061], [13, 0.051], [16, -0.057], [18, -0.073], [20, -0.09], [23, -0.097], [30, -0.093], [31, -0.084], [32, -0.061], [33, -0.016], [35, 0.035], [36, 0.048], [41, 0.058], [43, 0.046], [45, 0.039], [47, 0.017], [49, 0.007], [74, 0.004], [76, 0]] },
	'Where do I go?': { file: 'where' }
};
export const MOVE_NAMES = Object.keys(MOVES);
/** All the way round, on four sheets of 6 by 2 views, and the part of his picture that each view holds. */
const VIEWS = 48, SHEETS = 4, VIEW = [0.223611, 0.017708, 0.533333, 0.982292];

const FLAT = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
// The painting slid by its own depth, so near stones move more than the far city, and the belt stitched around the window.
const WORLD = `varying vec2 v;uniform sampler2D map,depth;uniform vec2 shift;uniform float zoom,t,soft;uniform vec3 hole,belt;const float BAND=36.;
float D(vec2 p){return texture2D(depth,p).r;}
void main(){vec2 f=vec2(.44,.62),p=v;
for(int i=0;i<6;i++){float d=D(p)-${HERO};p=f+(v-f)/(1.+zoom*(d+.72))-shift*d;}
p=clamp(1.-abs(1.-abs(p)),.002,.998);vec2 hw=vec2(sin(t*1.25+p.x*16.+p.y*7.)+.4*sin(t*2.9+p.x*44.),.25*sin(t*1.6+p.x*25.))*texture2D(depth,p).g*vec2(.0075,.0042);p-=hw;
float sea=smoothstep(.387,.4,p.y)*(1.-smoothstep(.53,.55,p.y))*(1.-smoothstep(.1,.12,D(p)));
vec2 w=p+sea*vec2(sin(p.y*900.+t*1.6)*.0011,sin(p.x*60.+t*1.1)*.0006);vec3 c=texture2D(map,w).rgb;
vec2 n=p*vec2(150.,520.)+vec2(sin(p.y*90.+t*.5)*3.,sin(p.x*37.+t*.4)*4.);float r=fract(sin(dot(floor(n),vec2(12.9898,78.233)))*43758.5);vec2 o=fract(n)-.5;
c+=sea*step(.72,r)*smoothstep(.45,.1,length(o*vec2(.9,1.6)))*(.5+.5*sin(t*(1.+r*2.)+r*90.))*vec3(.3,.24,.13)*exp(-pow((p.x-.215)*(5.2-(p.y-.39)*9.),2.));
vec2 k=v*vec2(${W}.,${H}.)-hole.xy,n2=normalize(k+.001);float e=length(k)-hole.z,sun=max(0.,dot(n2,vec2(-.66,-.75)));
float in1=length(k-vec2(7.,15.))-hole.z;c*=1.-vec3(.5,.56,.5)*smoothstep(-34.,14.,in1)*(1.-sun*.35);c+=vec3(.5,.3,.1)*smoothstep(-9.,-1.,e)*max(0.,dot(n2,vec2(.5,.86)))*.5;
float b=e/BAND,arc=atan(k.y,k.x)*hole.z,lum=dot(belt,vec3(.3,.6,.1));
vec3 g=belt*(.86+.2*sin(clamp(b,0.,1.)*3.1416))+vec3(1.,.72,.38)*sun*.16*(1.-b);g*=1.-.13*max(0.,dot(n2,vec2(.5,.86)));
float row=abs(fract(b*5.)-.5)*BAND/5.,dash=smoothstep(.12,.2,abs(fract(arc/11.+floor(b*5.)*.5)-.5));
g=mix(g,lum>.35?g*.8:g*1.25+.1,smoothstep(1.5,.6,row)*dash*step(.02,b)*step(b,.98)*.8);g+=(sin(arc*1.1)*sin(e*1.1))*.012;
g=mix(vec3(.17,.09,.07),g,smoothstep(.6,2.2,min(e,BAND-e)));
c=mix(c,g,smoothstep(-.8,.8,e));
float shade=soft*smoothstep(30.,-8.,length(k-vec2(5.,16.))-hole.z-BAND),in2=1.-smoothstep(-.8,.8,e-BAND);
gl_FragColor=vec4(mix(vec3(.13,.08,.06)*shade,c,in2),mix(shade,1.,in2));}`; // premultiplied: outside the belt the page shows through
const PAINT = 'varying vec2 v;uniform sampler2D map;uniform float alpha;void main(){gl_FragColor=texture2D(map,v)*alpha;}';
const DISC = 'varying vec2 v;uniform vec4 col;void main(){float a=col.a*(1.-smoothstep(.15,1.,length(v*2.-1.)));gl_FragColor=vec4(col.rgb*a,a);}';
// Two pictures of him, one fading into the other. `at`: where the picture is in its file, `box`: which part of him it holds, `matte`: how far right his shape is, 0 when the file is see-through itself.
const BODY = `varying vec2 v;uniform sampler2D mapA,mapB;uniform vec4 atA,atB,boxA,boxB;uniform float matteA,matteB,fade,waist;uniform vec3 belt;
vec4 pic(sampler2D m,vec4 at,vec4 box,float matte){vec2 q=(v-box.xy)/box.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return vec4(0.);
float rim=smoothstep(1.,.985,q.x);q=at.xy+clamp(q,.002,.998)*at.zw;vec4 c=texture2D(m,q);if(matte>0.){float a=smoothstep(.05,.95,texture2D(m,q+vec2(matte,0.)).r)*rim;c=vec4(c.rgb*a,a);}return c;}
void main(){vec4 c=pic(mapB,atB,boxB,matteB);if(fade<1.)c=mix(pic(mapA,atA,boxA,matteA),c,fade);
// the white cloth of his belt takes the colour of the belt he wears
float lum=dot(c.rgb,vec3(.3,.6,.1)),cloth=smoothstep(.3,.45,lum)*smoothstep(.24,.16,c.r-c.b)*smoothstep(.405,.418,v.y-waist)*smoothstep(.58,.56,v.y-waist)*step(dot(belt,vec3(.3,.6,.1)),.9);
c.rgb=mix(c.rgb,belt*(.2+lum*.95)*c.a,cloth);gl_FragColor=c;}`;

/** The parts of the painting that are cut out, and where they sit in it. */
const CUT = { gull: [129.62, 337.95, 229.93, 411.5], sap: [527.75, 764.88, 734.53, 1174.84], bag: [409.96, 1084.83, 559.64, 1224.74] } as const;

type Sheet = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; at: Float32Array };
/** `drawn`: the picture the clip is at now is in its texture. */
type Clip = { video: HTMLVideoElement; look: Look; url: string; coming?: boolean; drawn: boolean };
/** A picture of him: the texture, where in it, which part of him, and how far right his shape is. */
type Look = { map: THREE.Texture; at: number[]; box: number[]; matte: number };
type Bend = (x: number, y: number, out: [number, number]) => void;

export type Avatar = Awaited<ReturnType<typeof mountAvatar>>;

/** `room` gives the space the page keeps free above and below him, in CSS pixels. */
export async function mountAvatar(canvas: HTMLCanvasElement, base: string, room: () => { top: number; foot: number }, onmove: (name: string | null) => void) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the pictures are shown as painted, nothing is converted
	const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, -1, -4000, 4000);
	const textures: THREE.Texture[] = [], clips: Record<string, Clip> = {};
	const picture = async (name: string, straight = false) => {
		const t = await new THREE.TextureLoader().loadAsync(`${base}-${name}`);
		t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.premultiplyAlpha = !straight; t.needsUpdate = true;
		textures.push(t);
		return t;
	};
	let gone = false;
	const stopParts = () => {
		gone = true;
		for (const { video } of Object.values(clips)) { video.pause(); URL.revokeObjectURL(video.src); video.removeAttribute('src'); video.load(); video.remove(); }
		scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
		textures.forEach((t) => t.dispose());
		renderer.dispose();
		renderer.forceContextLoss();
	};

	let made;
	try {
		made = await Promise.all([picture('plate.webp'), picture('depth.png', true), picture('gull.webp'), picture('sap.webp'), picture('bag.webp'), picture('stand.webp')]);
	} catch (error) {
		stopParts();
		throw error;
	}
	const [plate, depth, gull, sap, bag, front] = made;

	// ------------------------------------------------ the flat parts
	function sheet(fragment: string, uniforms: Record<string, THREE.IUniform>, box: readonly number[], nx: number, ny: number, order: number): Sheet {
		const geometry = new THREE.PlaneGeometry(1, 1, nx, ny), p = geometry.attributes.position.array as Float32Array, uv = geometry.attributes.uv.array as Float32Array, at = new Float32Array((nx + 1) * (ny + 1) * 2);
		for (let i = 0; i < at.length; i += 2) { uv[i + 1] = 1 - uv[i + 1]; at[i] = mix(box[0], box[2], uv[i]); at[i + 1] = mix(box[1], box[3], uv[i + 1]); p[(i / 2) * 3] = at[i]; p[(i / 2) * 3 + 1] = -at[i + 1]; }
		const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: FLAT, fragmentShader: fragment, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false }));
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		scene.add(mesh);
		return { mesh, at };
	}
	const spot: [number, number] = [0, 0];
	function bend({ mesh, at }: Sheet, how: Bend) {
		const pos = mesh.geometry.attributes.position, p = pos.array as Float32Array;
		for (let i = 0, k = 0; i < at.length; i += 2, k += 3) { how(at[i], at[i + 1], spot); p[k] = spot[0]; p[k + 1] = -spot[1]; }
		pos.needsUpdate = true;
	}
	const world = { map: { value: plate }, depth: { value: depth }, shift: { value: new THREE.Vector2() }, zoom: { value: 0 }, t: { value: 0 }, soft: { value: 0.24 }, hole: { value: new THREE.Vector3() }, belt: { value: new THREE.Vector3(1, 1, 1) } };
	const ground = sheet(WORLD, world, [-W, -H, W * 2, H * 2], 1, 1, 0);
	{ // past its edges the painting mirrors, so the belt and the opening never meet a border
		const uv = ground.mesh.geometry.attributes.uv.array as Float32Array;
		for (let i = 0; i < uv.length; i++) uv[i] = uv[i] * 3 - 1;
	}
	const cut = (t: THREE.Texture, name: keyof typeof CUT, nx: number, ny: number, order: number) => sheet(PAINT, { map: { value: t }, alpha: { value: 1 } }, CUT[name], nx, ny, order);
	const gulls = [[0.021, 0, 380, 0.8], [0.016, 0.45, 452, 0.5]].map((g) => ({ g, s: cut(gull, 'gull', 14, 4, 1) }));
	const tree = cut(sap, 'sap', 16, 24, 3), bundle = cut(bag, 'bag', 2, 2, 3);
	const discs = Array.from({ length: 18 }, (_, i) => sheet(DISC, { col: { value: new THREE.Vector4() } }, [-1, -1, 1, 1], 1, 1, i < 4 ? 2 : 6));
	const disc = (i: number, x: number, y: number, rx: number, ry: number, r: number, g: number, b: number, a: number) => {
		discs[i].mesh.visible = a > 0.01;
		if (a <= 0.01) return;
		discs[i].mesh.material.uniforms.col.value.set(r, g, b, a);
		bend(discs[i], (X, Y, out) => { out[0] = x + X * rx; out[1] = y + Y * ry; });
	};

	// ------------------------------------------------ him
	const WHOLE = [0, 0, 1, 1], standing: Look = { map: front, at: WHOLE, box: WHOLE, matte: 0 };
	const paint = { mapA: { value: front }, mapB: { value: front }, atA: { value: new THREE.Vector4() }, atB: { value: new THREE.Vector4() }, boxA: { value: new THREE.Vector4() }, boxB: { value: new THREE.Vector4() }, matteA: { value: 0 }, matteB: { value: 0 }, fade: { value: 1 }, waist: { value: 0 }, belt: { value: new THREE.Vector3(1, 1, 1) } };
	{ // the sheet reaches over his head, for the clips that need the room
		const over = HIM[3] * 0.125, body = sheet(BODY, paint, [HIM[0], HIM[1] - over, HIM[0] + HIM[2], HIM[1] + HIM[3]], 1, 1, 5), uv = body.mesh.geometry.attributes.uv.array as Float32Array;
		for (let i = 1; i < uv.length; i += 2) uv[i] = uv[i] * 1.125 - 0.125;
		bend(body, (x, y, out) => { out[0] = x; out[1] = y; });
	}
	let shown = standing, turned = 0;
	/** Changes his picture. A clip fades in, a turned view replaces the last one. */
	function show(next: Look, fade = true) {
		if (next === shown) return;
		if (next === idle.look) still = 0; // his breath starts now, and the 3 seconds with it
		if (fade && paint.fade.value > 0.5) { paint.mapA.value = shown.map; paint.atA.value.fromArray(shown.at); paint.boxA.value.fromArray(shown.box); paint.matteA.value = shown.matte; }
		shown = next;
		paint.mapB.value = next.map; paint.atB.value.fromArray(next.at); paint.boxB.value.fromArray(next.box); paint.matteB.value = next.matte;
		if (fade) paint.fade.value = 0;
	}
	show(standing, false);
	paint.atB.value.fromArray(WHOLE); paint.boxB.value.fromArray(WHOLE);
	function clip(file: string, tall = 1): Clip {
		if (clips[file]) return clips[file];
		const video = document.createElement('video');
		video.muted = video.playsInline = true;
		video.loop = file === 'idle';
		video.preload = 'auto';
		// Safari may leave a clip that is not on the page without pictures, so it sits there as a speck.
		video.style.cssText = 'position:absolute;top:50%;left:50%;width:2px;height:2px;opacity:0.01;pointer-events:none';
		video.tabIndex = -1;
		video.ariaHidden = 'true';
		canvas.after(video);
		const map = new THREE.VideoTexture(video);
		map.flipY = false; map.generateMipmaps = false;
		textures.push(map);
		const made: Clip = (clips[file] = { video, url: `${base}-${file}.mp4?v=2`, look: { map, at: [0, 0, 0.5, 1], box: [0, 1 - tall, 1, tall], matte: 0.5 }, drawn: false });
		const drawn = () => { if (!video.seeking && video.readyState >= 2) map.needsUpdate = made.drawn = true; };
		for (const event of ['seeked', 'timeupdate']) video.addEventListener(event, drawn);
		video.requestVideoFrameCallback?.(drawn);
		// a look at the first picture before it is needed, so the move starts at once
		video.addEventListener('loadeddata', () => { if (video.paused) video.currentTime = 0.001; });
		fetchClip(made);
		return made;
	}
	/** The whole file first: Safari refuses a clip when the server answers a request for a part of it with all of it, and ours sometimes does. */
	async function fetchClip(c: Clip) {
		if (c.coming || c.video.src) return;
		c.coming = true;
		try {
			const answer = await fetch(c.url);
			if (!answer.ok) throw new Error(`${answer.status}`);
			const file = await answer.blob();
			if (gone) return;
			c.video.src = URL.createObjectURL(file);
			if (c === idle || move?.clip === c) run(c);
		} catch { /* asked for again the next time he needs it */ }
		c.coming = false;
	}
	const idle = clip('idle'), ready = ({ video, drawn }: Clip) => drawn && video.readyState >= 2;
	/** Back to the first picture: the pose every clip starts and ends in, so whatever plays next goes on from there. */
	function rewind(c: Clip) { c.video.pause(); if (c.video.currentTime) { c.drawn = false; c.video.currentTime = 0; } }
	/** A phone that saves its battery only plays after a touch. Until then he stands still, in a world that moves. */
	let held = false;
	const run = (c: Clip) => {
		fetchClip(c);
		// also before the file is there: this is what a tap allows
		c.video.play().then(() => { held = false; }, (error) => {
			if (error.name === 'AbortError') return;
			if (error.name === 'NotAllowedError') held = true;
			else { URL.revokeObjectURL(c.video.src); c.video.removeAttribute('src'); c.drawn = false; }
			if (move?.clip === c) end();
		});
	};
	const views: Look[] = [];
	let asked = false;
	/** The rest of him, once he stands there: every way round, then the moves. */
	async function fetchRest() {
		asked = true;
		try {
			for (let i = 1; i <= SHEETS; i++) {
				const map = await picture(`turn-${i}.webp`);
				if (gone) return map.dispose();
				renderer.initTexture(map); // sent to the drawing now, not in the middle of a turn
				for (let k = 0; k < VIEWS / SHEETS; k++) views.push({ map, at: [(k % 6) / 6, Math.floor(k / 6) / 2, 1 / 6, 1 / 2], box: VIEW, matte: 0 });
			}
		} catch { /* he does not turn, the rest works */ }
		if (!gone) nextUp();
	}

	// ------------------------------------------------ state
	let time = 0, still = 0, order = 0, landed = 0, wasUp = false, shot: { w: number; h: number; top: number; foot: number } | null = null;
	let move: { name: string; clip: Clip; t: number; told: boolean } | null = null, drag: { x: number; y: number; x0: number; t: number; far: number; turns?: boolean } | null = null;
	const look = { x: 0, y: 0, tx: 0, ty: 0 }, turn = { a: 0, v: 0, held: 0 }, win = { open: 0, to: 0, v: 0 }, view = [0, 0, W, H], puffs: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
	const ring = { now: [1, 1, 1], to: [1, 1, 1] };
	function end() { if (!move) return; move.clip.video.pause(); move = null; onmove(null); nextUp(); }
	/** The next move is on its way before he needs it. */
	const nextUp = () => { const next = MOVES[MOVE_NAMES[order % MOVE_NAMES.length]]; clip(next.file, next.tall); };
	/** `touched`: he was tapped, which also lets the other clips play from then on. */
	function play(name = MOVE_NAMES[order % MOVE_NAMES.length], touched = false) {
		if (!MOVES[name] || move?.name === name) return;
		if (move) move.clip.video.pause();
		order = MOVE_NAMES.indexOf(name) + 1;
		turn.a = turn.v = still = 0;
		wasUp = false;
		move = { name, clip: clip(MOVES[name].file, MOVES[name].tall), t: 0, told: false };
		rewind(move.clip);
		run(move.clip);
		if (touched) run(idle); else fetchClip(idle);
		if (touched && held) for (const m of Object.values(MOVES)) { const c = clip(m.file, m.tall); if (c !== move.clip) c.video.play().then(() => { if (move?.clip !== c) c.video.pause(); }, () => undefined); }
	}

	function frame(dt: number) {
		time += dt;
		const air = move && MOVES[move.name].air, at = move ? move.clip.video.currentTime : 0, up = !!air && at > air[0] && at < air[1];
		if (move) {
			move.t += dt;
			if (!move.told && shown === move.clip.look) { move.told = true; onmove(move.name); }
			if (wasUp && !up) { landed = 1; for (let i = 0; i < 12; i++) puffs.push({ x: FEET[0] + (i - 5.5) * 24, y: 1276 + Math.random() * 12, vx: (i - 5.5) * 15, vy: -12 - Math.random() * 26, t: 0 }); }
			wasUp = up;
			// a clip that never comes, or is not allowed to play, does not hold him
			if (move.clip.video.ended || move.t > (ready(move.clip) ? 9 : 4)) end();
		} else if (Math.abs(wrap(turn.a)) < 0.05) {
			// one breath takes the 3 seconds, so he is back in the first pose when the move starts; past two, the breath is stuck
			still += dt;
			const { currentTime: t, duration } = idle.video;
			if (!drag && !held && (shown === idle.look ? (still > 1 && Math.min(t, duration - t) < 0.15) || still > 6.5 : still > 3)) play();
		}
		if (!asked && (time > 2 || ready(idle))) fetchRest();
		landed *= Math.exp(-dt * 9);
		// turned by hand he keeps the finger's speed, then faces you again
		if (!drag) {
			turn.a += turn.v * dt; turn.v *= Math.exp(-dt * 3.2); turn.held += dt;
			if (Math.abs(turn.v) < 1.2 && turn.held > 1.1) { turn.a = wrap(turn.a) * Math.exp(-dt * 5.5); if (Math.abs(turn.a) < 0.004) turn.a = 0; }
		}
		const e = 1 - Math.exp(-dt * 6);
		look.x += (look.tx - look.x) * e; look.y += (look.ty - look.y) * e;
		win.v += ((win.to - win.open) * 60 - win.v * 14.5) * dt; // a spring, so it can be turned back half way
		win.open += win.v * dt;
		for (let i = 0; i < 3; i++) ring.now[i] = mix(ring.now[i], ring.to[i], 1 - Math.exp(-dt * 9));
		world.belt.value.fromArray(ring.now); paint.belt.value.fromArray(ring.now);

		// the camera is never quite still, so the distances always read
		const op = clamp(win.open), shut = 1 - op, fast = clamp(turn.v / 9, -1, 1);
		const px = (Math.sin(time * 0.42) * 0.03 + look.x * 0.05 + fast * 0.05) * (1 + shut * 0.5), py = Math.sin(time * 0.31) * 0.006 + look.y * 0.012, zoom = 0.05 + Math.sin(time * 0.27) * 0.015;
		const place = room(), { w, h, top, foot: low } = shot ?? { w: canvas.clientWidth, h: canvas.clientHeight, top: place.top, foot: place.foot }, shape = w / h;
		const vh = Math.min((W * 0.985) / shape, 1318), vw = vh * shape, bump = Math.sin(landed * 24) * landed * 4;
		const inside = [clamp(393 - vw / 2, 0, W - vw), Math.min(1345, 1318 + (vh - 930) * 0.12) - vh + bump, vw, vh];
		const free = h - low - top, k = Math.max(0.05, Math.min(w / 800, free / 905)), outside = [368 - w / k / 2, 400 - (top + Math.max(0, free - 905 * k) * 0.5) / k - bump * 0.6, w / k, h / k];
		for (let i = 0; i < 4; i++) view[i] = mix(outside[i], inside[i], op);
		cam.left = view[0]; cam.right = view[0] + view[2]; cam.top = -view[1]; cam.bottom = -view[1] - view[3];
		cam.updateProjectionMatrix();
		world.hole.value.set(360, mix(790, 772, op), mix(312, 1500, op * op));
		world.shift.value.set(px, py); world.zoom.value = zoom; world.t.value = time;

		for (const { g, s } of gulls) {
			const at = ((time * g[0] + g[1] + 0.22) % 1) * 1.3 - 0.15, flap = Math.sin(time * 5.2 + g[1] * 9) * ss(-0.3, 0.5, Math.sin(time * 0.8 + g[1] * 5));
			s.mesh.material.uniforms.alpha.value = shot ? 0 : ss(0.55, 1, op);
			s.mesh.visible = op > 0.55 && !shot;
			if (s.mesh.visible) bend(s, (X, Y, out) => { const wing = Math.abs(X - 186) / 50; out[0] = at * W + (X - 180) * g[3] - px * 0.42 * W; out[1] = Math.max(g[2], view[1] + 120) + Math.sin(time * 0.7 + g[1] * 7) * 9 - at * 60 + (Y - 375 - wing * wing * flap * 26) * g[3]; });
		}
		const near = (s: Sheet, D: number, wind: number) => bend(s, (X, Y, out) => {
			const g = wind * clamp((1000 - Y) / 190) * 0.7, x0 = X / W, y0 = Y / H, d = D - HERO, f = 1 + zoom * D;
			const x = x0 + (Math.sin(time * 1.25 + x0 * 16 + y0 * 7) + 0.4 * Math.sin(time * 2.9 + x0 * 44)) * g * 0.0075, y = y0 + 0.25 * Math.sin(time * 1.6 + x0 * 25) * g * 0.0042;
			out[0] = (0.44 + (x + px * d - 0.44) * f) * W; out[1] = (0.62 + (y + py * d - 0.62) * f) * H;
		});
		near(tree, 0.57, 1); near(bundle, 0.66, 0);

		// him: turned by hand, in a move, or standing
		const side = Math.round((wrap(-turn.a) / TAU) * VIEWS + VIEWS) % VIEWS;
		if (turn.a && views[side]) show(views[side], !views.includes(shown));
		else if (move && ready(move.clip) && at > 0) show(move.clip.look);
		else if (!move || shown !== move.clip.look) show(ready(idle) ? idle.look : views.includes(shown) || shown === standing ? standing : shown);
		paint.fade.value = Math.min(1, paint.fade.value + dt / (views.includes(shown) ? 0.14 : 0.24));
		if (paint.fade.value === 1) for (const c of Object.values(clips)) if (c.look !== shown && c !== move?.clip) rewind(c);
		if (shown === idle.look && idle.video.paused && !held && !manual) run(idle);
		// put to sleep by the phone in the middle of a move: he goes on
		if (move && move.t > 0.5 && move.clip.video.paused && !move.clip.video.ended && !manual) run(move.clip);
		const track = (move && MOVES[move.name].waist) || [], n = at * 24 - 0.5, key = track.findIndex(([f]) => f > n), [f0, y0] = track[key - 1] ?? [0, 0], [f1, y1] = track[key] ?? [1, 0];
		paint.waist.value = key > 0 ? mix(y0, y1, (n - f0) / (f1 - f0)) : 0;
		const lift = up ? Math.sin(((at - air![0]) / (air![1] - air![0])) * Math.PI) : 0, round = (turned = mix(turned, side ? 1 : 0, 1 - Math.exp(-dt * 14)));
		disc(0, 628, 1163, 62, 9, 0.13, 0.05, 0.09, shut * 0.34); disc(1, 500, 1208, 92, 12, 0.13, 0.05, 0.09, shut * 0.44);
		disc(2, mix(240, 345, round), mix(1290, 1258, round), mix(74, 165, round) * (1 - lift * 0.3), mix(17, 34, round), 0.13, 0.05, 0.09, mix(0.62, 0.4, round) * (1 - lift * 0.5));
		disc(3, 432, 1244, 86 * (1 - lift * 0.3), 16, 0.13, 0.05, 0.09, (1 - round) * 0.58 * (1 - lift * 0.5));
		for (let i = puffs.length; i--;) { const p = puffs[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > 0.6) puffs.splice(i, 1); }
		for (let i = 0; i < 14; i++) { const p = puffs[i]; if (p) disc(4 + i, p.x, p.y, 14 + p.t * 46, 8 + p.t * 26, 0.98, 0.84, 0.66, 0.5 * (1 - p.t / 0.6)); else discs[4 + i].mesh.visible = false; }
		renderer.render(scene, cam);
	}

	// ------------------------------------------------ the loop
	let ratio = Math.min(devicePixelRatio || 1, 2), last = 0, frames = 0, spent = 0, manual = false;
	const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || manual) return; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); frame(0); };
	const tick = (ms: number) => {
		const gap = last ? ms - last : 16;
		last = ms;
		// Like the cards: a device that can't keep up gets fewer pixels, once.
		if (frames < 60 && gap < 200) { spent += gap; if (++frames === 60 && spent / 60 > 40 && ratio > 1) { ratio = 1; fit(); } }
		if (!manual) frame(Math.min(0.05, gap / 1000));
	};
	let seen = false, away = false;
	/** Nothing plays or is drawn while nobody can see him. */
	const wake = () => {
		const on = seen && !away;
		last = 0;
		renderer.setAnimationLoop(on ? tick : null);
		if (on) run(idle); else { end(); idle.video.pause(); }
	};
	const resize = new ResizeObserver(fit), sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); });

	// ------------------------------------------------ touch, mouse, keys
	const aim = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); look.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); look.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 0.7, -1, 1); };
	let tapped = false;
	const drop = (tap: boolean) => (e: PointerEvent) => {
		if (!drag) return;
		tapped = tap && drag.far <= 8;
		if (performance.now() - drag.t > 90) turn.v = 0;
		drag = null;
		turn.held = 0;
		canvas.style.cursor = '';
		if (e.pointerType !== 'mouse') look.tx = look.ty = 0;
	};
	const hands: Partial<Record<keyof HTMLElementEventMap, (e: never) => void>> = {
		pointerdown: (e: PointerEvent) => { if (!e.isPrimary) return; drag = { x: e.clientX, y: e.clientY, x0: e.clientX, t: performance.now(), far: 0 }; turn.v = 0; aim(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* a finger that already left */ } },
		pointermove: (e: PointerEvent) => {
			if (!e.isPrimary) return;
			aim(e);
			if (!drag) return;
			const now = performance.now(), dx = e.clientX - drag.x;
			drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y));
			// up and down scrolls the page, and he goes on with what he does
			if (drag.turns ||= Math.abs(e.clientX - drag.x0) > 8) { still = 0; end(); const a = (dx * TAU) / Math.min(canvas.clientWidth, 460); turn.a += a; turn.v = clamp(mix(turn.v, a / Math.max((now - drag.t) / 1000, 0.008), 0.4), -16, 16); canvas.style.cursor = 'grabbing'; }
			drag.x = e.clientX; drag.t = now; turn.held = 0;
		},
		pointerup: drop(true),
		pointercancel: drop(false),
		// a click, not the finger leaving: every browser lets a clip start from it
		click: () => { if (tapped && !move) play(undefined, true); tapped = false; },
		pointerleave: () => { if (!drag) look.tx = look.ty = 0; },
		keydown: (e: KeyboardEvent) => {
			if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!move) play(undefined, true); }
			if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); end(); turn.v = e.key === 'ArrowLeft' ? -5 : 5; turn.held = 0; }
		}
	};
	for (const [name, f] of Object.entries(hands)) canvas.addEventListener(name, f as EventListener);

	const api = {
		play,
		/** The belt he wears, which is also the one around the window. */
		wear(hex: string, now = false) { ring.to = rgb(hex); if (now) ring.now = [...ring.to]; },
		/** Behind a closed window he rests. */
		hide(yes: boolean) { away = yes; wake(); },
		open(to: boolean) { win.to = to ? 1 : 0; },
		start() { fit(); run(idle); resize.observe(canvas); sight.observe(canvas); },
		/** The moment you see, 1080 by 1920, without the words. */
		still(inside: boolean) {
			const open = win.open;
			const out = document.createElement('canvas');
			out.width = 1080; out.height = 1920;
			win.open = inside ? 1 : 0; shot = { w: 360, h: 640, top: 78, foot: 196 };
			renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
			try { frame(0); out.getContext('2d')!.drawImage(canvas, 0, 0); } finally { shot = null; win.open = open; renderer.setPixelRatio(ratio); fit(); }
			return out;
		},
		/** For checks: step the clock by hand. */
		step(seconds: number, n = 1) { manual = true; for (let i = 0; i < n; i++) frame(seconds / n); },
		turn, win,
		stop() {
			if (gone) return;
			resize.disconnect(); sight.disconnect();
			renderer.setAnimationLoop(null);
			for (const [name, f] of Object.entries(hands)) canvas.removeEventListener(name, f as EventListener);
			stopParts();
		}
	};
	return api;
}
