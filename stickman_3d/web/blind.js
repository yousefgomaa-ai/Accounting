import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920, FPS = 60, DUR = 48;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rm = (a, b, x) => clamp((x - a) / (b - a));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 1500);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.55, 0.75, 0.8));
composer.addPass(new OutputPass());

function tex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
function noiseTex(base, v, rep, n = 3000) { return tex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const a = rnd(i * 3.1) * 2 * v - v; g.fillStyle = a > 0 ? `rgba(255,255,255,${a / 255})` : `rgba(0,0,0,${-a / 255})`; const s = 1 + rnd(i * 7.7) * 5; g.fillRect(rnd(i * 1.3) * w, rnd(i * 2.9) * h, s, s); } }, rep); }
function skyTex(c0, c1, c2) { return tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c0); gr.addColorStop(0.5, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o));
const basic = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.color.setRGB(r, g, b); return m; };
function mesh(geo, m, p, parent, cast = true, recv = true) { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); o.castShadow = cast; o.receiveShadow = recv; if (parent) parent.add(o); return o; }
const glowTex = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
function glow(col, size, p, op = 1, parent = scene) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: op, transparent: true })); s.scale.set(size, size, 1); s.position.set(...p); parent.add(s); return s; }

// ---------------------------------------------------------------- constants & timeline
const EDGE = 75, G1 = 22, G2 = 40;
const HT = { run0: 27.0, runV: 6.5, xRun: 72.6, tTurn: 25.2, tRip: 23.9 };
const T_DAWN = [37, 46], T_END = 44.2;

// ---------------------------------------------------------------- sky / lights
const skyMat = () => new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, transparent: true });
const skyN = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), skyMat()); skyN.material.map = skyTex('#05080f', '#0d1a33', '#2a3f66'); skyN.renderOrder = -10;
const skyD = new THREE.Mesh(new THREE.SphereGeometry(890, 24, 16), skyMat()); skyD.material.map = skyTex('#3a5088', '#f08a5c', '#ffd7a0'); skyD.renderOrder = -9; skyD.material.opacity = 0;
scene.add(skyN, skyD);
scene.fog = new THREE.FogExp2(0x0b1426, 0.011);
const hemi = new THREE.HemisphereLight(0x6f8fc8, 0x141a28, 0.7);
const key = new THREE.DirectionalLight(0x8fb0ff, 2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
const rim = new THREE.DirectionalLight(0x4a6aa8, 0.9);
const hlight = new THREE.PointLight(0xdfe8ff, 2.5, 7, 1.6);
scene.add(hemi, key, key.target, rim, hlight);
const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 40), basic(2.6, 2.7, 3.0, { fog: false, transparent: true })); moon.position.set(120, 120, -300); moon.lookAt(0, 0, 0); scene.add(moon);
const moonG = glow(0x9fb8ff, 160, [120, 120, -298], 0.7);
const sunD = new THREE.Mesh(new THREE.CircleGeometry(26, 40), basic(3.2, 2.3, 1.2, { fog: false, transparent: true })); sunD.position.set(-380, 28, -20); sunD.lookAt(0, 0, 0); scene.add(sunD); sunD.material.opacity = 0;
const sunG = glow(0xff9a50, 300, [-376, 28, -20], 0, scene);

