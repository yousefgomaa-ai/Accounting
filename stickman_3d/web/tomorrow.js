import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// "That's Tomorrow's Problem" — 10 s test.  Two-storey glowing diorama: TODAY (warm, upper floor) drops chores through
// trapdoors onto TOMORROW (cool, lower floor) who catches and carries them.
const W = 1080, H = 1920, FPS = 60, DUR = 10;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rm = (a, b, x) => clamp((x - a) / (b - a));
const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const eIn = t => { t = clamp(t); return t * t * t; };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const bump = (a, b, t) => Math.sin(Math.PI * rm(a, b, t));

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060c);
const VH = 8.2, VW = VH * W / H;
const camera = new THREE.OrthographicCamera(-VW / 2, VW / 2, VH / 2, -VH / 2, 0.1, 50); camera.position.z = 10;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.22, 0.5, 0.97));
composer.addPass(new OutputPass());

await document.fonts.load('700 40px "Barlow Condensed"'); await document.fonts.load('40px Anton');
function tex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const bas = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.color.setRGB(r, g, b); return m; };
const box = (w, h, d, m, x, y, z = 0, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
const plane = (w, h, m, x, y, z = 0, parent = scene) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); parent.add(o); return o; };

// ------------------------------------------------------------------ choreography (all timing is derived from these)
const G = 9.8, V = 1.25, FQ = 1.55, FLOOR_T = 0, FLOOR_M = -4;
const BEAT = [{ tk: -0.15, k: 'books' }, { tk: 2.9, k: 'dish' }, { tk: 5.3, k: 'plate' }, { tk: 7.5, k: 'phone' }];
// Today's forward position (slows down while kicking so the planted foot never over-stretches)
const XT = []; { let x = 0.4; for (let i = 0; i <= 2600; i++) { const t = i / 240; let s = 1; for (const b of BEAT) if (b.k === 'dish' || b.k === 'plate') s -= 0.8 * bump(b.tk - 0.25, b.tk + 0.65, t); XT.push(x); x += V * s / 240; } }
const xT = t => { const f = clamp(t, 0, 10.8) * 240, i = Math.min(2599, Math.floor(f)); return lerp(XT[i], XT[i + 1], f - i); };
const spT = t => Math.abs(xT(t + 0.01) - xT(t - 0.01)) / 0.02;
const LAG = 0.34, xM = t => xT(t) - LAG;
const hipM = n => 0.84 - 0.05 * n;              // Tomorrow's hip height with n items carried
const ITEM_H = { books: 0.3, dish: 0.3, plate: 0, phone: 0.05 };
const HANDS_UP = 1.05, HANDS_CARRY = 0.55;
// Landing computation ---------------------------------------------------------------------------------------------
const ITEMS = []; {
  let count = 0, stackH = 0;
  for (const b of BEAT) {
    const it = { k: b.k, tk: b.tk };
    const n = count, hipH = hipM(n), handsY = FLOOR_M + hipH + (b.k === 'books' ? HANDS_UP : HANDS_CARRY);
    it.land = b.k === 'plate' ? FLOOR_M + hipH + 0.62 : handsY + stackH + ITEM_H[b.k] / 2;
    it.cx = b.k === 'plate' ? -0.15 : 0.36;                       // landing x offset relative to Tomorrow
    if (b.k === 'books') {
      it.tf = 0.0; const Td = Math.sqrt(2 * (0.12 - it.land) / G); it.tc = it.tf + Td; it.xh = xM(it.tc) + it.cx; it.x0 = it.xh; it.y0 = 0.12;
    } else if (b.k === 'dish' || b.k === 'plate') {
      const u = 3.0, tkc = b.tk + 0.12, Td = Math.sqrt(2 * (0.1 - it.land) / G), r = b.k === 'plate' ? 0.25 : 0.15, rd = b.k === 'plate' ? 0.42 : 0.6; let d = 1.1;
      for (let i = 0; i < 14; i++) { const ts = Math.max(0.1, (d - rd) / u), tf = tkc + ts, tc = tf + Td; d = xM(tc) + it.cx - xT(tkc); it.tf = tf; it.tc = tc; }
      it.tkc = tkc; it.xr = xT(tkc) + rd; it.xh = xT(tkc) + d; it.rest = r; it.Td = Td;
    } else { // phone: released from Today's hand, drifts forward, falls through the hole
      const tkc = b.tk + 0.14, y0 = 1.12, tz = Math.sqrt(2 * y0 / G); let vp = 1.0;
      const Td = Math.sqrt(2 * (0.0 - it.land) / G) * 1; it.tkc = tkc; it.Td = Td; it.tz = tkc + tz; it.tf = it.tz; it.tc = it.tz + Td;
      it.px0 = xT(tkc) + 0.3; vp = (xM(it.tc) + it.cx - it.px0) / (it.tc - tkc); it.vp = vp; it.xh = it.px0 + vp * tz;
    }
    count += b.k === 'plate' ? 1.4 : 1; stackH += ITEM_H[b.k]; it.n = count; ITEMS.push(it);
  }
}
const carriedAt = t => { let n = 0; for (const it of ITEMS) if (t >= it.tc) n = it.n; return n; };
// smooth the count so hips sink progressively after each landing
const hipMAt = t => { let n = 0, prev = 0; for (const it of ITEMS) { if (t >= it.tc) { n = lerp(prev, it.n, eOut(rm(it.tc, it.tc + 0.35, t))); } prev = it.n; if (t < it.tc) break; } return n; };
const tcFirst = ITEMS[0].tc;
const handsOff = t => lerp(HANDS_UP, HANDS_CARRY, eIO(rm(tcFirst + 0.08, tcFirst + 0.6, t)));
const dipAt = t => { let d = 0; for (const it of ITEMS) { const u = t - it.tc; if (u > 0) d += (it.k === 'plate' ? 0.13 : 0.085) * Math.exp(-u * 5.2) * Math.cos(15 * u) * (1 + it.n * 0.12); } return -d; };
window.EVENTS = { items: ITEMS.map(i => ({ k: i.k, tk: i.tk, tc: i.tc, tf: i.tf })), V, FQ };

