import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// The Avatar on the You page: a 3D body with a painted skin, in front of a painted world. Import it with `import()` from
// a mounted component, like cards3d.ts, so no other page pays for it.
// Units are the painting's own: 787 wide, 1400 high, y downwards. The camera has no perspective; the world's depth map gives the distances.

const W = 787, H = 1400, TAU = Math.PI * 2;
/** Where he stands in the painting, and how many of its units a metre is. */
const FEET = [345, 1282], METRE = 520, TALL = 1.7;
/** How near he is in the depth map: 0 the horizon, 1 the lens. */
const HERO = 0.72;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** Rises from a to b, falls from c to d. */
const up = (t: number, a: number, b: number, c: number, d: number) => ss(a, b, t) * (1 - ss(c, d, t));
const hump = (t: number, a: number, len: number) => Math.sin(clamp((t - a) / len) * Math.PI);
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** What a move can set. Angles in radians, distances in metres. Everything goes back to zero by itself. */
const zero = () => ({ hop: 0, squat: 0, spin: 0, bow: 0, lean: 0, twist: 0, nod: 0, tilt: 0, face: 0, brow: 0, gx: 0, gy: 0, stance: 0, tie: 0, tug: 0, wide: 0, flap: 0, scratch: 0, step: 0 });
type Pose = ReturnType<typeof zero>;