// ---------------------------------------------------------------- world
const SLAB = mesh(new THREE.BoxGeometry(260, 4, 13), mat(0x232b3c, { map: noiseTex('#232b3c', 30, [40, 3]), roughness: 0.9 }), [-5, -2.05, 0], scene);
const wet = new THREE.Mesh(new THREE.PlaneGeometry(260, 13), new THREE.MeshStandardMaterial({ color: 0x2a3548, map: noiseTex('#2a3548', 30, [40, 3], 4000), roughness: 0.95, metalness: 0 })); wet.rotation.x = -Math.PI / 2; wet.position.set(-5, 0.012, 0); wet.receiveShadow = true; scene.add(wet);
for (let i = 0; i < 130; i++) { const m = mesh(new THREE.BoxGeometry(2.2 + rnd(i) * 3, 0.5 + rnd(i + 1) * 1.1, 0.5), mat(0x1b2332), [-130 + i * 2.1, -0.2, (i % 2 ? 1 : -1) * 6.6], scene); }
// cliff lip debris
for (let i = 0; i < 14; i++) mesh(new THREE.DodecahedronGeometry(0.25 + rnd(i) * 0.4, 0), mat(0x2a3346, { flatShading: true }), [EDGE - 0.5 + rnd(i + 3) * 1.2, 0.1, (rnd(i + 9) - 0.5) * 11], scene);
// lamps along the path
for (let i = 0; i < 16; i++) for (const z of [-8.6, 8.6]) { const x = -70 + i * 10; mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), mat(0x2b3550), [x, 1.3, z], scene); glow(0xffc070, 2.6, [x, 2.75, z], 0.9); mesh(new THREE.SphereGeometry(0.12, 8, 6), basic(4, 2.6, 1), [x, 2.75, z], scene, false, false); }
// mountains
for (let i = 0; i < 30; i++) { const side = i % 2 ? 1 : -1, z = side * (45 + rnd(i) * 120), x = -150 + rnd(i + 3) * 330, h = 30 + rnd(i + 5) * 70; mesh(new THREE.ConeGeometry(18 + rnd(i) * 26, h, 6), mat(0x131c30 + (i % 3) * 0x040506, { flatShading: true }), [x, h / 2 - 40, z], scene, false, false); }
for (let i = 0; i < 14; i++) mesh(new THREE.ConeGeometry(25 + rnd(i) * 25, 60 + rnd(i + 1) * 40, 6), mat(0x0f1728, { flatShading: true }), [EDGE + 40 + rnd(i) * 220, -15 + rnd(i + 2) * 10, -120 + rnd(i + 4) * 240], scene, false, false);
mesh(new THREE.PlaneGeometry(1600, 1600), mat(0x070b16, { roughness: 1 }), [0, -70, 0], scene, false, false).rotation.x = -Math.PI / 2;
for (let i = 0; i < 18; i++) { const r = mesh(new THREE.DodecahedronGeometry(1 + rnd(i) * 3, 0), mat(0x1a2236, { flatShading: true }), [EDGE + 6 + rnd(i) * 80, -4 - rnd(i + 3) * 40, (rnd(i + 5) - 0.5) * 60], scene, false, false); r.userData.sp = rnd(i + 9); }
// skyline
for (let i = 0; i < 70; i++) { const h = 8 + rnd(i) * 55, x = -170 + i * 6.5, w = 3 + rnd(i + 1) * 5; mesh(new THREE.BoxGeometry(w, h, 4 + rnd(i + 2) * 4), mat(0x0f1828, { roughness: 1 }), [x, h / 2 - 3, -95 - rnd(i + 3) * 25], scene, false, false); if (i % 3 == 0) mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), basic(3, 0.1, 0.1), [x, h - 2.5, -92.5 - rnd(i + 3) * 25], scene, false, false); }
// gates
const ribbonStrips = [];
function gate(x) {
  const g = new THREE.Group(); g.position.x = x; scene.add(g);
  const sm = mat(0x39425a, { map: noiseTex('#39425a', 34, [1, 1]), roughness: 0.8 });
  for (const z of [-6.2, 6.2]) { mesh(new THREE.BoxGeometry(1.3, 6.2, 1.3), sm, [0, 3.1, z], g); mesh(new THREE.BoxGeometry(1.8, 0.4, 1.8), sm, [0, 6.3, z], g); }
  mesh(new THREE.BoxGeometry(1.5, 1.1, 14.4), sm, [0, 6.7, 0], g);
  mesh(new THREE.BoxGeometry(1.8, 0.3, 15), sm, [0, 7.4, 0], g);
  for (let k = 0; k < 26; k++) { const s = mesh(new THREE.BoxGeometry(0.04, 1.3, 0.12), basic(2.4, 0.1, 0.12, { transparent: true, opacity: 0.45 }), [0, 5.6, -5.9 + k * 0.47], g, false, false); ribbonStrips.push(s); }
  const rl = new THREE.PointLight(0xff2020, 25, 14, 1.6); rl.position.set(0, 4, 0); g.add(rl); glow(0xff3030, 9, [0, 4.4, 0], 0.5, g);
}
gate(G1); gate(G2);