// ------------------------------------------------------------------ materials / textures
function brickTex(base, v) {
  return tex(1024, 512, (g, w, h) => {
    g.fillStyle = v.mortar; g.fillRect(0, 0, w, h); const bh = 64, bw = 128;
    for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0), n = rnd(r * 31 + c * 7 + v.seed), k = 0.78 + n * 0.4;
      g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      g.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * rnd(r * 13 + c)})`; g.fillRect(x + 3, r * bh + 3, bw - 6, 5);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 3, r * bh + bh - 9, bw - 6, 6);
    }
  });
}
const wallT = brickTex([128, 88, 50], { mortar: '#2b1c10', seed: 1 }), wallB = brickTex([46, 64, 104], { mortar: '#0c1424', seed: 9 });
[wallT, wallB].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
const X0 = -10, X1 = 48, WALLW = X1 - X0;
wallT.repeat.set(WALLW / 8, 2.5 / 4); wallB.repeat.set(WALLW / 8, 3.6 / 4);
const wallTop = plane(WALLW, 2.5, bas(0.9, 0.85, 0.8, { map: wallT }), (X0 + X1) / 2, 1.25, -0.5);
const wallBot = plane(WALLW, 3.62, bas(0.75, 0.8, 0.95, { map: wallB }), (X0 + X1) / 2, -2.19, -0.5);
// dark overlay so the lamps do the lighting
const dimT = plane(WALLW, 2.5, new THREE.MeshBasicMaterial({ color: 0x120a04, transparent: true, opacity: 0.55 }), (X0 + X1) / 2, 1.25, -0.45);
const dimB = plane(WALLW, 3.62, new THREE.MeshBasicMaterial({ color: 0x03060f, transparent: true, opacity: 0.5 }), (X0 + X1) / 2, -2.19, -0.45);

// slabs (upper floor with trapdoor gaps) -----------------------------------------------------------------------------
const HOLES = ITEMS.map(i => i.xh), HW = 0.8;
const slabTex = tex(512, 128, (g, w, h) => { g.fillStyle = '#5b4026'; g.fillRect(0, 0, w, h); for (let c = 0; c < 4; c++) { g.fillStyle = `rgb(${95 + rnd(c) * 30 | 0},${68 + rnd(c) * 20 | 0},${40 + rnd(c) * 14 | 0})`; g.fillRect(c * 128 + 3, 4, 122, h - 8); g.fillStyle = 'rgba(255,220,150,.12)'; g.fillRect(c * 128 + 3, 4, 122, 6); } });
slabTex.wrapS = THREE.RepeatWrapping;
const slabM = bas(0.8, 0.66, 0.5, { map: slabTex }), slabEdge = bas(1.0, 0.7, 0.32), slabEdgeB = bas(0.22, 0.55, 1.0);
{
  const hs = [...HOLES].sort((a, b) => a - b); let cur = X0;
  for (const h of hs) { const a = cur, b = h - HW / 2; box(b - a, 0.38, 0.4, slabM, (a + b) / 2, -0.19, 0); box(b - a, 0.035, 0.42, slabEdge, (a + b) / 2, 0.0, 0.01); cur = h + HW / 2; }
  box(X1 - cur, 0.38, 0.4, slabM, (cur + X1) / 2, -0.19, 0); box(X1 - cur, 0.035, 0.42, slabEdge, (cur + X1) / 2, 0.0, 0.01);
  // ceiling slab of upper room + lower floor
  box(WALLW, 0.2, 0.4, bas(0.28, 0.2, 0.14), (X0 + X1) / 2, 2.55, 0);
  box(WALLW, 0.5, 0.4, bas(0.08, 0.11, 0.2), (X0 + X1) / 2, FLOOR_M - 0.25, 0); box(WALLW, 0.035, 0.42, slabEdgeB, (X0 + X1) / 2, FLOOR_M, 0.01);
  // void below
  plane(WALLW, 3, bas(0.012, 0.016, 0.03), (X0 + X1) / 2, FLOOR_M - 2.0, -0.4);
}
const stripe = tex(128, 64, (g, w, h) => { g.fillStyle = '#e8b21a'; g.fillRect(0, 0, w, h); g.fillStyle = '#16120a'; for (let i = -2; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, h); g.lineTo(i * 32 + 16, h); g.lineTo(i * 32 + 16 + 64, 0); g.lineTo(i * 32 + 64, 0); g.fill(); } });
const leafM = new THREE.MeshBasicMaterial({ map: stripe, color: new THREE.Color(0.9, 0.85, 0.7) });
const leaves = HOLES.map(h => [box(HW / 2, 0.36, 0.3, leafM, h - HW / 4, -0.18, 0), box(HW / 2, 0.36, 0.3, leafM, h + HW / 4, -0.18, 0)]);
const holeTimes = ITEMS.map(it => { const o = it.k === 'books' ? -1 : (it.tkc ?? it.tk) - 0.12; const c = it.tf + (it.k === 'phone' ? 0.35 : 0.5); return [o, c]; });
function setLeaves(t) {
  ITEMS.forEach((it, i) => { const [o, c] = holeTimes[i], op = eIO(rm(o, o + 0.22, t)) * (1 - eIO(rm(c, c + 0.28, t))), h = it.xh; leaves[i][0].position.x = h - HW / 4 - op * HW * 0.52; leaves[i][1].position.x = h + HW / 4 + op * HW * 0.52; });
}
const holeOpen = (i, t) => { const [o, c] = holeTimes[i]; return eIO(rm(o, o + 0.22, t)) * (1 - eIO(rm(c, c + 0.28, t))); };

// light cones ---------------------------------------------------------------------------------------------------------
const coneTex = tex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.globalAlpha = 0.85; g.fillRect(0, 0, w, h); });
function cone(x, y0, y1, w0, w1, col, a, z = -0.2) {
  const geo = new THREE.BufferGeometry(), pos = [x - w0 / 2, y0, 0, x + w0 / 2, y0, 0, x + w1 / 2, y1, 0, x - w1 / 2, y1, 0];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a }); m.color.setRGB(...col);
  const o = new THREE.Mesh(geo, m); o.position.z = z; scene.add(o); return o;
}
const lampG = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
function lamp(x, y, col, up) { const o = new THREE.Mesh(lampG, bas(...col)); o.position.set(x, y, 0.05); o.scale.set(0.22, 0.12, 0.12); if (!up) o.rotation.x = Math.PI; scene.add(o); }
for (let k = -3; k < 16; k++) {
  const xa = 0.9 + k * 3.3; lamp(xa, 2.46, [2.4, 1.7, 0.8], false); cone(xa, 2.4, 0.0, 0.3, 2.4, [1.0, 0.72, 0.38], 0.38);
  const xb = 2.5 + k * 3.3; lamp(xb, -0.42, [0.8, 1.5, 2.6], false); cone(xb, -0.45, FLOOR_M, 0.3, 2.6, [0.3, 0.55, 1.1], 0.32);
}
// hole light (warm beam from trapdoor down onto Tomorrow)
const holeBeams = HOLES.map(h => cone(h, -0.4, FLOOR_M, 0.8, 1.9, [1.0, 0.78, 0.45], 0, 0.15));

// windows + clock -------------------------------------------------------------------------------------------------------
const skyKeys = [[0, [150, 205, 250], [255, 235, 190]], [3.2, [160, 215, 255], [255, 244, 210]], [5.6, [190, 90, 160], [255, 150, 110]], [8, [60, 40, 110], [150, 70, 120]], [10, [22, 30, 70], [60, 40, 100]]];
function skyAt(t) { let i = 0; while (i < skyKeys.length - 2 && t > skyKeys[i + 1][0]) i++; const a = skyKeys[i], b = skyKeys[i + 1], u = eIO(rm(a[0], b[0], t)); return [a[1].map((v, j) => lerp(v, b[1][j], u)), a[2].map((v, j) => lerp(v, b[2][j], u))]; }
const winCv = document.createElement('canvas'); winCv.width = 128; winCv.height = 160; const winCt = winCv.getContext('2d');
const winTex = new THREE.CanvasTexture(winCv); winTex.colorSpace = THREE.SRGBColorSpace;
function drawWin(t) {
  const [top, bot] = skyAt(t), g = winCt, w = 128, h = 160, gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `rgb(${top.map(v => v | 0)})`); gr.addColorStop(1, `rgb(${bot.map(v => v | 0)})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = `rgba(255,255,255,${0.7 * (1 - rm(5, 7, t))})`; g.beginPath(); g.arc(90, 38, 14, 0, 7); g.fill();
  const stars = rm(6.5, 9, t); if (stars > 0) { g.fillStyle = `rgba(255,255,255,${stars})`; for (let i = 0; i < 14; i++) g.fillRect(rnd(i) * w, rnd(i + 5) * h * 0.7, 2, 2); }
  g.strokeStyle = '#2a1a0c'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.stroke(); winTex.needsUpdate = true;
}
const winM = bas(1.25, 1.25, 1.25, { map: winTex });
for (let k = -3; k < 16; k++) { const x = 2.55 + k * 3.3 - 0.0; plane(0.78, 1.0, winM, x, 1.2, -0.3); if (k % 2 === 0) { const xx = x - 1.65; } }
const nightT = tex(128, 160, (g, w, h) => { g.fillStyle = '#071127'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fb3ff'; for (let i = 0; i < 12; i++) g.fillRect(rnd(i + 3) * w, rnd(i + 9) * h, 2, 2); g.strokeStyle = '#0a1430'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); });
for (let k = -3; k < 16; k++) plane(0.78, 1.0, bas(0.95, 1.05, 1.5, { map: nightT }), 0.9 + k * 3.3 + 0.0, -2.35, -0.3);
const clockM = tex(128, 128, (g, w, h) => { g.fillStyle = '#e9e4d2'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#1b1710'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#1b1710'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(64 + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, 4); } });
const clockDisc = plane(0.5, 0.5, bas(1.2, 1.2, 1.1, { map: clockM }), 4.6, 1.75, -0.28);
const hMin = box(0.018, 0.2, 0.01, bas(0.05, 0.05, 0.05), 4.6, 1.75, -0.26), hHr = box(0.022, 0.14, 0.01, bas(0.05, 0.05, 0.05), 4.6, 1.75, -0.26);
function setClock(t) { const a = t * 3.0; hMin.position.set(4.6 + Math.sin(a) * 0.1, 1.75 + Math.cos(a) * 0.1, -0.26); hMin.rotation.z = -a; const b = t * 0.25; hHr.position.set(4.6 + Math.sin(b) * 0.07, 1.75 + Math.cos(b) * 0.07, -0.26); hHr.rotation.z = -b; }

// ------------------------------------------------------------------ glowing stick figures with 2-bone IK
const cylG = new THREE.CylinderGeometry(1, 1, 1, 12), sphG = new THREE.SphereGeometry(1, 16, 12);
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function seg(m, ax, ay, az, bx, by, bz, r) { _a.set(ax, ay, az); _b.set(bx, by, bz); _d.subVectors(_b, _a); const L = Math.max(_d.length(), 1e-4); m.position.copy(_a).add(_b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / L)); m.scale.set(r, L, r); }
function ik2(rx, ry, tx, ty, l1, l2, bend) {
  let dx = tx - rx, dy = ty - ry, d = Math.hypot(dx, dy); d = clamp(d, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3); const ux = dx / Math.hypot(dx, dy || 1e-6), uy = dy / Math.hypot(dx, dy || 1e-6);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); return [rx + ux * a - uy * h * bend, ry + uy * a + ux * h * bend, rx + ux * d, ry + uy * d];
}
class Fig {
  constructor(col, glow) {
    this.g = new THREE.Group(); scene.add(this.g); this.col = col;
    const mk = (geo, k) => { const m = new THREE.Mesh(geo, bas(col[0] * k, col[1] * k, col[2] * k)); this.g.add(m); return m; };
    this.torso = mk(cylG, 1); this.head = mk(sphG, 1); this.neck = mk(cylG, 1);
    this.arm = [0, 1].map(i => [mk(cylG, i ? 0.7 : 1), mk(cylG, i ? 0.7 : 1), mk(sphG, i ? 0.7 : 1), mk(sphG, i ? 0.7 : 1)]);
    this.leg = [0, 1].map(i => [mk(cylG, i ? 0.7 : 1), mk(cylG, i ? 0.7 : 1), mk(sphG, i ? 0.7 : 1), mk(cylG, i ? 0.7 : 1)]);
    this.hipJ = mk(sphG, 1); this.shJ = mk(sphG, 1);
    const gt = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.4), new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color(...glow), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.glow.position.z = -0.1; this.g.add(this.glow);
  }
  // P: hip [x,y], lean, tilt, feet [[x,y],[x,y]] (world), hands [[x,y],[x,y]] (world)
  update(P) {
    const R = 0.062, [hx, hy] = P.hip, ls = Math.sin(P.lean), lc = Math.cos(P.lean);
    const ch = [hx + ls * 0.5, hy + lc * 0.5], sh = [ch[0] - ls * 0.03, ch[1] - lc * 0.03], ta = P.lean + P.tilt, hd = [ch[0] + Math.sin(ta) * 0.27, ch[1] + Math.cos(ta) * 0.27];
    seg(this.torso, hx, hy, 0, ch[0], ch[1], 0, 0.068); seg(this.neck, ch[0], ch[1], 0, hd[0], hd[1], 0, 0.05); this.head.position.set(hd[0], hd[1], 0); this.head.scale.setScalar(0.128);
    this.hipJ.position.set(hx, hy, 0); this.hipJ.scale.setScalar(0.075); this.shJ.position.set(sh[0], sh[1], 0); this.shJ.scale.setScalar(0.07);
    for (let i = 0; i < 2; i++) {
      const z = i ? -0.09 : 0.09, A = this.arm[i], [ex, ey, hx2, hy2] = ik2(sh[0], sh[1], P.hands[i][0], P.hands[i][1], 0.33, 0.31, -1);
      seg(A[0], sh[0], sh[1], z, ex, ey, z, R * 0.9); seg(A[1], ex, ey, z, hx2, hy2, z, R * 0.82); A[2].position.set(ex, ey, z); A[2].scale.setScalar(R * 1.0); A[3].position.set(hx2, hy2, z); A[3].scale.setScalar(R * 1.12);
      const [kx, ky, fx, fy] = ik2(hx, hy, P.feet[i][0], P.feet[i][1], 0.44, 0.44, 1), L = this.leg[i], lz = i ? -0.05 : 0.05;
      seg(L[0], hx, hy, lz, kx, ky, lz, R * 1.05); seg(L[1], kx, ky, lz, fx, fy, lz, R); L[2].position.set(kx, ky, lz); L[2].scale.setScalar(R * 1.05); seg(L[3], fx - 0.01, fy + 0.035, lz, fx + 0.13, fy + 0.03, lz, R * 0.85);
    }
    this.glow.position.x = hx; this.glow.position.y = hy + 0.45;
  }
}
const TODAY = new Fig([1.1, 0.88, 0.58], [0.5, 0.3, 0.08]), TOMO = new Fig([0.5, 0.66, 0.95], [0.08, 0.16, 0.4]);
TODAY.g.position.z = 0.3; TOMO.g.position.z = 0.3;
function feetWalk(x, t, floor, sp, fq, ph0, hipH) {
  const S = Math.min(sp * 0.55 / fq / 2, 0.24), r = [], ph = t * fq + ph0;
  for (let i = 0; i < 2; i++) { let u = ph + i * 0.5; u -= Math.floor(u); let fx, fy = 0; if (u < 0.55) fx = S - 2 * S * (u / 0.55); else { const w = (u - 0.55) / 0.45; fx = -S + 2 * S * eIO(w); fy = 0.15 * Math.sin(Math.PI * w); } r.push([x + fx, floor + fy]); }
  return r;
}
function armsWalk(hip, lean, t, fq, ph0, amp) { const sh = [hip[0] + Math.sin(lean) * 0.47, hip[1] + Math.cos(lean) * 0.47], r = [], ph = t * fq + ph0; for (let i = 0; i < 2; i++) { const a = amp * Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI); r.push([sh[0] + Math.sin(a) * 0.5, sh[1] - Math.cos(a) * 0.5 + 0.02]); } return r; }

