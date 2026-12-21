import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920, FPS = 60, DUR = 10;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rm = (a, b, x) => clamp((x - a) / (b - a));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 1500);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.32, 0.6, 0.92));
composer.addPass(new OutputPass());

function tex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
const basic = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.color.setRGB(r, g, b); return m; };
function mesh(geo, m, p, parent = scene) { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); parent.add(o); return o; }

// ---------------------------------------------------------------- toon materials with world-space outline
const gradTex = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat); gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
const toon = (c, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: gradTex }, o));
const outMat = new THREE.MeshBasicMaterial({ color: 0x04050a, side: THREE.BackSide });
outMat.onBeforeCompile = sh => {
  sh.uniforms.th = { value: 0.016 };
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float th;\nvoid main() {').replace('#include <project_vertex>', `
    vec4 mvPosition = vec4(transformed, 1.0);
    vec3 wn = normal;
    #ifdef USE_INSTANCING
      mat4 im = instanceMatrix; wn = normalize(transpose(inverse(mat3(im))) * normal); mvPosition = im * mvPosition;
    #endif
    float dd = length((modelViewMatrix * mvPosition).xyz);
    mvPosition.xyz += wn * th * (0.55 + dd * 0.035);
    mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
};
function inst(geo, count, m) {
  const a = new THREE.InstancedMesh(geo, m, count); a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); a.frustumCulled = false;
  a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3); scene.add(a);
  const o = new THREE.InstancedMesh(geo, outMat, count); o.instanceMatrix = a.instanceMatrix; o.frustumCulled = false; scene.add(o); return [a, o];
}