/** A white belt's moves: shy and curious. He tries, wobbles, and is a little surprised when it works. */
const MOVES: Record<string, [number, (t: number, p: Pose) => void]> = {
	'Ties his belt': [3.9, (t, p) => { p.tie = up(t, 0.1, 0.55, 2.35, 2.9); p.tug = hump(t, 0.75, 0.42) + hump(t, 1.35, 0.6) * 1.3; p.nod = up(t, 0.15, 0.6, 2.1, 2.6) * 0.42; p.gy = up(t, 0.1, 0.35, 2.1, 2.3); p.bow = p.tie * 0.12; p.squat = p.tug * 0.02; p.brow = up(t, 2.4, 2.6, 3.2, 3.6) * 1.1; }],
	'Looks around': [3.8, (t, p) => { p.gx = -up(t, 0.1, 0.3, 1.25, 1.5) + up(t, 1.35, 1.6, 2.7, 3); p.face = -up(t, 0.3, 0.8, 1.3, 1.8) * 0.8 + up(t, 1.5, 2.1, 2.7, 3.3) * 0.85; p.twist = p.face * 0.32; p.tilt = p.face * 0.12; p.brow = up(t, 1.7, 1.95, 2.7, 3.1); }],
	'Tries to balance': [3.6, (t, p) => { const w = up(t, 0.2, 0.7, 2.2, 2.7); p.step = w; p.wide = w; p.flap = w * Math.sin(t * 8.5); p.lean = w * Math.sin((t - 0.2) * 5) * 0.13; p.tilt = -p.lean * 0.8; p.brow = w; p.gy = w * 0.6; p.squat = up(t, 2.45, 2.65, 2.7, 3.1) * 0.05; }],
	'Small hop': [2.5, (t, p) => { p.squat = up(t, 0.12, 0.5, 0.56, 0.68) * 0.16 + up(t, 1.02, 1.12, 1.16, 1.6) * 0.17; p.hop = hump(t, 0.62, 0.42) * 0.16; p.bow = p.squat * 1.3; p.nod = -p.squat; p.wide = up(t, 0.55, 0.78, 0.95, 1.45) * 0.75; p.brow = up(t, 0.6, 0.75, 2, 2.4) * 1.2; p.gy = up(t, 0.1, 0.3, 0.5, 0.7); }],
	'Tries the stance': [4.4, (t, p) => { p.stance = up(t, 0.1, 0.8, 3, 3.9); p.brow = up(t, 2.6, 2.9, 3.6, 4.1); p.gx = up(t, 2, 2.2, 2.7, 3) * -1; p.tilt = up(t, 2, 2.3, 2.7, 3.1) * 0.1; }],
	'Where do I go?': [4.2, (t, p) => { p.spin = Math.PI * (ss(0.9, 1.75, t) + ss(2.6, 3.45, t)); p.scratch = up(t, 0.1, 0.6, 0.75, 1.1) + up(t, 1.6, 2, 2.4, 2.9); p.hop = (Math.abs(Math.sin(clamp((t - 0.9) / 0.85) * TAU)) + Math.abs(Math.sin(clamp((t - 2.6) / 0.85) * TAU))) * 0.014; p.tilt = up(t, 1.6, 1.9, 2.3, 2.7) * 0.2; p.brow = up(t, 3.4, 3.6, 3.8, 4.1); }]
};
export const MOVE_NAMES = Object.keys(MOVES);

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
// `rest` is a point's place on the standing body, whatever the skeleton does: the face and the belt are found by it.
const SKIN = `#include <common>
#include <skinning_pars_vertex>
uniform mat4 toRest;uniform float fat;varying vec2 v;varying vec3 rest,vN;varying float front;
void main(){v=uv;rest=(toRest*vec4(position,1.)).xyz;front=normal.z;
#include <skinbase_vertex>
#include <begin_vertex>
#include <beginnormal_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vN=normalize(normalMatrix*objectNormal);vec4 m=modelViewMatrix*vec4(transformed,1.);m.xyz+=vN*fat;m.z-=fat*5.;gl_Position=projectionMatrix*m;}`;
const BODY = `varying vec2 v;varying vec3 rest,vN;varying float front;uniform sampler2D map,face;uniform vec2 eyes;uniform float brow,blink,light;uniform vec3 belt;
float blob(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return exp(-dot(q,q));}
void main(){vec3 c=texture2D(map,v).rgb;
// the drawing's own face, so the eyes look, blink and worry without a bone in them
vec2 p=vec2(600.+1500.*rest.x,900.-1500.*(rest.y-.58)),L=vec2(569.5,175.),R=vec2(630.,175.);
float on=smoothstep(74.,62.,abs(p.x-600.))*smoothstep(112.,124.,p.y)*smoothstep(318.,300.,p.y)*smoothstep(-.02,.0,rest.z)*smoothstep(-.35,-.1,front);
if(on>0.){vec2 q=p;vec2 a=(p-L)/vec2(12.,8.5),b=(p-R)/vec2(12.,8.5);float ka=exp(-pow(dot(a,a),2.)),kb=exp(-pow(dot(b,b),2.));q-=max(ka,kb)*eyes;
q.y+=brow*(blob(p,vec2(587.,146.),vec2(17.,11.))+blob(p,vec2(613.,144.),vec2(17.,11.)))*5.;
vec3 f=texture2D(face,(q-vec2(480.,90.))/240.).rgb;
vec2 e=p.x<600.?p-L:p-R;float lid=1.-smoothstep(.8,1.,length(e/vec2(19.,11.5))),low=mix(-12.,5.,blink)-e.x*e.x*.012;
vec3 skin=texture2D(face,(vec2(p.x,160.)-vec2(480.,90.))/240.).rgb;f=mix(f,skin*.93,lid*step(.01,blink)*smoothstep(low+1.,low-1.,e.y));f=mix(f,vec3(.16,.08,.06),lid*step(.01,blink)*smoothstep(2.2,.8,abs(e.y-low)));
c=mix(c,f,on);}
// the cloth of his belt takes the colour of the belt he wears
float lum=dot(c,vec3(.3,.6,.1)),cloth=smoothstep(.3,.42,lum)*smoothstep(.17,.1,c.r-c.b)*smoothstep(.672,.66,rest.y)*step(.48,rest.y)*step(abs(rest.x),.105);
c=mix(c,belt*(.25+lum*.95)+max(0.,lum-.78)*.5*(1.-dot(belt,vec3(.33))),cloth*step(dot(belt,vec3(.3,.6,.1)),.93));
vec3 n=normalize(vN);float rim=1.-abs(n.z);
c*=1.-vec3(.34,.28,.16)*smoothstep(.25,1.,rim)*smoothstep(.0,.8,dot(n.xy,vec2(.76,-.65)));
c+=vec3(1.,.6,.26)*light*smoothstep(.5,.86,rim)*smoothstep(.15,.65,dot(n.xy,vec2(-.72,.69)))*.62;
gl_FragColor=vec4(c,1.);}`;
const INK = 'uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}';