// ------------------------------------------------------------------ Today
const PHONE_REL = [0.27, 0.42];
function todayPose(t) {
  const x = xT(t), sp = spT(t), hipH = 0.82, bob = 0.02 * Math.cos(2 * Math.PI * (t * FQ) * 2 / 2 * 2), hip = [x, FLOOR_T + hipH + bob];
  let lean = 0.07, tilt = -0.05; const feet = feetWalk(x, t, FLOOR_T, sp, FQ, 0.1, hipH), hands = armsWalk(hip, lean, t, FQ, 0.1, 0.55);
  // phone in the right (near) hand until released
  const ph = ITEMS[3], holding = t < ph.tkc;
  if (holding) { const tk = ph.tk, w = 1 - eIO(rm(tk - 0.25, tk, t)); hands[0] = [lerp(x + 0.5, x + PHONE_REL[0], w) , lerp(hip[1] + 0.3, hip[1] + PHONE_REL[1], w)]; if (t < tk - 0.3) { hands[0] = [x + PHONE_REL[0] + 0.02 * Math.sin(t * 5), hip[1] + PHONE_REL[1]]; } tilt = -0.28 * (1 - rm(tk - 0.3, tk, t)) - 0.05; }
  // kicks
  for (const it of ITEMS) {
    if (it.k !== 'dish' && it.k !== 'plate') continue;
    const tkc = it.tkc, w = eIO(rm(tkc - 0.5, tkc - 0.22, t)) * (1 - eIO(rm(tkc + 0.3, tkc + 0.62, t)));
    if (w <= 0) continue;
    const reach = it.xr, wind = eIO(rm(tkc - 0.3, tkc - 0.02, t)), strike = eOut(rm(tkc - 0.02, tkc + 0.12, t)), ret = eIO(rm(tkc + 0.16, tkc + 0.5, t));
    let kf;
    if (it.k === 'dish') kf = [lerp(lerp(x - 0.05, x - 0.3, wind), reach + 0.1, strike) , lerp(lerp(FLOOR_T + 0.02, FLOOR_T + 0.28, wind), FLOOR_T + 0.12, strike)];
    else kf = [lerp(x + 0.1, x + 0.34, wind * (1 - strike)) + 0.1 * strike, lerp(lerp(FLOOR_T + 0.02, FLOOR_T + 0.62, wind), FLOOR_T + 0.5, strike)];
    kf = [lerp(kf[0], x + 0.15, ret), lerp(kf[1], FLOOR_T + 0.03, ret)];
    feet[0] = [lerp(feet[0][0], kf[0], w), lerp(feet[0][1], kf[1], w)];
    // planted support leg
    const hold = feetWalk(xT(tkc - 0.5), tkc - 0.5, FLOOR_T, V, FQ, 0.1, hipH)[1]; feet[1] = [lerp(feet[1][0], hold[0], w), feet[1][1]];
    lean += 0.1 * w * (1 - strike * 0.5) - 0.18 * w * wind * (it.k === 'plate' ? 0.8 : 0.4); tilt -= 0.25 * w;
    hands[1] = [lerp(hands[1][0], hip[0] - 0.35, w * wind), lerp(hands[1][1], hip[1] + 0.35, w * wind)];
  }
  // phone release gesture
  { const tk = ph.tk, tr = ph.tkc; const w = eIO(rm(tk - 0.02, tk + 0.1, t)) * (1 - eIO(rm(tr + 0.2, tr + 0.6, t))); if (w > 0) { hands[0] = [lerp(hands[0][0], x + 0.6, w), lerp(hands[0][1], hip[1] + 0.12, w)]; tilt = lerp(tilt, -0.55, w); lean += 0.08 * w; } }
  return { hip, lean, tilt, feet, hands };
}
// ------------------------------------------------------------------ Tomorrow
const ST_BOOKS = ITEMS[0];
function tomoPose(t) {
  const x = xM(t), sp = spT(t), n = hipMAt(t), hipH = hipM(n) + dipAt(t), hip = [x, FLOOR_M + hipH + 0.015 * Math.cos(4 * Math.PI * (t * FQ + 0.4))];
  let lean = 0.06 + 0.055 * n, tilt = 0.05;
  const feet = feetWalk(x, t, FLOOR_M, sp, FQ * 0.92, 0.55, hipH);
  const up = handsOff(t), hy = hip[1] + up, sx = hip[0] + Math.sin(lean) * 0.47;
  const hands = [[x + 0.36 + 0.03, hy], [x + 0.36 - 0.02, hy + 0.01]];
  if (t < tcFirst) { lean = -0.12; tilt = -0.55 * eIO(rm(0.0, tcFirst - 0.1, t)) - 0.05; const reach = 1 - 0.0; hands[0] = [x + 0.2, hip[1] + 1.02]; hands[1] = [x + 0.26, hip[1] + 1.0]; hands[0][0] += 0.07 * Math.sin(t * 8); }
  else tilt = lerp(-0.35, 0.05, eIO(rm(tcFirst, tcFirst + 0.5, t)));
  // look up at each incoming item
  for (const it of ITEMS) if (it.k !== 'books') { const w = bump(it.tf - 0.2, it.tc + 0.05, t); tilt -= 0.4 * w; lean -= 0.06 * w; }
  return { hip, lean, tilt, feet, hands };
}