// ---------------------------------------------------------------- agents (stick figures, instanced)
const N = 600, BONES = 13;
const limbs = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: 0x05070c }), N * BONES);
const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: 0x05070c }), N);
const bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 20), new THREE.MeshBasicMaterial(), N);
const tails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), N);
for (const m of [limbs, heads, bands, tails]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); scene.add(m); }
limbs.castShadow = heads.castShadow = true;
const AG = [];
{
  AG.push({ hero: true, x0: 7, v: 3.0, z: 0.4, s: 1.3, refuse: false, seed: 0, ed: 0 });
  for (let i = 1; i < N; i++) { const row = Math.floor(i / 12), lane = i % 12; const a = { hero: false, x0: 17 - row * 0.85 + (rnd(i * 2.3) - 0.5) * 0.25, v: 3.0, z: (lane - 5.5) * 0.98 + (rnd(i * 7.7) - 0.5) * 0.2, s: 0.97 + 0.08 * rnd(i * 3.3), refuse: rnd(i * 9.1) > 0.5, seed: i, ed: rnd(i * 11) * 0.5 }; if (Math.abs(a.z - 0.4) < 0.7 && Math.abs(a.x0 - 7) < 0.6) a.z += 1.5; AG.push(a); }
  for (const a of AG) {
    a.tf = (EDGE + a.ed - a.x0) / a.v; a.tg1 = a.x0 < G1 ? (G1 - a.x0) / a.v : -1; a.tg2 = a.x0 < G2 ? (G2 - a.x0) / a.v : -1;
    a.tr = Infinity; a.fall = Infinity; a.g = 0.26 + 0.1 * rnd(a.seed * 13.7); a.sg = rnd(a.seed * 4.4) < 0.5 ? 1 : -1;
    if (a.hero) { a.tf = Infinity; a.band = [a.tg1, HT.tRip]; continue; }
    const tm = (HT.xRun + HT.runV * HT.run0 - a.x0) / (HT.runV + a.v); a.tm = tm;
    if (!a.refuse && tm < a.tf) { a.tr = tm + 0.1 * rnd(a.seed); a.xr = a.x0 + a.v * a.tr; a.fall = Infinity; } else a.fall = a.tf;
    a.band = [a.tg1, a.tr];
  }
}
const hero = AG[0];
const heroX = t => t < 22 ? 7 + 3 * t : t < 22.6 ? 73 + 1.4 * sstep((t - 22) / 0.6) : t < 23.9 ? 74.4 + 0.1 * Math.sin((t - 22.6) * 9) : t < 25.2 ? lerp(74.4, 72.6, sstep((t - 23.9) / 1.3)) : t < HT.run0 ? 72.6 : (t < 38.2 ? 72.6 - HT.runV * (t - HT.run0) : 72.6 - HT.runV * 11.2 - 2.4 * (t - 38.2));
const heroYaw = t => t < HT.tTurn ? 0 : Math.PI * sstep((t - HT.tTurn) / 0.7);
function agentState(a, t) { // -> {x,y,yaw,th,mode}
  if (a.hero) return { x: heroX(t), y: 0, yaw: heroYaw(t), th: 0, mode: t < 22 ? 'walk' : t < 22.6 ? 'step' : t < 23.9 ? 'sense' : t < 25.2 ? 'back' : t < 26.4 ? 'call' : t < HT.run0 ? 'ready' : t < 38.2 ? 'run' : 'walk' };
  if (t >= a.fall) { const d = t - a.fall; return { x: EDGE + a.ed + 1.4 * d, y: -7 * d * d, yaw: 0, th: a.sg * (3.2 * d + 0.5 * d * d), mode: 'fall' }; }
  if (t >= a.tr) { const d = t - a.tr; if (d < 0.7) return { x: a.xr, y: 0, yaw: Math.PI * sstep((d - 0.2) / 0.5), th: 0, mode: 'wake', d }; return { x: a.xr - 2.4 * (d - 0.7), y: 0, yaw: Math.PI, th: 0, mode: 'walk' }; }
  const shake = (t > a.tm - 0.3 && t < a.tm + 1.0 && a.refuse) ? 'refuse' : 'walk';
  return { x: a.x0 + a.v * t, y: 0, yaw: 0, th: 0, mode: shake };
}
function runP(ph, o = {}) { const A = o.amp ?? 0.55, lean = o.lean ?? 0.06, arm = o.arm ?? 0.5, e = o.e ?? 0.3; const leg = i => { const p = ph + i * Math.PI; return [A * Math.sin(p), -(0.1 + (o.knee ?? 0.9) * Math.max(0, Math.cos(p)))]; }; const am = i => { const p = ph + i * Math.PI; return [-arm * Math.sin(p) + 0.1, e]; }; return { tor: lean, tilt: -lean * 0.6, L: [leg(0), leg(1)], A: [am(0), am(1)] }; }
function poseOf(a, st, t) {
  const ph = t * 2 * Math.PI * 1.9 + a.seed * 1.7;
  switch (st.mode) {
    case 'walk': return runP(ph, { amp: 0.5, arm: 0.45, e: 0.25 });
    case 'refuse': { const p = runP(ph, { amp: 0.5, arm: 0.45 }); p.tilt = 0.45 * Math.sin(t * 22 + a.seed); return p; }
    case 'wake': { const w = Math.sin(Math.PI * clamp(st.d / 0.7)); return { tor: 0.05, tilt: -0.3 * w, L: [[0.05, -0.05], [-0.05, -0.05]], A: [[2.2 * w + 0.1, 1.2 * w], [0.3, 0.3]] }; }
    case 'fall': { const d = t - a.fall; return { tor: 0.2, tilt: -0.3, L: [[1.0 + 0.8 * Math.sin(14 * t + a.seed), -0.8], [-0.5 + 0.8 * Math.sin(14 * t + 2), -0.9]], A: [[2.6 + 0.6 * Math.sin(16 * t), 0.3], [2.4 + 0.6 * Math.sin(16 * t + 1), 0.3]] }; }
    case 'step': return runP(t * 2 * Math.PI * 1.1, { amp: 0.35, arm: 0.5 });
    case 'sense': { const u = t - 22.6, w = u * 12, rip = sstep(rm(0.75, 1.15, t - 22.6)) ; const A0 = [Math.sin(w) * 0 + w, 0.1], A1 = [w + Math.PI, 0.1]; const eyes = [2.1, 2.35]; return { tor: 0.4 * Math.sin(u * 5.5), tilt: -0.2, L: [[0.35, -0.35], [-0.45, -0.15]], A: [[lerp(A0[0], eyes[0], rip), lerp(A0[1], eyes[1], rip)], [A1[0] * (1 - rip) + 0.5 * rip + 0 * A1[0], 0.2]] }; }
    case 'back': { const w = rm(23.9, 25.2, t); const q = runP(-t * 2 * Math.PI * 1.1, { amp: 0.4, arm: 0.2 }); q.tilt = 0.6 * Math.sin(Math.PI * w) + 0.25; q.A = [[2.3, 0.5], [2.1, 0.5]]; return q; }
    case 'call': { const w = Math.sin((t - 25.2) * 10) * 0.25; return { tor: -0.15, tilt: -0.5, L: [[0.2, -0.1], [-0.2, -0.1]], A: [[2.9 + w, 0.2], [2.7 - w, 0.2]] }; }
    case 'ready': return { tor: 0.55, tilt: -0.4, L: [[0.9, -1.2], [-0.5, -0.5]], A: [[-0.3, 0.9], [0.5, 1.0]] };
    case 'run': return runP(t * 2 * Math.PI * 2.5, { amp: 0.95, lean: 0.35, arm: 1.0, e: 1.3, knee: 1.4 });
  }
}
// rig math
const _J = new Float32Array(15 * 3); const TMPQ = new THREE.Quaternion(), TMPM = new THREE.Matrix4(), TMPS = V3(), TMPP = V3(), TMPD = V3(), UP = V3(0, 1, 0), COL = new THREE.Color();
function solveJ(p, s, hy) {
  const J = _J, set = (i, x, y, z) => { J[i * 3] = x; J[i * 3 + 1] = y; J[i * 3 + 2] = z; };
  const sn = Math.sin(p.tor), cs = Math.cos(p.tor); const cx = sn * 0.5 * s, cy = hy + cs * 0.5 * s;
  set(0, 0, hy, 0); set(1, cx, cy, 0); const ha = p.tor + p.tilt; set(2, cx + Math.sin(ha) * 0.2 * s, cy + Math.cos(ha) * 0.2 * s, 0);
  for (let i = 0; i < 2; i++) {
    const z = i ? -1 : 1, [a, k] = p.L[i], [b, e] = p.A[i];
    set(3 + i, 0, hy, z * 0.06 * s); const kx = 0.4 * s * Math.sin(a), ky = hy - 0.4 * s * Math.cos(a); set(5 + i, kx, ky, z * 0.06 * s); set(7 + i, kx + 0.4 * s * Math.sin(a + k), ky - 0.4 * s * Math.cos(a + k), z * 0.06 * s);
    const sx = cx - sn * 0.04 * s, sy = cy - cs * 0.04 * s; set(9 + i, sx, sy, z * 0.12 * s); const ex = sx + 0.3 * s * Math.sin(b), ey = sy - 0.3 * s * Math.cos(b); set(11 + i, ex, ey, z * 0.13 * s); set(13 + i, ex + 0.28 * s * Math.sin(b + e), ey - 0.28 * s * Math.cos(b + e), z * 0.13 * s);
  }
}
function W3(x, y, z, st, pv, s) { // local -> world (tumble about body centre, yaw, translate)
  if (st.th) { const cy = 0.9 * s, c = Math.cos(st.th), sn = Math.sin(st.th), dx = x, dy = y - cy; x = dx * c - dy * sn; y = dx * sn + dy * c + cy; }
  const cy2 = Math.cos(st.yaw), sy = Math.sin(st.yaw); const wx = x * cy2 + z * sy, wz = -x * sy + z * cy2; return [pv.x + wx, st.y + y, pv.z + wz];
}
function setBone(inst, idx, A, B, r, col) {
  TMPD.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const L = Math.max(TMPD.length(), 1e-4); TMPQ.setFromUnitVectors(UP, TMPD.multiplyScalar(1 / L));
  TMPP.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); TMPS.set(r, L, r); TMPM.compose(TMPP, TMPQ, TMPS); inst.setMatrixAt(idx, TMPM); inst.setColorAt(idx, col);
}
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
function updateAgents(t) {
  for (let i = 0; i < N; i++) {
    const a = AG[i], st = agentState(a, t), s = a.s;
    if (st.y < -95) { for (let b = 0; b < BONES; b++) limbs.setMatrixAt(i * BONES + b, HIDE); heads.setMatrixAt(i, HIDE); bands.setMatrixAt(i, HIDE); tails.setMatrixAt(i, HIDE); continue; }
    const p = poseOf(a, st, t); solveJ(p, s, 0); const J = _J; const fy = Math.min(J[7 * 3 + 1], J[8 * 3 + 1]); const hy = 0.045 - fy; solveJ(p, s, hy);
    const pv = { x: st.x, z: a.z }, w = k => W3(J[k * 3], J[k * 3 + 1], J[k * 3 + 2], st, pv, s);
    // colour
    let whiten = a.hero ? 1 : (st.mode === 'walk' && t >= a.tr) || st.mode === 'wake' ? sstep((t - a.tr) / 0.6) : 0; if (a.tr < t && !a.hero) whiten = sstep((t - a.tr) / 0.6);
    const gl = lerp(a.g, 1.4, whiten); if (a.hero) COL.setRGB(1.5, 1.5, 1.65); else COL.setRGB(gl, gl * 1.04, gl * lerp(1.25, 1.04, whiten));
    const H0 = w(0), C = w(1), HD = w(2), hl = [w(3), w(4)], kn = [w(5), w(6)], ft = [w(7), w(8)], sh = [w(9), w(10)], el = [w(11), w(12)], hn = [w(13), w(14)];
    const r = 0.05 * s, i0 = i * BONES; let b = 0;
    setBone(limbs, i0 + b++, H0, C, 0.055 * s, COL);
    for (let k = 0; k < 2; k++) { setBone(limbs, i0 + b++, C, sh[k], r, COL); setBone(limbs, i0 + b++, sh[k], el[k], r, COL); setBone(limbs, i0 + b++, el[k], hn[k], r * 0.9, COL); setBone(limbs, i0 + b++, H0, hl[k], r, COL); setBone(limbs, i0 + b++, hl[k], kn[k], r * 1.1, COL); }
    // 1 + 2*5 = 11 ; shins
    setBone(limbs, i0 + b++, kn[0], ft[0], r, COL); setBone(limbs, i0 + b++, kn[1], ft[1], r, COL);
    TMPQ.identity(); TMPS.setScalar(0.19 * s); TMPM.compose(TMPP.set(HD[0], HD[1], HD[2]), TMPQ, TMPS); heads.setMatrixAt(i, TMPM); heads.setColorAt(i, COL);
    const hasBand = t >= a.band[0] && t < a.band[1] && a.band[0] >= 0 || (a.band[0] < 0 && t < a.band[1] && false);
    if (hasBand && st.y > -95) {
      const yawq = new THREE.Quaternion().setFromAxisAngle(UP, st.yaw); TMPQ.copy(yawq);
      TMPS.set(0.2 * s, 0.075 * s, 0.2 * s); TMPM.compose(TMPP.set(HD[0], HD[1] + 0.015, HD[2]), TMPQ, TMPS); bands.setMatrixAt(i, TMPM); COL.setRGB(1.5, 0.015, 0.03); bands.setColorAt(i, COL);
      const back = -Math.cos(st.yaw); TMPQ.setFromAxisAngle(V3(0, 0, 1), 0.5 * Math.sin(t * 9 + i)); TMPS.set(0.3 * s, 0.04 * s, 0.05 * s); TMPM.compose(TMPP.set(HD[0] - Math.cos(st.yaw) * 0.26 * s, HD[1] - 0.02 * s, HD[2] + Math.sin(st.yaw) * 0.26 * s), TMPQ, TMPS); tails.setMatrixAt(i, TMPM); tails.setColorAt(i, COL);
    } else { bands.setMatrixAt(i, HIDE); tails.setMatrixAt(i, HIDE); }
    a.head = HD; a.px = st.x;
  }
  for (const m of [limbs, heads, bands, tails]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
const agentPos = (a, t) => { const s = agentState(a, t); return V3(s.x, 1.9 * a.s + s.y, a.z); };

// ---------------------------------------------------------------- particles
const EV = []; const ev = o => EV.push(Object.assign({ t: 0, n: 20, sp: 4, up: 0.8, col: [1, 1, 1], sz: 0.06, life: 0.8, g: 9.8, ring: false, pos: [0, 0, 0], seed: EV.length * 977 + 13 }, o));
const MAXP = 2500; const pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), MAXP); pm.frustumCulled = false; pm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3); scene.add(pm);
function updateParticles(t) {
  let idx = 0; const q = new THREE.Quaternion(), p = V3(), sc = V3(), m = new THREE.Matrix4(), c = new THREE.Color();
  for (const e of EV) { const age = t - e.t; if (age < 0 || age > e.life) continue; for (let k = 0; k < e.n && idx < MAXP; k++) { const r1 = rnd(e.seed + k * 3.1), r2 = rnd(e.seed + k * 5.7 + 1), r3 = rnd(e.seed + k * 9.3 + 2), th = r1 * 6.283, s = e.sp * (0.35 + 0.65 * r3); let vx, vy, vz; if (e.ring) { vx = Math.cos(th) * e.sp; vz = Math.sin(th) * e.sp; vy = 0.3; } else { const h = r2 * e.up; vy = s * h; const vh = s * Math.sqrt(1 - h * h); vx = Math.cos(th) * vh; vz = Math.sin(th) * vh; } p.set(e.pos[0] + vx * age, e.pos[1] + vy * age - 0.5 * e.g * age * age, e.pos[2] + vz * age); const z = e.sz * Math.sqrt(1 - age / e.life) * (0.6 + 0.8 * rnd(e.seed + k)); sc.setScalar(z); m.compose(p, q, sc); pm.setMatrixAt(idx, m); c.setRGB(...e.col); pm.setColorAt(idx, c); idx++; } }
  pm.count = idx; pm.instanceMatrix.needsUpdate = true; pm.instanceColor.needsUpdate = true;
}
for (const a of AG) {
  if (a.tg1 > 0) ev({ t: a.tg1, pos: [G1, 1.5, a.z], n: 7, sp: 2.2, up: 1, col: [3.4, 0.2, 0.2], sz: 0.045, life: 0.6, g: 2 });
  if (a.tg2 > 0 && a.band[1] > a.tg2) ev({ t: a.tg2, pos: [G2, 1.5, a.z], n: 4, sp: 1.6, up: 1, col: [3.4, 0.2, 0.2], sz: 0.04, life: 0.5, g: 2 });
  if (a.tf < 47) ev({ t: a.tf, pos: [EDGE + a.ed, 0.2, a.z], n: 8, sp: 2, up: 0.9, col: [0.7, 0.75, 0.85], sz: 0.1, life: 0.9, g: -0.5 });
  if (isFinite(a.tr)) ev({ t: a.tr, pos: [a.xr, 1.7 * a.s, a.z], n: 18, sp: 2.4, up: 1, col: [3, 3, 3.4], sz: 0.05, life: 0.7, g: 3 });
}
ev({ t: HT.tRip, pos: [74.5, 1.9, 0.4], n: 40, sp: 4, up: 1, col: [3.4, 0.3, 0.3], sz: 0.06, life: 1.0, g: 3 }); ev({ t: HT.tRip, pos: [74.5, 1.9, 0.4], n: 40, sp: 5, ring: true, col: [2.6, 2.6, 3.2], sz: 0.05, life: 0.9, g: 0 });