// ---------------------------------------------------------------- world
const EDGE = 60;
scene.background = new THREE.Color(0x14161d); scene.fog = new THREE.FogExp2(0x3a3f50, 0.0085);
const skyTex = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a0b10'); gr.addColorStop(0.5, '#262a38'); gr.addColorStop(0.62, '#464b5c'); gr.addColorStop(1, '#464b5c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; scene.add(sky);
const hemi = new THREE.HemisphereLight(0x8f9ac0, 0x20222c, 1.1), key = new THREE.DirectionalLight(0xdfe6ff, 2.2), rim = new THREE.DirectionalLight(0x6f7fb8, 1.2);
key.position.set(-30, 40, 50); rim.position.set(60, 20, -40); scene.add(hemi, key, rim);
const tileT = tex(256, 256, (g, w, h) => { g.fillStyle = '#23262f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f333f'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${rnd(i) * 0.03})`; g.fillRect(rnd(i + 1) * w, rnd(i + 2) * h, 3, 3); } }, [60, 6]);
const slabTop = new THREE.Mesh(new THREE.PlaneGeometry(190, 16.2), toon(0xffffff, { map: tileT })); slabTop.rotation.x = -Math.PI / 2; slabTop.position.set(-35, 0, 0); scene.add(slabTop);
const slabSide = new THREE.Mesh(new THREE.BoxGeometry(190, 8, 16.2), toon(0x1c1f29)); slabSide.position.set(-35, -4.05, 0); scene.add(slabSide);
mesh(new THREE.BoxGeometry(0.5, 0.35, 16.2), toon(0x4a4f63), [EDGE + 0.2, 0.05, 0]); mesh(new THREE.BoxGeometry(190, 0.25, 0.4), toon(0x353947), [-35, 0.1, 8.2]);
mesh(new THREE.BoxGeometry(190, 0.25, 0.4), toon(0x353947), [-35, 0.1, -8.2]);
const outline = (m) => { const o = new THREE.Mesh(m.geometry, outMat); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale); scene.add(o); };
// skyline
const winT = tex(64, 128, (g, w, h) => { g.fillStyle = '#12151d'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 10) for (let x = 6; x < w; x += 10) if (rnd(x * 7 + y) > 0.75) { g.fillStyle = 'rgba(190,200,230,.5)'; g.fillRect(x, y, 3, 4); } });
for (let i = 0; i < 90; i++) { const h = 12 + Math.pow(rnd(i), 2) * 70, w = 4 + rnd(i + 1) * 8, x = -190 + i * 6.2, z = -75 - rnd(i + 3) * 40; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial({ map: winT })); m.position.set(x, h / 2 - 6, z); scene.add(m); if (i % 4 == 0) mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), basic(5, 0.1, 0.12), [x, h - 5.5, z + w / 2]); }
mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshBasicMaterial({ color: 0x0d0f15 }), [0, -60, 0]).rotation.x = -Math.PI / 2;
// drifting dust
const dust = []; for (let i = 0; i < 160; i++) dust.push([rnd(i) * 140 - 30, 1 + rnd(i + 1) * 12, (rnd(i + 2) - 0.5) * 50, rnd(i + 3)]);
const dustM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0x9aa4c4, transparent: true, opacity: 0.5 }), dust.length); dustM.frustumCulled = false; scene.add(dustM);

// ---------------------------------------------------------------- agents
const N = 2000, LANES = 16, V = 1.95, BONES = 13, JN = 11;
const cylG = new THREE.CylinderGeometry(1, 1, 1, 6), sphG = new THREE.SphereGeometry(1, 8, 6), headG = new THREE.SphereGeometry(1, 12, 9), bandG = new THREE.CylinderGeometry(1, 1, 1, 14);
const bodyMat = toon(0xffffff);
const [limbs] = inst(cylG, N * BONES, bodyMat), [joints] = inst(sphG, N * JN, bodyMat), [heads] = inst(headG, N, bodyMat);
const bandMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradTex }); const [bands] = inst(bandG, N, bandMat), [tails] = inst(new THREE.BoxGeometry(1, 1, 1), N, bandMat);
const AG = [];
{
  AG.push({ hero: true, x0: 54.8, v: V, z: 6.15, s: 1.0, seed: 0, ed: 0, tr: Infinity });
  for (let i = 1; i < N; i++) { const k = i - 1, row = Math.floor(k / LANES), lane = k % LANES; if (row === 6 && lane === 15) { AG.push({ dead: true, hero: false, x0: -999, v: 0, z: 0, s: 1, seed: i, ed: 0, tr: Infinity, tf: Infinity }); continue; } AG.push({ hero: false, x0: EDGE - 0.4 - row * 0.8 + (rnd(i * 2.3) - 0.5) * 0.18, v: V, z: (lane - 7.5) * 0.82 + (rnd(i * 7.7) - 0.5) * 0.12, s: 1.0, seed: i, ed: rnd(i * 11) * 0.4, tr: Infinity }); }
  for (const a of AG) { if (a.dead) continue; a.tf = a.hero ? Infinity : (EDGE + a.ed - a.x0) / a.v; a.g = 0.9 + 0.2 * rnd(a.seed * 13.7); a.fq = 1.0 + 0.08 * rnd(a.seed * 5.5); a.af = rnd(a.seed * 3.9) < 0.88; a.am = 0.4 + 0.25 * rnd(a.seed * 6.1); a.sl = (rnd(a.seed * 8.8) - 0.3) * 0.25; a.sg = rnd(a.seed * 4.4) < 0.5 ? 1 : -1; }
}
// hero timeline
const GRAB = [4.7, 6.0, 7.1], GSIDE = [-0.85, -0.85, -0.85], HZ = 6.15;
const HX = []; { let x = 54.8, vc = V; for (let i = 0; i <= 600; i++) { const t = i / 60; let dx; if (t < 2.0) dx = V; else if (t < 2.5) dx = 0.5; else if (t < 3.1) dx = 0; else if (t < 3.7) dx = -0.9; else if (t < 4.0) dx = 0; else { dx = -V; for (const g of GRAB) if (t > g - 0.45 && t < g + 1.1) dx = 0; } vc += (dx - vc) * (1 - Math.exp(-1 / 60 / 0.14)); HX.push(x); x += vc / 60; } }
const heroX = t => { const f = clamp(t, 0, 10) * 60, i = Math.min(599, Math.floor(f)); return lerp(HX[i], HX[i + 1], f - i); };
const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
const heroYaw = t => Math.PI * eIO(rm(3.6, 4.1, t)) - 0.2 * Math.sin(Math.PI * rm(3.4, 3.7, t)) + 0.1 * Math.sin(Math.PI * rm(4.05, 4.4, t));
const RT = GRAB.map(() => null);
GRAB.forEach((tk, k) => { const hx = heroX(tk) - 0.9; let best = null, bs = 1e9; for (const a of AG) { if (a.dead || a.hero || a.rec != null) continue; const xk = a.x0 + a.v * tk; if (a.tf < tk + 0.8) continue; const sc = Math.abs(xk - hx) + 2 * Math.abs(a.z - (HZ + GSIDE[k])); if (sc < bs) { bs = sc; best = a; } } best.rec = k; best.tr = tk + 0.5; best.xr = best.x0 + best.v * tk; best.zr = best.z; best.tk = tk; RT[k] = best; });
function baseState(a, t) {
  if (a.hero) return { x: heroX(t), z: HZ, y: 0, yaw: heroYaw(t), th: 0, mode: t < 2.0 ? 'walk' : t < 2.5 ? 'stumble' : t < 3.1 ? 'unmask' : t < 3.7 ? 'look' : t < 4.0 ? 'turn' : 'walkb' };
  if (t >= a.tf && a.rec == null) { const d = t - a.tf; return { x: EDGE + a.ed + 1.3 * d + 0.4 * a.sg * d, z: a.z + a.sg * 0.8 * d, y: -7.5 * Math.max(0, d - 0.18) ** 2, yaw: 0, th: a.sg * (3.0 * Math.max(0, d - 0.18) + 0.6 * Math.max(0, d - 0.18) ** 2), mode: 'fall' }; }
  if (a.rec != null && t >= a.tk) { const d = t - a.tk; if (d < 0.9) return { x: a.xr, z: a.zr, y: 0, yaw: 0, th: 0, mode: d < 0.5 ? 'held' : 'wake', d }; if (d < 1.4) return { x: a.xr, z: a.zr, y: 0, yaw: Math.PI * sstep((d - 0.9) / 0.5), th: 0, mode: 'wake', d }; return { x: a.xr - V * (d - 1.4), z: a.zr, y: 0, yaw: Math.PI, th: 0, mode: 'walkb' }; }
  return { x: a.x0 + a.v * t, z: a.z, y: 0, yaw: 0, th: 0, mode: 'walk' };
}
// ---- 2-bone IK legs: planted stance (linear ground speed), eased swing arc
const LL = 0.44;
function ikLeg(fx, fy, hipH) { const dx = fx, dy = fy - hipH, d = Math.min(Math.hypot(dx, dy), 2 * LL - 1e-3), phi = Math.atan2(dx, -dy), be = Math.acos(d / (2 * LL)); return [phi + be, -2 * be]; }
function gaitIK(ph, sp, fq) {
  const S = Math.min(sp * 0.55 / fq / 2, 0.45), hipH = 0.74 + 0.022 * Math.cos(2 * ph), r = [];
  for (let i = 0; i < 2; i++) { let u = ph / (2 * Math.PI) + i * 0.5; u -= Math.floor(u); let fx, fy = 0; if (u < 0.55) fx = S - 2 * S * (u / 0.55); else { const w = (u - 0.55) / 0.45; fx = -S + 2 * S * eIO(w); fy = 0.17 * Math.sin(Math.PI * w); } r.push(ikLeg(fx, fy, hipH)); }
  return r;
}
function gait(ph, A = 0.55) { const leg = i => { const p = ph + i * Math.PI; return [A * Math.sin(p), -(0.06 + 0.8 * Math.max(0, Math.cos(p)))]; }; return [leg(0), leg(1)]; }
function poseOf(a, st, t) {
  const ph = t * 2 * Math.PI * a.fq * 1.2 + a.seed * 1.7, sp = a.hero ? Math.abs(heroX(t + 0.02) - heroX(t - 0.02)) / 0.04 : V, L = gaitIK(ph, sp, a.fq * 1.2);
  switch (st.mode) {
    case 'walk': { const f = a.hero || a.af; const b = (f ? 1.5 : 1.25) + 0.05 * Math.sin(ph * 2); return { tor: 0.08, tilt: -0.1, L, A: [[b, 0.08], [b - 0.04, 0.1]] }; }
    case 'walkb': return { tor: 0.05, tilt: -0.05, L, A: [[0.45 * Math.sin(ph) + 0.1, 0.25], [-0.45 * Math.sin(ph) + 0.1, 0.25]] };
    case 'fall': return { tor: 0.25, tilt: -0.3, L: [[1.0 + 0.8 * Math.sin(14 * t + a.seed), -0.8], [-0.5 + 0.8 * Math.sin(14 * t + 2), -0.9]], A: [[2.6 + 0.6 * Math.sin(16 * t), 0.3], [2.4 + 0.6 * Math.sin(16 * t + 1), 0.3]] };
    case 'stumble': { const u = (t - 2.0) / 0.5; const w = Math.sin(Math.PI * clamp(u)); return { tor: 0.1 + 0.5 * w, tilt: -0.1, L: [[0.5 + 0.5 * w, -0.1 - 0.9 * w], [-0.3 - 0.2 * w, -0.2 - 0.7 * w]], A: [[1.5 - 0.5 * w, 0.1], [1.45 - 0.55 * w, 0.1]] }; }
    case 'unmask': { const u = (t - 2.5) / 0.6, up = sstep(rm(0, 0.35, u)), pull = sstep(rm(0.45, 0.8, u)); return { tor: 0.05, tilt: -0.05, L: [[0.08, -0.05], [-0.08, -0.05]], A: [[lerp(1.5, 2.15 + 0.5 * pull, up), lerp(0.1, 2.3 - 1.0 * pull, up)], [lerp(1.45, 1.95 + 0.6 * pull, up), lerp(0.1, 2.2 - 1.0 * pull, up)]] }; }
    case 'look': { const u = rm(3.1, 3.7, t); const q = gait(-t * 2 * Math.PI * 1.0, 0.35); return { tor: 0.1 * Math.sin(Math.PI * u), tilt: 0.55 * Math.sin(Math.PI * u) + 0.1, L: q, A: [[0.9, 0.6], [0.7, 0.6]] }; }
    case 'turn': return { tor: 0.05, tilt: -0.1, L: [[0.2, -0.1], [-0.2, -0.1]], A: [[0.4, 0.4], [0.3, 0.4]] };
    case 'held': { const sh = Math.sin(t * 34); return { tor: -0.12 + 0.04 * sh, tilt: 0.25 + 0.06 * sh, L: [ikLeg(0.2, 0, 0.7), ikLeg(-0.25, 0, 0.7)], A: [[1.65 + 0.1 * sh, 0.15], [1.6 - 0.1 * sh, 0.15]] }; }
    case 'wake': { const w = Math.sin(Math.PI * clamp(st.d / 1.4)); return { tor: 0.03, tilt: -0.15 * w, L: [[0.04, -0.04], [-0.04, -0.04]], A: [[2.0 * w + 0.1, 1.1 * w], [0.2, 0.2]] }; }
  }
}
const lerpPose = (p, q, w) => ({ tor: lerp(p.tor, q.tor, w), tilt: lerp(p.tilt, q.tilt, w), L: p.L.map((l, i) => [lerp(l[0], q.L[i][0], w), lerp(l[1], q.L[i][1], w)]), A: p.A.map((l, i) => [lerp(l[0], q.A[i][0], w), lerp(l[1], q.A[i][1], w)]) });
function switchTimes(a) { return a.hero ? [2.0, 2.5, 3.1, 3.7, 4.0] : a.rec != null ? [a.tk, a.tk + 1.4] : [a.tf]; }
function poseOfB(a, st, t) {
  let p = poseOf(a, st, t);
  for (const ts of switchTimes(a)) if (t >= ts && t < ts + 0.22) { const sp = baseState(a, ts - 1 / 60); if (sp.mode !== st.mode) p = lerpPose(poseOf(a, sp, t), p, eIO((t - ts) / 0.22)); }
  const ph = t * 2 * Math.PI * a.fq * 1.2 + a.seed * 1.7, walking = st.mode === 'walk' || st.mode === 'walkb';
  p.tor += 0.014 * Math.sin(2 * Math.PI * 0.33 * t + a.seed);            // breathing
  if (walking) { p.tilt += 0.06 * Math.sin(ph - 0.9); p.A = p.A.map((q, i) => [q[0] + 0.07 * Math.sin(ph + i * Math.PI - 0.7), q[1]]); } // head lag + arm overlap
  return p;
}
// grabbing overlay for hero
function heroPose(t, st) {
  let p = poseOfB(AG[0], st, t);
  for (let k = 0; k < 3; k++) {
    const tk = GRAB[k], wIn = eIO(rm(tk - 0.45, tk - 0.05, t)), wOut = 1 - eIO(rm(tk + 0.85, tk + 1.3, t)), w = wIn * wOut;
    if (w <= 0) continue;
    // lunge: wide planted stance, deep front knee, torso driving forward (hands reach the blind person's head)
    const hipH = 0.6, bump = Math.sin(Math.PI * rm(tk + 0.5, tk + 0.85, t)), pull = eIO(rm(tk + 0.2, tk + 0.55, t)), rel = eIO(rm(tk + 0.6, tk + 0.95, t));
    const reach = lerp(2.1 + 0.05 * Math.sin(t * 22), 2.55, pull * (1 - rel));
    const el = lerp(0.12, 1.25, pull * (1 - rel));
    const g = { tor: 0.36 - 0.3 * bump + 0.02 * Math.sin(t * 18), tilt: -0.2 + 0.1 * bump, L: [ikLeg(0.5, 0, hipH), ikLeg(-0.5, 0, hipH)], A: [[reach, el], [reach - 0.08, el + 0.05]] };
    p = lerpPose(p, g, w);
  }
  return p;
}
const _J = new Float32Array(15 * 3), TMPQ = new THREE.Quaternion(), TMPM = new THREE.Matrix4(), TMPS = V3(), TMPP = V3(), TMPD = V3(), UP = V3(0, 1, 0), COL = new THREE.Color(), YQ = new THREE.Quaternion(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
function solveJ(p, s, hy) {
  const J = _J, set = (i, x, y, z) => { J[i * 3] = x; J[i * 3 + 1] = y; J[i * 3 + 2] = z; };
  const sn = Math.sin(p.tor), cs = Math.cos(p.tor), cx = sn * 0.5 * s, cy = hy + cs * 0.5 * s;
  set(0, 0, hy, 0); set(1, cx, cy, 0); const ha = p.tor + p.tilt; set(2, cx + Math.sin(ha) * 0.25 * s, cy + Math.cos(ha) * 0.25 * s, 0);
  for (let i = 0; i < 2; i++) {
    const z = i ? -1 : 1, [a, k] = p.L[i], [b, e] = p.A[i];
    set(3 + i, 0, hy, z * 0.06 * s); const kx = 0.44 * s * Math.sin(a), ky = hy - 0.44 * s * Math.cos(a); set(5 + i, kx, ky, z * 0.06 * s); set(7 + i, kx + 0.44 * s * Math.sin(a + k), ky - 0.44 * s * Math.cos(a + k), z * 0.06 * s);
    const sx = cx - sn * 0.04 * s, sy = cy - cs * 0.04 * s; set(9 + i, sx, sy, z * 0.12 * s); const ex = sx + 0.33 * s * Math.sin(b), ey = sy - 0.33 * s * Math.cos(b); set(11 + i, ex, ey, z * 0.13 * s); set(13 + i, ex + 0.31 * s * Math.sin(b + e), ey - 0.31 * s * Math.cos(b + e), z * 0.13 * s);
  }
}
function W3(x, y, z, st, pz, s) {
  if (st.th) { const cy = 0.9 * s, c = Math.cos(st.th), sn = Math.sin(st.th), dy = y - cy; const nx = x * c - dy * sn; y = x * sn + dy * c + cy; x = nx; }
  const c2 = Math.cos(st.yaw), s2 = Math.sin(st.yaw); return [st.x + x * c2 + z * s2, st.y + y, pz - x * s2 + z * c2];
}
function setM(inst, idx, ax, ay, az, bx, by, bz, r, col) {
  TMPD.set(bx - ax, by - ay, bz - az); const L = Math.max(TMPD.length(), 1e-4); TMPQ.setFromUnitVectors(UP, TMPD.multiplyScalar(1 / L));
  TMPP.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); TMPS.set(r, L, r); TMPM.compose(TMPP, TMPQ, TMPS); inst.setMatrixAt(idx, TMPM); inst.setColorAt(idx, col);
}
function setS(inst, idx, p, r, col, sy = 1) { TMPQ.identity(); TMPS.set(r, r * sy, r); TMPM.compose(TMPP.set(p[0], p[1], p[2]), TMPQ, TMPS); inst.setMatrixAt(idx, TMPM); inst.setColorAt(idx, col); }
const BODY_BLIND = [0.30, 0.31, 0.46];
const ev = [];
function updateAgents(t) {
  const hx = heroX(t), obs = [[hx, HZ]]; for (const r of RT) { const st = baseState(r, t); if (t >= r.tk - 0.8) obs.push([st.x, st.z]); }
  const cx = camera.position.x, cz = camera.position.z;
  for (let i = 0; i < N; i++) {
    const a = AG[i]; let hide = a.dead;
    let st = hide ? null : baseState(a, t);
    if (!hide && (st.y < -95 || Math.abs(st.x - cx) > 110)) hide = true;
    if (hide) { for (let b = 0; b < BONES; b++) limbs.setMatrixAt(i * BONES + b, HIDE); for (let b = 0; b < JN; b++) joints.setMatrixAt(i * JN + b, HIDE); heads.setMatrixAt(i, HIDE); bands.setMatrixAt(i, HIDE); tails.setMatrixAt(i, HIDE); continue; }
    if (!a.hero && a.rec == null && st.mode === 'walk') for (const o of obs) { const dx = st.x - o[0]; if (Math.abs(dx) < 2.0) { const wx = sstep(1 - Math.abs(dx) / 2.0), want = o[1] - 1.1; if (st.z > want) st.z = lerp(st.z, want, wx); } }
    const s = a.s, p = a.hero ? heroPose(t, st) : poseOfB(a, st, t);
    solveJ(p, s, 0); const fy = Math.min(_J[7 * 3 + 1], _J[8 * 3 + 1]), hy = 0.05 - fy; solveJ(p, s, hy);
    const J = _J, w = k => W3(J[k * 3], J[k * 3 + 1], J[k * 3 + 2], st, st.z, s);
    let whiten = a.hero ? 1 : a.rec != null && t >= a.tr ? sstep((t - a.tr) / 0.6) : 0;
    const g = a.g; const br = lerp(BODY_BLIND[0] * g, 1.35, whiten), bg = lerp(BODY_BLIND[1] * g, 1.35, whiten), bb = lerp(BODY_BLIND[2] * g, 1.45, whiten); COL.setRGB(br, bg, bb);
    const H0 = w(0), C = w(1), HD = w(2), hl = [w(3), w(4)], kn = [w(5), w(6)], ft = [w(7), w(8)], sh = [w(9), w(10)], el = [w(11), w(12)], hn = [w(13), w(14)];
    const r = 0.058 * s, i0 = i * BONES; let b = 0; const o = (arr) => arr;
    setM(limbs, i0 + b++, ...H0, ...C, 0.085 * s, COL);
    for (let k = 0; k < 2; k++) { setM(limbs, i0 + b++, ...C, ...sh[k], r, COL); setM(limbs, i0 + b++, ...sh[k], ...el[k], r, COL); setM(limbs, i0 + b++, ...el[k], ...hn[k], r * 0.92, COL); setM(limbs, i0 + b++, ...H0, ...hl[k], r * 1.05, COL); setM(limbs, i0 + b++, ...hl[k], ...kn[k], r * 1.1, COL); }
    setM(limbs, i0 + b++, ...kn[0], ...ft[0], r, COL); setM(limbs, i0 + b++, ...kn[1], ...ft[1], r, COL);
    let j = i * JN; const jr = r * 1.3;
    for (let k = 0; k < 2; k++) { setS(joints, j++, sh[k], jr, COL); setS(joints, j++, el[k], jr * 0.95, COL); setS(joints, j++, hn[k], jr * 1.15, COL); setS(joints, j++, kn[k], jr, COL); setS(joints, j++, ft[k], jr * 1.2, COL, 0.8); }
    setS(joints, j++, H0, jr * 1.2, COL);
    // head
    const hr = 0.17 * s; if (whiten > 0.01 || a.hero) COL.setRGB(lerp(0.14, 1.4, whiten), lerp(0.14, 1.4, whiten), lerp(0.18, 1.5, whiten)); else COL.setRGB(0.15 * g, 0.15 * g, 0.2 * g); setS(heads, i, HD, hr, COL);
    const bandOn = a.hero ? t < 3.0 : (a.rec != null ? t < a.tr : true);
    if (bandOn) {
      YQ.setFromAxisAngle(UP, st.yaw); TMPS.set(hr * 1.04, hr * 0.5, hr * 1.04); TMPM.compose(TMPP.set(HD[0], HD[1] + 0.01, HD[2]), YQ, TMPS); bands.setMatrixAt(i, TMPM); COL.setRGB(1.4, 0.02, 0.04); bands.setColorAt(i, COL);
      TMPQ.setFromAxisAngle(V3(0, 0, 1), 0.5 * Math.sin(t * 9 + i)); TMPQ.premultiply(YQ); TMPS.set(hr * 1.1, hr * 0.14, hr * 0.2); TMPM.compose(TMPP.set(HD[0] - Math.cos(st.yaw) * hr * 1.35, HD[1] - 0.02, HD[2] + Math.sin(st.yaw) * hr * 1.35), TMPQ, TMPS); tails.setMatrixAt(i, TMPM); tails.setColorAt(i, COL);
    } else { bands.setMatrixAt(i, HIDE); tails.setMatrixAt(i, HIDE); }
  }
  for (const m of [limbs, joints, heads, bands, tails]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}

// ---------------------------------------------------------------- particles (ribbon rip, edge dust)
const EV = []; const evp = o => EV.push(Object.assign({ t: 0, n: 20, sp: 4, up: 0.8, col: [1, 1, 1], sz: 0.06, life: 0.8, g: 9.8, pos: [0, 0, 0], seed: EV.length * 977 + 13 }, o));
const pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), 2500); pm.frustumCulled = false; pm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2500 * 3), 3); scene.add(pm);
function updateParticles(t) {
  let idx = 0; const q = new THREE.Quaternion(), p = V3(), sc = V3(), m = new THREE.Matrix4(), c = new THREE.Color();
  for (const e of EV) { const age = t - e.t; if (age < 0 || age > e.life) continue; for (let k = 0; k < e.n && idx < 2500; k++) { const r1 = rnd(e.seed + k * 3.1), r2 = rnd(e.seed + k * 5.7 + 1), r3 = rnd(e.seed + k * 9.3 + 2), th = r1 * 6.283, s = e.sp * (0.35 + 0.65 * r3), h = r2 * e.up, vh = s * Math.sqrt(1 - h * h); p.set(e.pos[0] + Math.cos(th) * vh * age, e.pos[1] + s * h * age - 0.5 * e.g * age * age, e.pos[2] + Math.sin(th) * vh * age); sc.setScalar(e.sz * Math.sqrt(1 - age / e.life)); m.compose(p, q, sc); pm.setMatrixAt(idx, m); c.setRGB(...e.col); pm.setColorAt(idx, c); idx++; } }
  pm.count = idx; pm.instanceMatrix.needsUpdate = true; pm.instanceColor.needsUpdate = true;
  const dm = new THREE.Matrix4(), ds = V3(), dp = V3(); dust.forEach((d, i) => { dp.set(d[0] + t * 0.6, d[1] + Math.sin(t + d[3] * 6) * 0.3, d[2]); ds.setScalar(0.03 + 0.03 * d[3]); dm.compose(dp, q, ds); dustM.setMatrixAt(i, dm); }); dustM.instanceMatrix.needsUpdate = true;
}
evp({ t: 3.0, pos: [heroX(3.0) + 0.3, 1.9, HZ], n: 30, sp: 3.5, up: 1, col: [3, 0.2, 0.2], sz: 0.05, life: 0.9, g: 3 });
for (const r of RT) evp({ t: r.tr, pos: [r.xr, 1.8, r.zr], n: 26, sp: 3, up: 1, col: [3.2, 3.2, 3.6], sz: 0.045, life: 0.8, g: 3 }), evp({ t: r.tr, pos: [r.xr, 1.8, r.zr], n: 16, sp: 2.5, up: 1, col: [3, 0.2, 0.2], sz: 0.05, life: 0.8, g: 3 });
for (const a of AG) if (!a.dead && !a.hero && a.rec == null && a.tf < 9.5 && a.seed % 3 == 0) evp({ t: a.tf, pos: [EDGE + a.ed, 0.15, a.z], n: 5, sp: 1.8, up: 0.9, col: [0.5, 0.52, 0.6], sz: 0.1, life: 0.9, g: -0.4 });

// ---------------------------------------------------------------- camera
function cam(px, py, pz, tx, ty, tz, fov) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); }
const CUTS = [2.4, 5.0, 7.6];
function camera_(t) {
  const hx = heroX(t);
  if (t < 2.4) cam(49 + 1.2 * t, 4.2 + 0.3 * t, 17, 59, 0.8, 3.5, 44);
  else if (t < 5.0) cam(hx - 5.0 + 0.3 * (t - 2.4), 2.4, 14.5, hx + 0.4, 1.5, 5.5, 38);
  else if (t < 7.6) cam(hx - 0.6 - 0.3 * (t - 5), 2.0 + 0.1 * (t - 5), 12.5, hx - 0.5, 1.15, 6.0, 36);
  else { const u = rm(7.6, 10, t); cam(lerp(44, 40, u), lerp(8, 30, sstep(u)), lerp(20, 8, u), 56, -2, 1, 42); }
}
const els = { fl: document.getElementById('fl') };
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const K = 3, acc = document.getElementById('acc'), g2 = acc.getContext('2d'), gl = document.getElementById('gl');
  for (let k = 0; k < K; k++) {
    const ts = Math.max(0, (n + (k - 1) * 0.25) / FPS);
    camera_(ts); updateAgents(ts); updateParticles(ts); sky.position.copy(camera.position); composer.render();
    g2.globalAlpha = 1 / (k + 1); g2.drawImage(gl, 0, 0);
  }
  const t = n / FPS;
  let f = 0; for (const c of CUTS) if (t >= c) f = Math.max(f, 0.35 * Math.exp(-(t - c) * 14)); if (t >= 3.0) f = Math.max(f, 0.2 * Math.exp(-(t - 3.0) * 18)); els.fl.style.opacity = clamp(f);
};
document.fonts.ready.then(() => { window.setFrame(0); window.READY = true; });