// ------------------------------------------------------------------ props
function labelTex(txt, col, bord) { return tex(256, 84, (g, w, h) => { g.fillStyle = 'rgba(14,12,10,.92)'; g.strokeStyle = bord; g.lineWidth = 6; const r = 18; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, r); g.fill(); g.stroke(); g.fillStyle = col; g.font = '700 46px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); }); }
const lblToday = plane(0.62, 0.2, bas(1, 1, 1, { map: labelTex('TODAY', '#ffe9b0', '#e9b040'), transparent: true }), 0, 0, 0.6), lblTomo = plane(0.78, 0.25, bas(1, 1, 1, { map: labelTex('TOMORROW', '#bfe0ff', '#5aa8ff'), transparent: true }), 0, FLOOR_M - 0.42, 0.6);
const txtTex = (t1, c1, bg, w = 256, h = 128) => tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = c1; g.font = '700 54px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t1, w / 2, h / 2); });
const bookCols = [[0.85, 0.25, 0.2], [0.2, 0.5, 0.85], [0.95, 0.7, 0.2]];
const itemG = {};
{ // books
  const g = new THREE.Group(); bookCols.forEach((c, i) => { const b = box(0.56 - i * 0.03, 0.1, 0.32, bas(...c.map(v => v * 1.15)), 0, 0.05 + i * 0.1, 0, g); }); const lab = plane(0.3, 0.075, bas(1, 1, 1, { map: txtTex('EXAM', '#222', '#f4ecd6') }), 0.12, 0.15, 0.17, g); itemG.books = g;
  // dish stack
  const d = new THREE.Group(); [[0.2, 0.0, [0.3, 0.75, 0.75]], [0.18, 0.1, [0.95, 0.75, 0.3]], [0.15, 0.2, [0.85, 0.4, 0.45]]].forEach(([r, y, c]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 0.7, 0.11, 18), bas(...c)); m.position.y = y + 0.055; d.add(m); }); itemG.dish = d;
  // gym plate
  const p = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 28), bas(0.12, 0.12, 0.14)); disc.rotation.x = Math.PI / 2; p.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 36), bas(2.2, 0.35, 0.2)); ring.position.z = 0.04; p.add(ring); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12), bas(0.6, 0.6, 0.65)); hub.rotation.x = Math.PI / 2; p.add(hub);
  const lt = plane(0.2, 0.07, bas(1, 1, 1, { map: txtTex('GYM', '#fff', '#16161a') }), 0, 0.12, 0.045, p); itemG.plate = p;
  // phone
  const ph = new THREE.Group(); box(0.11, 0.2, 0.025, bas(0.08, 0.08, 0.1), 0, 0.0, 0, ph); const sc = plane(0.09, 0.17, bas(0.5, 2.6, 1.2), 0, 0.0, 0.015, ph); itemG.phone = ph;
  const glowT = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: glowT, color: new THREE.Color(0.15, 1.0, 0.45), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 })); pg.position.z = -0.02; ph.add(pg); itemG.phoneGlow = pg;
  for (const k in itemG) if (itemG[k].isObject3D && k !== 'phoneGlow') scene.add(itemG[k]);
}
for (const k of ['books', 'dish', 'plate', 'phone']) itemG[k].position.z = 0.55;