// ---------------------------------------------------------------- labels
const stage = document.getElementById('stage');
function mkLabel(txt, col = '#fff') { const d = document.createElement('div'); d.className = 'lab'; d.textContent = txt; d.style.color = col; stage.appendChild(d); return d; }
const LAB = { hero: mkLabel('HERO'), crowd: mkLabel('CROWD', '#cfd6e6'), ref: mkLabel('REFUSED', '#b9c0cf'), awake: mkLabel('AWAKE') };
const pr = V3();
function lab(el, a, t, dy, vis) { const p = agentPos(a, t); p.y += dy; pr.copy(p).project(camera); const on = vis && pr.z < 1 && Math.abs(pr.x) < 1.1 ? 1 : 0; el.style.left = ((pr.x * 0.5 + 0.5) * W) + 'px'; el.style.top = ((-pr.y * 0.5 + 0.5) * H) + 'px'; el.style.opacity = on * 0.95; }
const crowdA = AG.find(a => !a.hero && a.x0 < 12 && a.x0 > 4), refA = AG.filter(a => !a.hero && a.refuse && a.tm > 29.5 && a.tm < 35)[0] || AG.find(a => a.refuse), awA = AG.filter(a => isFinite(a.tr) && a.tr > 29 && a.tr < 34)[0] || AG.find(a => isFinite(a.tr));