/** The parts of the painting that are cut out, and where they sit in it. */
const CUT = { gull: [129.62, 337.95, 229.93, 411.5], sap: [527.75, 764.88, 734.53, 1174.84], bag: [409.96, 1084.83, 559.64, 1224.74] } as const;

type Sheet = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; at: Float32Array };
type Bend = (x: number, y: number, out: [number, number]) => void;

export type Avatar = Awaited<ReturnType<typeof mountAvatar>>;

/** `room` gives the space the page keeps free above and below him, in CSS pixels. */
export async function mountAvatar(canvas: HTMLCanvasElement, base: string, room: () => { top: number; foot: number }, onmove: (name: string | null) => void) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the pictures are shown as painted, nothing is converted
	const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, -1, -4000, 4000);
	const textures: THREE.Texture[] = [];
	const picture = async (name: string, straight = false) => {
		const t = await new THREE.TextureLoader().loadAsync(`${base}-${name}`);
		t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.premultiplyAlpha = !straight; t.needsUpdate = true;
		textures.push(t);
		return t;
	};
	let gone = false;
	const stopParts = () => {
		gone = true;
		scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
		textures.forEach((t) => t.dispose());
		renderer.dispose();
		renderer.forceContextLoss();
	};

	// The app's content policy blocks WebAssembly and blob: links, so the body is not packed and its skin is a file of its own.
	let made;
	try {
		made = await Promise.all([picture('plate.webp'), picture('depth.png', true), picture('gull.webp'), picture('sap.webp'), picture('bag.webp'), picture('face.webp'), picture('him.webp'), new GLTFLoader().loadAsync(`${base}-him.glb`)]);
	} catch (error) {
		stopParts();
		throw error;
	}
	const [plate, depth, gull, sap, bag, face, paint, body] = made;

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
	const him = new THREE.Group(), inner = body.scene;
	him.add(inner);
	scene.add(him);
	let skinned: THREE.SkinnedMesh | null = null;
	const bones: Record<string, THREE.Bone> = {};
	inner.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skinned = o; if (o instanceof THREE.Bone) bones[o.name] = o; });
	if (!skinned) { stopParts(); throw new Error('No body in the file'); }
	const skin = skinned as THREE.SkinnedMesh;
	paint.generateMipmaps = true; paint.minFilter = THREE.LinearMipmapLinearFilter; paint.anisotropy = 4;
	(skin.material as THREE.Material).dispose();
	// The body's box in the file against its real size gives every point's place on the standing body.
	skin.geometry.computeBoundingBox();
	const file = skin.geometry.boundingBox!, small = [-0.30563, 0, -0.09537], big = [0.30539, 1.15228, 0.12372];
	const toRest = new THREE.Matrix4(), size = [0, 1, 2].map((i) => (big[i] - small[i]) / (file.max.getComponent(i) - file.min.getComponent(i)));
	toRest.makeScale(size[0], size[1], size[2]).setPosition(small[0] - file.min.x * size[0], small[1] - file.min.y * size[1], small[2] - file.min.z * size[2]);
	const look3 = { map: { value: paint }, face: { value: face }, toRest: { value: toRest }, fat: { value: 0 }, eyes: { value: new THREE.Vector2() }, brow: { value: 0 }, blink: { value: 0 }, light: { value: 1 }, belt: { value: new THREE.Vector3(1, 1, 1) } };
	skin.material = new THREE.ShaderMaterial({ uniforms: look3, vertexShader: SKIN, fragmentShader: BODY, transparent: true });
	skin.frustumCulled = false;
	skin.renderOrder = 5;
	const line = new THREE.SkinnedMesh(skin.geometry, new THREE.ShaderMaterial({ uniforms: { toRest: { value: toRest }, fat: { value: 1.5 }, ink: { value: new THREE.Vector3(0.12, 0.06, 0.06) } }, vertexShader: SKIN, fragmentShader: INK, side: THREE.BackSide, transparent: true }));
	line.bind(skin.skeleton, skin.bindMatrix);
	line.frustumCulled = false;
	line.renderOrder = 4;
	skin.parent!.add(line);
	const mixer = new THREE.AnimationMixer(inner), stand = Object.values(bones).map((b) => ({ b, q: b.quaternion.clone(), p: b.position.clone(), q2: new THREE.Quaternion(), p2: new THREE.Vector3() }));
	const clip = body.animations[0] && mixer.clipAction(body.animations[0]);
	clip?.play();

	// The skeleton is moved in the body's own directions (x his left, y up, z forward), whatever way each bone points.
	const Q = new THREE.Quaternion(), P1 = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Vector3(), V = new THREE.Vector3(), U = new THREE.Vector3(), N = new THREE.Vector3();
	const parentTurn = (b: THREE.Object3D) => { b.parent!.updateWorldMatrix(true, false); return b.parent!.getWorldQuaternion(P1); };
	/** Turns a bone by a rotation given in the body's directions. */
	function turnBone(b: THREE.Bone, by: THREE.Quaternion) { const p = parentTurn(b); b.quaternion.premultiply(p).premultiply(by).premultiply(p.invert()); b.updateWorldMatrix(false, false); }
	const rot = (name: string, x: number, y: number, z: number) => turnBone(bones[name], Q.setFromEuler(E.set(x, y, z)));
	const place = (name: string, out: THREE.Vector3) => { bones[name].updateWorldMatrix(true, false); return out.setFromMatrixPosition(bones[name].matrixWorld); };
	/** Two bones reach for a point. `pole` is the side the elbow or knee goes to. */
	function reach(upper: string, lower: string, end: string, target: THREE.Vector3, pole: THREE.Vector3) {
		place(upper, A); place(lower, B); place(end, C);
		const l1 = A.distanceTo(B), l2 = B.distanceTo(C), d = clamp(A.distanceTo(target), 0.05, (l1 + l2) * 0.998);
		const dir = V.copy(target).sub(A).normalize(), out = N.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
		const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), knee = U.copy(A).addScaledVector(dir, cos * l1).addScaledVector(out, Math.sqrt(1 - cos * cos) * l1);
		turnBone(bones[upper], Q.setFromUnitVectors(B.sub(A).normalize(), knee.clone().sub(A).normalize()));
		place(lower, B); place(end, C);
		turnBone(bones[lower], Q.setFromUnitVectors(C.sub(B).normalize(), T.copy(target).sub(B).normalize()));
	}
	const keep = (name: string) => { bones[name].updateWorldMatrix(true, false); return bones[name].getWorldQuaternion(new THREE.Quaternion()); };
	const putBack = (name: string, was: THREE.Quaternion) => { bones[name].quaternion.copy(parentTurn(bones[name]).invert().multiply(was)); bones[name].updateWorldMatrix(false, false); };
	const FWD = new THREE.Vector3(0, 0, 1), foot = { L: new THREE.Vector3(), R: new THREE.Vector3() }, hand = { L: new THREE.Vector3(), R: new THREE.Vector3() };
	for (const s of stand) { s.b.quaternion.copy(s.q); s.b.position.copy(s.p); }
	inner.updateWorldMatrix(true, true);
	const home = { L: place('LeftFoot', new THREE.Vector3()), R: place('RightFoot', new THREE.Vector3()), hips: bones.Hips.position.clone() };
	const flatL = keep('LeftFoot'), flatR = keep('RightFoot');

	// ------------------------------------------------ state
	let time = 0, still = 0, blinkAt = 2.2, blink = 0, order = 0, landed = 0, wasUp = false, shot: { w: number; h: number; top: number; foot: number } | null = null;
	let move: { name: string; t: number } | null = null, drag: { x: number; y: number; x0: number; t: number; far: number } | null = null, pose = zero();
	const look = { x: 0, y: 0, tx: 0, ty: 0 }, turn = { a: 0, v: 0, held: 0 }, win = { open: 0, to: 0, v: 0 }, view = [0, 0, W, H], puffs: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
	const ring = { now: [1, 1, 1], to: [1, 1, 1] }, waist = { now: [1, 1, 1], to: [1, 1, 1] };
	const ease = (o: typeof ring, dt: number, u: THREE.Vector3) => { for (let i = 0; i < 3; i++) o.now[i] = mix(o.now[i], o.to[i], 1 - Math.exp(-dt * 9)); u.set(o.now[0], o.now[1], o.now[2]); };
	function end() { if (move) onmove(null); move = null; }
	function play(name = MOVE_NAMES[order % MOVE_NAMES.length]) {
		if (!MOVES[name]) return;
		order = MOVE_NAMES.indexOf(name) + 1;
		turn.a = turn.v = still = 0;
		move = { name, t: 0 };
		onmove(name);
	}

	function poseBody(dt: number) {
		const p = pose, breath = Math.sin(time * 1.9), sway = Math.sin(time * 0.8);
		// the stance he learns, only as much of it as the move asks for
		if (p.stance > 0.001 && clip) { mixer.update(dt); for (const s of stand) { s.q2.copy(s.b.quaternion); s.p2.copy(s.b.position); } }
		for (const s of stand) { s.b.quaternion.copy(s.q); s.b.position.copy(s.p); }
		inner.position.y = p.hop;
		him.updateMatrixWorld(true);
		// weight from foot to foot, knees never locked
		const drop = 0.018 + p.squat + (breath * 0.5 + 0.5) * 0.004;
		bones.Hips.position.set(home.hips.x + sway * 0.014 + p.lean * 0.25 + p.step * 0.05, home.hips.y - drop, home.hips.z - p.squat * 0.35);
		rot('Hips', p.squat * 0.5, p.twist * 0.3, sway * 0.012 - p.lean * 0.4);
		rot('Spine02', 0.03 + p.bow * 0.5 + p.squat * 0.6, p.twist * 0.35 + look.x * 0.05, -sway * 0.016 - p.lean * 0.3);
		rot('Spine01', 0.035 + p.bow * 0.5 + breath * 0.008, p.twist * 0.35 + look.x * 0.06, -p.lean * 0.3);
		rot('Spine', 0.03 - breath * 0.012, look.x * 0.05, p.lean * 0.3);
		rot('neck', 0.05 + p.nod * 0.4 + look.y * 0.08, p.face * 0.4 + look.x * 0.16, p.tilt * 0.4);
		rot('Head', -0.04 + p.nod * 0.6 + look.y * 0.14 + Math.sin(time * 0.6) * 0.012, p.face * 0.6 + look.x * 0.26, p.tilt * 0.6 + Math.sin(time * 0.8 + 1) * 0.018);
		// feet stay where they stand
		foot.L.copy(home.L); foot.R.copy(home.R);
		for (const f of [foot.L, foot.R]) { f.x *= 0.86; f.y += p.hop; }
		foot.L.y += p.step * 0.13; foot.L.z += p.step * 0.1; foot.L.x -= p.step * 0.03;
		foot.L.y -= p.hop > 0.03 ? 0.02 : 0;
		reach('LeftUpLeg', 'LeftLeg', 'LeftFoot', foot.L, FWD);
		reach('RightUpLeg', 'RightLeg', 'RightFoot', foot.R, FWD);
		putBack('LeftFoot', flatL); putBack('RightFoot', flatR);
		// hands: one hangs, one holds the end of a belt that will not stay tied
		const w = p.wide, k = p.tie, s = p.scratch, tug = p.tug * 0.075;
		hand.L.set(0.265 + breath * 0.004, 0.86 + breath * 0.006, 0.09 + Math.sin(time * 1.1) * 0.012);
		hand.R.set(-0.17, 0.955 + breath * 0.006, 0.17 + Math.sin(time * 1.4) * 0.006);
		hand.L.lerp(T.set(0.5 , 1.13 + p.flap * 0.1, 0.08), w); hand.R.lerp(T.set(-0.5, 1.13 - p.flap * 0.1, 0.08), w);
		hand.L.lerp(T.set(0.085 + tug, 0.965 + tug * 0.3, 0.2 + tug * 0.3), k); hand.R.lerp(T.set(-0.085 - tug, 0.965 + tug * 0.3, 0.2 + tug * 0.3), k);
		hand.R.lerp(T.set(-0.15, 1.56 + Math.sin(time * 17) * 0.012 * s, 0.0), s);
		const lower = -drop * 0.8 + p.hop;
		for (const h of [hand.L, hand.R]) { h.y += lower; h.x += p.lean * 0.5; }
		reach('LeftArm', 'LeftForeArm', 'LeftHand', hand.L, V.set(0.75, -0.25, -0.7).clone());
		reach('RightArm', 'RightForeArm', 'RightHand', hand.R, V.set(-0.75, -0.25 + s * 0.4, -0.7 + s * 0.6).clone());
		if (p.stance > 0.001 && clip) for (const o of stand) { o.b.quaternion.slerp(o.q2, p.stance); o.b.position.lerp(o.p2, p.stance); }
	}

	function frame(dt: number) {
		time += dt;
		pose = zero();
		if (move) {
			move.t += dt;
			const [len, f] = MOVES[move.name];
			f(move.t, pose);
			const air = pose.hop > 0.03;
			if (wasUp && !air) { landed = 1; for (let i = 0; i < 12; i++) puffs.push({ x: FEET[0] + (i - 5.5) * 24, y: 1276 + Math.random() * 12, vx: (i - 5.5) * 15, vy: -12 - Math.random() * 26, t: 0 }); }
			wasUp = air;
			if (move.t >= len) end();
		} else if (!drag && Math.abs(wrap(turn.a)) < 0.05) { still += dt; if (still >= 3) play(); }
		landed *= Math.exp(-dt * 9);
		// turned by hand he keeps the finger's speed, then faces you again
		if (!drag) {
			turn.a += turn.v * dt; turn.v *= Math.exp(-dt * 3.2); turn.held += dt;
			if (Math.abs(turn.v) < 1.2 && turn.held > 1.1) { turn.a = wrap(turn.a) * Math.exp(-dt * 5.5); if (Math.abs(turn.a) < 0.004) turn.a = 0; }
		}
		const e = 1 - Math.exp(-dt * 6);
		look.x += (look.tx - look.x) * e; look.y += (look.ty - look.y) * e;
		blinkAt -= dt;
		if (blinkAt < 0) { blink = 0.18; blinkAt = 2 + Math.random() * 3.4; }
		blink = Math.max(0, blink - dt);
		win.v += ((win.to - win.open) * 60 - win.v * 14.5) * dt; // a spring, so it can be turned back half way
		win.open += win.v * dt;
		ease(ring, dt, world.belt.value); ease(waist, dt, look3.belt.value);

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

		// him
		pose.hop *= clamp((372 - view[1]) / 125, 0.15, 1); // never out of the top of the picture
		him.position.set(0, 0, 0); him.rotation.set(0, 0, 0); him.scale.setScalar(1);
		poseBody(dt);
		const yaw = 0.2 * (1 - pose.stance) + turn.a + pose.spin, lift = 1 - clamp(pose.hop * 2);
		him.rotation.set(0.1, yaw, 0, 'XYZ'); him.scale.setScalar(METRE);
		him.position.set(FEET[0], -FEET[1], 0);
		him.updateMatrixWorld(true);
		disc(0, 628, 1163, 62, 9, 0.13, 0.05, 0.09, shut * 0.34); disc(1, 500, 1208, 92, 12, 0.13, 0.05, 0.09, shut * 0.44);
		for (const [i, n] of ['LeftFoot', 'RightFoot'].entries()) { const f = T.setFromMatrixPosition(bones[n].matrixWorld), a = bones[n === 'LeftFoot' ? 'LeftToeBase' : 'RightToeBase'], q = V.setFromMatrixPosition(a.matrixWorld); disc(2 + i, (f.x + q.x) / 2, -Math.min(f.y, q.y) + 24 + pose.hop * METRE, 74 * (0.8 + 0.25 * lift), 15 * lift + 5, 0.13, 0.05, 0.09, 0.62 * lift); }
		const g = Math.sin(time * 0.37) + Math.sin(time * 0.83 + 1), idle = move || drag ? 0 : ss(0.9, 1.3, Math.abs(g)) * Math.sign(g) * 0.7;
		look3.eyes.value.set(clamp(look.x * 1.2 + idle + pose.gx, -1, 1) * 4.6, clamp(look.y + pose.gy, -1, 1) * 2.6);
		look3.brow.value = pose.brow; look3.blink.value = Math.sin(clamp(blink / 0.18) * Math.PI);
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
	const resize = new ResizeObserver(fit), sight = new IntersectionObserver(([entry]) => { last = 0; renderer.setAnimationLoop(entry.isIntersecting ? tick : null); });

	// ------------------------------------------------ touch, mouse, keys
	const aim = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); look.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); look.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 0.7, -1, 1); };
	const drop = (tap: boolean) => (e: PointerEvent) => {
		if (!drag) return;
		if (tap && drag.far <= 8 && !move) play();
		if (performance.now() - drag.t > 90) turn.v = 0;
		drag = null;
		turn.held = still = 0;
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
			if (drag.far > 8) { end(); const a = (dx * TAU) / Math.min(canvas.clientWidth, 460); turn.a += a; turn.v = clamp(mix(turn.v, a / Math.max((now - drag.t) / 1000, 0.008), 0.4), -16, 16); canvas.style.cursor = 'grabbing'; }
			drag.x = e.clientX; drag.t = now; still = turn.held = 0;
		},
		pointerup: drop(true),
		pointercancel: drop(false),
		pointerleave: () => { if (!drag) look.tx = look.ty = 0; },
		keydown: (e: KeyboardEvent) => {
			if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!move) play(); }
			if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); end(); turn.v = e.key === 'ArrowLeft' ? -5 : 5; turn.held = 0; }
		}
	};
	for (const [name, f] of Object.entries(hands)) canvas.addEventListener(name, f as EventListener);

	const api = {
		play,
		/** The belt around the window, and the one he wears. A belt he hasn't won only shows around the window. */
		wear(ringHex: string, waistHex: string, now = false) { ring.to = rgb(ringHex); waist.to = rgb(waistHex); if (now) { ring.now = [...ring.to]; waist.now = [...waist.to]; } },
		open(to: boolean) { win.to = to ? 1 : 0; },
		start() { fit(); resize.observe(canvas); sight.observe(canvas); },
		/** The moment you see, 1080 by 1920, without the words. */
		still(inside: boolean) {
			const open = win.open;
			const out = document.createElement('canvas');
			out.width = 1080; out.height = 1920;
			win.open = inside ? 1 : 0; blink = 0; shot = { w: 360, h: 640, top: 78, foot: 196 };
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
			skin.skeleton.dispose();
			stopParts();
		}
	};
	return api;
}