const sparkT = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const sparks = []; for (let i = 0; i < 120; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sparkT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.z = 0.7; scene.add(m); sparks.push(m); }
const flashes = ITEMS.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sparkT, color: new THREE.Color(1.5, 1.4, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.z = 0.8; scene.add(m); return m; });
const dust = []; for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sparkT, color: new THREE.Color(1, 0.85, 0.6), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.z = 0.2; scene.add(m); dust.push(m); }

// ------------------------------------------------------------------ items state
function itemState(it, t, tom) {
  const k = it.k; let pos = null, rot = 0, show = true, glow = 0;
  const pileBase = [tom.hip[0] + 0.36 * Math.cos(tom.lean) , tom.hands[0][1]];
  // stack offset (heights before this item)
  let off = 0; for (const o of ITEMS) { if (o === it) break; if (t >= o.tc) off += ITEM_H[o.k]; }
  const wob = ITEMS.reduce((s, o) => { const u = t - o.tc; return u > 0 ? s + (0.03 + 0.018 * o.n) * Math.exp(-u * 2.6) * Math.sin(12 * u) : s; }, 0);
  const landedPos = () => {
    if (k === 'plate') return [tom.hip[0] + it.cx, tom.hip[1] + 0.62, 0.55];
    const y = pileBase[1] + off + ITEM_H[k] / 2, hgt = off + ITEM_H[k] / 2, sw = Math.sin(wob) * hgt; return [pileBase[0] - sw * 1.0 + 0.0, y, wob];
  };
  if (k === 'books') {
    if (t < it.tf) show = false; else if (t < it.tc) { const u = t - it.tf; pos = [it.xh, it.y0 - 0.5 * G * u * u]; rot = 0.1 * Math.sin(u * 9); } else { const p = landedPos(); pos = [p[0], p[1]]; rot = p[2]; }
  } else if (k === 'dish' || k === 'plate') {
    const r = it.rest || 0.15;
    if (t < it.tkc) { pos = [it.xr, FLOOR_T + (k === 'plate' ? 0.25 : 0.0) + (k === 'dish' ? 0.15 : 0)]; }
    else if (t < it.tf) { const u = (t - it.tkc) / (it.tf - it.tkc), yy = (k === 'plate' ? 0.25 : 0.15) + 0.35 * Math.sin(Math.PI * u) * (k === 'plate' ? 1 : 1.2); pos = [lerp(it.xr, it.xh, eIO(u * 0.3 + u * 0.7)), yy]; rot = u * (k === 'plate' ? -9 : 6); }
    else if (t < it.tc) { const u = t - it.tf; pos = [it.xh, 0.15 - 0.5 * G * u * u]; rot = (k === 'plate' ? -9 : 6) + u * (k === 'plate' ? -8 : 7); }
    else { const p = landedPos(); pos = [p[0], p[1]]; rot = k === 'plate' ? (0.2 + 0.12 * Math.sin(12 * (t - it.tc)) * Math.exp(-(t - it.tc) * 3)) : p[2]; }
  } else if (k === 'phone') {
    const td = todayPose(t);
    if (t < it.tkc) { const hnd = td.hands[0]; pos = [hnd[0] + 0.02, hnd[1] + 0.1]; rot = -0.1; glow = 0.5 + 0.3 * Math.sin(t * 6); }
    else if (t < it.tc) { const u = t - it.tkc; pos = [it.px0 + it.vp * u, 1.12 - 0.5 * G * u * u]; rot = u * 3.5; glow = 1.0; }
    else { const p = landedPos(); pos = [p[0], p[1]]; rot = p[2] * 1.4; glow = 0.9 + 0.5 * Math.sin((t - it.tc) * 9); }
  }
  return { pos, rot, show, glow };
}
function setSparks(t) {
  let n = 0;
  ITEMS.forEach((it, i) => {
    const u = t - it.tc, f = flashes[i];
    if (u > 0 && u < 0.35) { const s = (0.25 + 0.9 * eOut(u / 0.35)) * (it.k === 'books' ? 1.0 : 0.7); const tp = tomoPose(it.tc); f.position.set(tp.hip[0] + (it.k === 'plate' ? -0.15 : 0.36), it.land, 0.8); f.scale.set(s, s, 1); f.material.opacity = 1 - u / 0.35; f.visible = true; } else f.visible = false;
    for (let j = 0; j < 9 && n < sparks.length; j++, n++) {
      const m = sparks[n], uu = t - it.tc - 0.02;
      if (uu < 0 || uu > 0.7) { m.visible = false; continue; }
      const a = (j / 9) * Math.PI * 2 + i, sp = 1.2 + 1.5 * rnd(i * 10 + j), tp = tomoPose(it.tc), cx = tp.hip[0] + (it.k === 'plate' ? -0.15 : 0.36), cy = it.land;
      m.position.set(cx + Math.cos(a) * sp * uu, cy + Math.sin(a) * sp * uu * 0.9 - 2.2 * uu * uu, 0.8); const s = 0.06 * (1 - uu / 0.7); m.scale.set(s, s, 1); m.material.color.setRGB(2.6, 2.1, 1.4); m.visible = true;
    }
  });
  for (; n < sparks.length; n++) sparks[n].visible = false;
}