// ---------------------------------------------------------------- camera
function cam(px, py, pz, tx, ty, tz, fov) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); }
function pick(list, t) { let r = list[0]; for (const s of list) if (t >= s[0]) r = s; return r; }
const CUTS = [5.5, 14, 19.5, 22, 24.6, 27, 35, 41];
function camera_(t) {
  const hx = heroX(t), S = [
    [0, () => cam(8 + 2 * t, 2.6, 15.5, 20 + 2 * t, 1.6, 0, 42)],
    [5.5, () => cam(hx - 2, 3.4, 14, hx + 2, 1.5, 0, 40)],
    [14, () => cam(hx - 4 + 0.15 * (t - 14), 6.5, 15, hx + 6, 0.8, 0, 38)],
    [19.5, () => cam(54, 6.5, 15, 70, 0.4, 0, 38)],
    [22, () => cam(67.5, 3.6, 10.8, 74.3, 1.5, 0, 38)],
    [24.6, () => cam(63, 3.4, 11.5, 76, -1.5, 0, 48)],
    [27, () => { const x = heroX(t); cam(x - 8, 2.4, 6.0, x + 2, 1.2, 0, 40); }],
    [35, () => cam(48, 20, 29, 48, 0, 0, 36)],
    [41, () => cam(lerp(16, 6, rm(41, 48, t)), 2.6 + 1.5 * sstep(rm(43, 48, t)), 7, lerp(-8, -20, rm(41, 48, t)), 3.2 + 2 * sstep(rm(43, 48, t)), 0, 44)],
  ]; pick(S, t)[1]();
}