// ------------------------------------------------------------------ frame
const els = { fl: document.getElementById('fl'), title: document.getElementById('title') };
function frame(t, camx) {
  drawWin(t); setClock(t); setLeaves(t);
  const td = todayPose(t), tm = tomoPose(t); TODAY.update(td); TOMO.update(tm);
  lblToday.position.set(td.hip[0] + 0.12, td.hip[1] + 0.5 + 0.7 + 0.12, 0.6); lblTomo.position.x = tm.hip[0];
  for (let i = 0; i < ITEMS.length; i++) { const o = holeOpen(i, t), b = holeBeams[i]; b.material.opacity = 0.55 * o; }
  for (const it of ITEMS) {
    const s = itemState(it, t, tm), g = itemG[it.k];
    g.visible = s.show; if (s.pos) { g.position.set(s.pos[0], s.pos[1] - (it.k === 'books' ? 0.15 : it.k === 'dish' ? 0.15 : 0), 0.55); g.rotation.z = s.rot; }
    if (it.k === 'phone') { itemG.phoneGlow.material.opacity = 0.6 * s.glow; itemG.phoneGlow.scale.setScalar(0.9 + 0.2 * s.glow); }
  }
  // dish stack: origin is at the bottom — keep it visually at pos
  setSparks(t);
  dust.forEach((m, i) => { const x = camx + (rnd(i) - 0.5) * VW * 1.1, y = lerp(-4.5, 2.4, rnd(i + 3)) + 0.08 * Math.sin(t * 0.8 + i); m.position.x = x; m.position.y = y; const s = 0.03 + 0.03 * rnd(i + 9); m.scale.set(s, s, 1); m.material.opacity = 0.18 + 0.2 * Math.abs(Math.sin(t * 1.2 + i)); });
}
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const K = 3, acc = document.getElementById('acc'), g2 = acc.getContext('2d'), gl = document.getElementById('gl');
  for (let k = 0; k < K; k++) {
    const ts = Math.max(0, (n + (k - 1) * 0.25) / FPS), cx = xT(ts) + 0.18;
    camera.position.set(cx, -1.55 + 0.02 * Math.sin(ts * 1.3), 10); camera.updateMatrixWorld();
    frame(ts, cx); composer.render(); g2.globalAlpha = 1 / (k + 1); g2.drawImage(gl, 0, 0);
  }
  const t = n / FPS; els.title.style.opacity = clamp(1 - (t - 2.1) / 0.5) * clamp(t / 0.05 + 1);
  let f = 0; for (const it of ITEMS) { const u = t - it.tc; if (u > 0) f = Math.max(f, 0.07 * Math.exp(-u * 18)); } els.fl.style.opacity = f;
};
drawWin(0); window.setFrame(0); window.READY = true;