// ---------------------------------------------------------------- master frame
const els = { fl: document.getElementById('fl'), title: document.getElementById('title'), end: document.getElementById('end') };
const tS = els.title.querySelector('.s'), tA = els.title.querySelector('.a'), tB = els.title.querySelector('.b');
function hud(t) {
  let f = 0; for (const c of CUTS) if (t >= c) f = Math.max(f, 0.5 * Math.exp(-(t - c) * 14)); if (t >= HT.tRip) f = Math.max(f, 0.9 * Math.exp(-(t - HT.tRip) * 12)); if (t >= T_END) f = Math.max(f, 0.6 * Math.exp(-(t - T_END) * 10));
  els.fl.style.opacity = clamp(f);
  const ti = clamp(t / 0.5) * (1 - rm(4.4, 5.2, t)); tS.style.opacity = ti; tA.style.opacity = ti * sstep(rm(0.2, 0.7, t)); tA.style.transform = `translateY(${(1 - eOut(rm(0.2, 0.8, t))) * 40}px)`; tB.style.opacity = ti * sstep(rm(0.5, 1.0, t)); tB.style.transform = `skewX(-8deg) scale(${1.25 - 0.25 * eOut(rm(0.5, 1.2, t))})`;
  const en = sstep(rm(T_END, T_END + 0.6, t)); els.end.style.opacity = en; els.end.style.transform = `translateY(${(1 - eOut(rm(T_END, T_END + 0.8, t))) * 30}px)`;
}
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const t = n / FPS, dw = sstep(rm(T_DAWN[0], T_DAWN[1], t));
  skyD.material.opacity = dw; skyN.material.opacity = 1; moon.material.opacity = 1 - dw; moonG.material.opacity = 0.7 * (1 - dw); sunD.material.opacity = dw; sunG.material.opacity = 0.45 * dw;
  scene.fog.color.setRGB(lerp(0.043, 0.5, dw), lerp(0.08, 0.34, dw), lerp(0.15, 0.3, dw)); scene.fog.density = lerp(0.011, 0.0045, dw);
  key.color.setRGB(lerp(0.56, 1, dw), lerp(0.69, 0.75, dw), lerp(1, 0.5, dw)); key.intensity = lerp(2.4, 3.6, dw); hemi.intensity = lerp(0.7, 1.1, dw); hemi.color.setRGB(lerp(0.44, 1, dw), lerp(0.56, 0.8, dw), lerp(0.78, 0.65, dw));
  camera_(t); updateAgents(t); updateParticles(t);
  const hx = heroX(t); hlight.position.set(hx, 3.6, 0.4); hlight.intensity = 2.5 * (1 - dw * 0.4);
  const tg = camera.position.clone().lerp(V3(hx, 0, 0), 0.0); const kc = V3(); camera.getWorldDirection(kc); const ft = camera.position.clone().addScaledVector(kc, 18); ft.y = 0;
  const kd = lerp(1, 0, dw); const dirN = V3(-20, 40, 25).normalize(), dirD = V3(-60, 12, 5).normalize(); const kdir = dirN.lerp(dirD, dw).normalize();
  key.position.copy(ft).addScaledVector(kdir, 40); key.target.position.copy(ft); const sc = key.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix();
  rim.position.copy(ft).add(V3(30, 15, -20)); rim.target.position.copy(ft); rim.intensity = lerp(0.9, 0.5, dw);
  ribbonStrips.forEach((s, i) => { s.scale.y = 0.9 + 0.12 * Math.sin(t * 3 + i); });
  skyN.position.copy(camera.position); skyD.position.copy(camera.position);
  lab(LAB.hero, hero, t, 0.6, t > 1.2 && t < T_END - 0.5);
  lab(LAB.crowd, crowdA, t, 0.6, t > 0.8 && t < 5.2);
  lab(LAB.ref, refA, t, 0.6, t > refA.tm - 0.5 && t < refA.tm + 2.5);
  lab(LAB.awake, awA, t, 0.6, t > awA.tr && t < awA.tr + 4);
  hud(t); composer.render();
};
document.fonts.ready.then(() => { window.setFrame(0); window.READY = true; });
