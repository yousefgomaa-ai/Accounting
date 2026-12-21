import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// "THAT'S TOMORROW'S PROBLEM" — full 34 s.  Same idea as the reference (Today dumps chores on Tomorrow, Tomorrow collapses,
// everything lands back on Today, who finally deals with it), new design: wood-panel loft with a night skyline above,
// white-tiled metro tunnel below.
const W = 1080, H = 1920, FPS = 60, DUR = 34;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rm = (a, b, x) => clamp((x - a) / (b - a));
const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const eIn = t => { t = clamp(t); return t * t * t; };
const eBack = t => { t = clamp(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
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

// ================================================================== choreography
const G = 9.8, V = 1.25, FQ = 1.55, FLOOR_T = 0, FLOOR_M = -4;
const KICK = { dish: 1, plate: 1, bills: 1, mail: 1 };
const BEAT = [{ tk: -0.15, k: 'books' }, { tk: 2.9, k: 'dish' }, { tk: 5.3, k: 'plate' }, { tk: 7.5, k: 'phone' }, { tk: 9.7, k: 'bills' }, { tk: 11.15, k: 'mail' }];
const TCOL = 13.6, TVAN = 16.0, TPILE = 16.3, T_STOP = [14.4, 15.2];
const XT = []; { let x = 0.4; for (let i = 0; i <= 8400; i++) { const t = i / 240; let s = 1; for (const b of BEAT) if (KICK[b.k]) s -= 0.8 * bump(b.tk - 0.25, b.tk + 0.65, t); s *= 1 - eIO(rm(T_STOP[0], T_STOP[1], t)); XT.push(x); x += V * s / 240; } }
const xTt = t => { const f = clamp(t, 0, 34.9) * 240, i = Math.min(8399, Math.floor(f)); return lerp(XT[i], XT[i + 1], f - i); };
const spT = t => Math.abs(xTt(t + 0.01) - xTt(t - 0.01)) / 0.02;
const xs = xTt(15.4), PX = xs + 0.8, X2 = xs - 0.05;
// final walk (rejuvenated Today leaves)
const T_WALK = 31.4; const XF = []; { let x = X2; for (let i = 0; i <= 8400; i++) { const t = i / 240; XF.push(x); x += V * eIO(rm(T_WALK, T_WALK + 0.9, t)) / 240; } }
const xFt = t => { const f = clamp(t, 0, 34.9) * 240, i = Math.min(8399, Math.floor(f)); return lerp(XF[i], XF[i + 1], f - i); };
const spF = t => Math.abs(xFt(t + 0.01) - xFt(t - 0.01)) / 0.02;
const LAG = 0.34, xM = t => xTt(Math.min(t, TCOL)) - LAG;
const hipM = n => Math.max(0.5, 0.84 - 0.045 * n);
const ITEM_H = { books: 0.3, dish: 0.3, plate: 0, phone: 0.05, bills: 0.26, mail: 0.1 };
const HANDS_UP = 1.05, HANDS_CARRY = 0.55;
const ITEMS = []; {
  let count = 0, stackH = 0;
  for (const b of BEAT) {
    const it = { k: b.k, tk: b.tk }, n = count, hipH = hipM(n), handsY = FLOOR_M + hipH + (b.k === 'books' ? HANDS_UP : HANDS_CARRY);
    it.land = b.k === 'plate' ? FLOOR_M + hipH + 0.62 : handsY + stackH + ITEM_H[b.k] / 2;
    it.cx = b.k === 'plate' ? -0.15 : 0.36;
    if (b.k === 'books') { it.tf = 0.0; const Td = Math.sqrt(2 * (0.12 - it.land) / G); it.tc = it.tf + Td; it.xh = xM(it.tc) + it.cx; it.x0 = it.xh; it.y0 = 0.12; }
    else if (KICK[b.k]) {
      const u = 3.0, tkc = b.tk + 0.12, Td = Math.sqrt(2 * (0.1 - it.land) / G), rd = b.k === 'plate' ? 0.42 : 0.6; let d = 1.1;
      for (let i = 0; i < 14; i++) { const ts = Math.max(0.1, (d - rd) / u), tf = tkc + ts, tc = tf + Td; d = xM(tc) + it.cx - xTt(tkc); it.tf = tf; it.tc = tc; }
      it.tkc = tkc; it.xr = xTt(tkc) + rd; it.xh = xTt(tkc) + d; it.Td = Td;
    } else {
      const tkc = b.tk + 0.14, y0 = 1.12, tz = Math.sqrt(2 * y0 / G), Td = Math.sqrt(2 * (0.0 - it.land) / G);
      it.tkc = tkc; it.Td = Td; it.tz = tkc + tz; it.tf = it.tz; it.tc = it.tz + Td; it.px0 = xTt(tkc) + 0.3; it.vp = (xM(it.tc) + it.cx - it.px0) / (it.tc - tkc); it.xh = it.px0 + it.vp * tz;
    }
    count += b.k === 'plate' ? 1.4 : 1; stackH += ITEM_H[b.k]; it.n = count; ITEMS.push(it);
  }
}
const IT = {}; ITEMS.forEach(i => IT[i.k] = i);
const tcFirst = ITEMS[0].tc;
const hipMAt = t => { let n = 0, prev = 0; for (const it of ITEMS) { if (t >= it.tc) n = lerp(prev, it.n, eOut(rm(it.tc, it.tc + 0.35, t))); prev = it.n; if (t < it.tc) break; } return n; };
const handsOff = t => lerp(HANDS_UP, HANDS_CARRY, eIO(rm(tcFirst + 0.08, tcFirst + 0.6, t)));
const dipAt = t => { let d = 0; for (const it of ITEMS) { const u = t - it.tc; if (u > 0) d += (it.k === 'plate' ? 0.13 : 0.085) * Math.exp(-u * 5.2) * Math.cos(15 * u) * (1 + it.n * 0.12); } return -d; };
const HOLES = [...ITEMS.map(i => i.xh), PX], HW = 0.8, HP_OPEN = [15.2, 16.15];
// pile layout on Today's floor
const PILE_ORDER = ['books', 'dish', 'bills', 'mail', 'phone'];
const REM = { phone: 24.9, mail: 25.95, bills: 26.95, dish: 28.25, plate: 29.3, books: 30.45 };
const T_PHONE_PICK = 21.7;
const pileBase = k => { let y = 0; for (const o of PILE_ORDER) { if (o === k) return y; y += ITEM_H[o]; } return y; };
window.EVENTS = { items: ITEMS.map(i => ({ k: i.k, tk: i.tk, tc: i.tc, tf: i.tf, tkc: i.tkc })), TCOL, TVAN, TPILE, REM, FQ, V, xs, PX };

// ================================================================== design: loft (upper) + metro tunnel (lower)
const X0 = -10, X1 = 52, WALLW = X1 - X0, CX = (X0 + X1) / 2;
const woodTex = tex(1024, 512, (g, w, h) => { g.fillStyle = '#1b100a'; g.fillRect(0, 0, w, h); const pw = 64; for (let c = 0; c < w / pw; c++) { const k = 0.8 + rnd(c * 3 + 1) * 0.4; g.fillStyle = `rgb(${96 * k | 0},${60 * k | 0},${34 * k | 0})`; g.fillRect(c * pw + 2, 0, pw - 4, h); for (let j = 0; j < 14; j++) { g.strokeStyle = `rgba(30,16,8,${0.1 + rnd(c * 17 + j) * 0.15})`; g.lineWidth = 1 + rnd(j + c) * 1.5; const x = c * pw + 6 + rnd(c * 9 + j) * (pw - 12); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 4, h * 0.3, x - 4, h * 0.7, x + 2, h); g.stroke(); } g.fillStyle = 'rgba(255,200,140,.07)'; g.fillRect(c * pw + 2, 0, 5, h); } });
const tileTex = tex(1024, 512, (g, w, h) => { g.fillStyle = '#04100f'; g.fillRect(0, 0, w, h); const tw = 102, th = 51; for (let r = 0; r < h / th + 1; r++) for (let c = -1; c < w / tw + 1; c++) { const x = c * tw + (r % 2 ? tw / 2 : 0), k = 0.8 + rnd(r * 29 + c * 5 + 2) * 0.35; g.fillStyle = `rgb(${22 * k | 0},${70 * k | 0},${74 * k | 0})`; g.fillRect(x + 3, r * th + 3, tw - 6, th - 6); const gr = g.createLinearGradient(0, r * th, 0, r * th + th); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(0.35, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + 3, r * th + 3, tw - 6, th - 6); } });
[woodTex, tileTex].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
woodTex.repeat.set(WALLW / 4, 6 / 2); tileTex.repeat.set(WALLW / 3, 3.62 / 1.5);
plane(WALLW, 6, bas(0.85, 0.78, 0.72, { map: woodTex }), CX, 3.0, -0.5); plane(WALLW, 3.62, bas(0.8, 0.95, 0.95, { map: tileTex }), CX, -2.19, -0.5);
plane(WALLW, 6, new THREE.MeshBasicMaterial({ color: 0x0f0804, transparent: true, opacity: 0.5 }), CX, 3.0, -0.45); plane(WALLW, 3.62, new THREE.MeshBasicMaterial({ color: 0x02080c, transparent: true, opacity: 0.55 }), CX, -2.19, -0.45);
// slabs
const plankTex = tex(512, 128, (g, w, h) => { g.fillStyle = '#7a5530'; g.fillRect(0, 0, w, h); for (let c = 0; c < 8; c++) { const k = 0.85 + rnd(c + 4) * 0.3; g.fillStyle = `rgb(${160 * k | 0},${112 * k | 0},${66 * k | 0})`; g.fillRect(c * 64 + 2, 6, 60, h - 12); g.fillStyle = 'rgba(255,230,180,.15)'; g.fillRect(c * 64 + 2, 6, 60, 5); } });
plankTex.wrapS = THREE.RepeatWrapping;
const slabM = bas(0.8, 0.68, 0.55, { map: plankTex }), brass = bas(1.1, 0.8, 0.35), cyanEdge = bas(0.2, 0.7, 0.8);
{
  const hs = [...HOLES].sort((a, b) => a - b); let cur = X0;
  for (const h of hs) { const a = cur, b = h - HW / 2; box(b - a, 0.38, 0.4, slabM, (a + b) / 2, -0.19, 0); box(b - a, 0.035, 0.42, brass, (a + b) / 2, 0.0, 0.01); cur = h + HW / 2; }
  box(X1 - cur, 0.38, 0.4, slabM, (cur + X1) / 2, -0.19, 0); box(X1 - cur, 0.035, 0.42, brass, (cur + X1) / 2, 0.0, 0.01);
  box(WALLW, 0.2, 0.4, bas(0.2, 0.13, 0.09), CX, 6.1, 0);
  box(WALLW, 0.5, 0.4, bas(0.07, 0.1, 0.12), CX, FLOOR_M - 0.25, 0); box(WALLW, 0.035, 0.42, cyanEdge, CX, FLOOR_M, 0.01);
  box(WALLW, 0.05, 0.42, bas(1.2, 0.95, 0.2), CX, FLOOR_M + 0.03, 0.02);          // yellow platform-edge strip
  plane(WALLW, 3, bas(0.012, 0.016, 0.03), CX, FLOOR_M - 2.0, -0.4);
}
const hatchTex = tex(128, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6b7078'); gr.addColorStop(1, '#3a3e45'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff8a1e'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, i * 12, w, 2); } });
const leafM = new THREE.MeshBasicMaterial({ map: hatchTex, color: new THREE.Color(0.95, 0.95, 1) });
const leaves = HOLES.map(h => [box(HW / 2, 0.36, 0.3, leafM, h - HW / 4, -0.18, 0), box(HW / 2, 0.36, 0.3, leafM, h + HW / 4, -0.18, 0)]);
const holeTimes = HOLES.map((h, i) => { const it = ITEMS[i]; if (!it) return HP_OPEN; const o = it.k === 'books' ? -1 : (it.tkc ?? it.tk) - 0.12; return [o, it.tf + (it.k === 'phone' ? 0.35 : 0.5)]; });
const holeOpen = (i, t) => { const [o, c] = holeTimes[i]; return eIO(rm(o, o + 0.22, t)) * (1 - eIO(rm(c, c + 0.28, t))); };
function setLeaves(t) { HOLES.forEach((h, i) => { const op = holeOpen(i, t); leaves[i][0].position.x = h - HW / 4 - op * HW * 0.52; leaves[i][1].position.x = h + HW / 4 + op * HW * 0.52; }); }
// light cones
const coneTex = tex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.globalAlpha = 0.85; g.fillRect(0, 0, w, h); });
function cone(x, y0, y1, w0, w1, col, a, z = -0.2) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([x - w0 / 2, y0, 0, x + w0 / 2, y0, 0, x + w1 / 2, y1, 0, x - w1 / 2, y1, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a }); m.color.setRGB(...col); const o = new THREE.Mesh(geo, m); o.position.z = z; scene.add(o); return o;
}
const sphG = new THREE.SphereGeometry(1, 16, 12), cylG = new THREE.CylinderGeometry(1, 1, 1, 12);
for (let k = -3; k < 18; k++) {
  const xa = 0.9 + k * 3.3;   // pendant lamps (loft)
  box(0.012, 4.1, 0.01, bas(0.05, 0.05, 0.05), xa, 3.98, 0.04); const bulb = new THREE.Mesh(sphG, bas(2.6, 1.9, 1.0)); bulb.position.set(xa, 1.93, 0.05); bulb.scale.setScalar(0.11); scene.add(bulb); const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 18, 1, true), bas(0.1, 0.08, 0.06, { side: THREE.DoubleSide })); shade.position.set(xa, 2.03, 0.05); scene.add(shade);
  cone(xa, 1.92, 0.0, 0.2, 2.2, [1.0, 0.72, 0.4], 0.36);
  const xb = 2.5 + k * 3.3;   // fluorescent tubes (tunnel)
  box(1.1, 0.055, 0.05, bas(1.6, 2.4, 2.2), xb, -0.52, 0.05); box(1.2, 0.03, 0.05, bas(0.12, 0.14, 0.14), xb, -0.47, 0.04); cone(xb, -0.55, FLOOR_M, 1.1, 2.8, [0.35, 1.0, 0.9], 0.26);
}
for (let k = -3; k < 18; k++) { const y = -0.72; const p = new THREE.Mesh(cylG, bas(0.14, 0.17, 0.18)); p.rotation.z = Math.PI / 2; p.position.set(CX, y - (k % 2) * 0.0, -0.1); if (k === -3) { p.scale.set(0.05, WALLW, 0.05); scene.add(p); } }
const pipe2 = new THREE.Mesh(cylG, bas(0.1, 0.2, 0.22)); pipe2.rotation.z = Math.PI / 2; pipe2.position.set(CX, -0.95, -0.1); pipe2.scale.set(0.03, WALLW, 0.03); scene.add(pipe2);
for (let k = -3; k < 18; k++) { const x = 4.0 + k * 3.3; plane(0.55, 0.26, bas(1, 1, 1, { map: tex(128, 64, (g, w, h) => { g.fillStyle = '#0e2c2e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#43e0cf'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#9ff7ec'; g.font = '700 34px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B' + ((k + 5) % 9 + 1) + ' \u2192', w / 2, h / 2 + 2); }) }), x, -1.35, -0.3); }
// windows with skyline
const winCv = document.createElement('canvas'); winCv.width = 192; winCv.height = 288; const winCt = winCv.getContext('2d'); const winTex = new THREE.CanvasTexture(winCv); winTex.colorSpace = THREE.SRGBColorSpace;
const SKY = [[0, [120, 190, 245], [255, 232, 190]], [3.0, [130, 200, 250], [255, 240, 205]], [6.0, [170, 80, 150], [255, 140, 90]], [9.0, [46, 34, 100], [190, 80, 110]], [12, [10, 14, 40], [38, 30, 80]], [22.5, [10, 14, 40], [38, 30, 80]]];
const mixc = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
function skyAt(t) {
  if (t >= 22.5 && t < 31) { const u = (t - 22.5) / 8.5 * 3 * Math.PI * 2, d = 0.5 + 0.5 * Math.sin(u - Math.PI / 2), n = SKY[5], s = SKY[2], dd = SKY[0]; const c = d < 0.5 ? [mixc(n[1], s[1], d * 2), mixc(n[2], s[2], d * 2)] : [mixc(s[1], dd[1], (d - 0.5) * 2), mixc(s[2], dd[2], (d - 0.5) * 2)]; return c; }
  if (t >= 31) { const u = eIO(rm(31, 33.5, t)); return [mixc([10, 14, 40], [255, 200, 140], u), mixc([38, 30, 80], [255, 235, 190], u)].map(v => v); }
  let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], u = eIO(rm(a[0], b[0], t)); return [mixc(a[1], b[1], u), mixc(a[2], b[2], u)];
}
function drawWin(t) {
  const [top, bot] = skyAt(t), g = winCt, w = 192, h = 288, gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `rgb(${top.map(v => v | 0)})`); gr.addColorStop(1, `rgb(${bot.map(v => v | 0)})`); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const night = clamp(1 - (top[0] + top[1]) / 260); if (night > 0.3) { g.fillStyle = `rgba(255,255,255,${night})`; for (let i = 0; i < 18; i++) g.fillRect(rnd(i) * w, rnd(i + 5) * h * 0.5, 2, 2); }
  const layers = [[0.55, 'rgb(20,22,44)', 46, 0.0], [0.7, 'rgb(10,10,24)', 60, 0.5]];
  for (const [yb, col, bw, off] of layers) { g.fillStyle = col; for (let x = -10 + off * 20; x < w; x += bw) { const bh = h * (1 - yb) * (0.4 + rnd(x * 0.13 + off * 7) * 0.9); g.fillRect(x, h - bh, bw - 6, bh); g.fillStyle = `rgba(255,214,140,${0.25 + 0.65 * night})`; for (let yy = h - bh + 8; yy < h - 6; yy += 14) for (let xx = x + 5; xx < x + bw - 12; xx += 12) if (rnd(xx * 3 + yy) > 0.55) g.fillRect(xx, yy, 5, 7); g.fillStyle = col; } }
  g.strokeStyle = '#120b06'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h * 0.42); g.lineTo(w, h * 0.42); g.stroke(); winTex.needsUpdate = true;
}
const winM = bas(1.15, 1.15, 1.15, { map: winTex });
for (let k = -3; k < 18; k++) { plane(1.0, 1.5, winM, 2.55 + k * 3.3, 1.3, -0.3); }
const frameT = (c) => tex(64, 96, (g, w, h) => { g.fillStyle = '#16100c'; g.fillRect(0, 0, w, h); g.fillStyle = c[0]; g.fillRect(5, 5, w - 10, h - 10); g.fillStyle = c[1]; g.beginPath(); g.arc(w * 0.35, h * 0.4, 14, 0, 7); g.fill(); g.fillStyle = c[2]; g.fillRect(10, h * 0.62, w - 20, 14); });
const FR = [['#e8d9b4', '#d0583a', '#2c4a5a'], ['#233a52', '#f3c75a', '#e8d9b4'], ['#3a2c46', '#6fd0c4', '#f08a5a']];
for (let k = -3; k < 18; k++) plane(0.34, 0.5, bas(1, 1, 1, { map: frameT(FR[(k + 9) % 3]) }), 0.9 + k * 3.3 + 0.2, 1.45, -0.28);
const potG = new THREE.Group(); scene.add(potG);
for (let k = -3; k < 18; k += 2) { const px = 1.7 + k * 3.3 + 3.3; const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.26, 12), bas(0.55, 0.28, 0.2)); pot.position.set(px, 0.13, -0.2); scene.add(pot); for (let j = 0; j < 5; j++) { const lf = new THREE.Mesh(sphG, bas(0.12, 0.45 + rnd(k * 5 + j) * 0.2, 0.2)); lf.position.set(px + (j - 2) * 0.07, 0.42 + (j % 2) * 0.12, -0.2); lf.scale.set(0.06, 0.16, 0.05); lf.rotation.z = (j - 2) * 0.3; scene.add(lf); } }
const clockM = tex(128, 128, (g) => { g.fillStyle = '#e9e4d2'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#1b1710'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#1b1710'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(64 + Math.sin(a) * 46 - 2, 64 - Math.cos(a) * 46 - 2, 4, 4); } });
const CLK = 4.6; plane(0.46, 0.46, bas(1.1, 1.1, 1.0, { map: clockM }), CLK, 2.0, -0.28);
const hMin = box(0.018, 0.18, 0.01, bas(0.05, 0.05, 0.05), CLK, 2.0, -0.26), hHr = box(0.022, 0.12, 0.01, bas(0.05, 0.05, 0.05), CLK, 2.0, -0.26);
function setClock(t) { const a = t >= 23 && t < 31 ? 23 * 3 / 3 + (t - 23) * 14 : t * 3.0; hMin.position.set(CLK + Math.sin(a) * 0.09, 2.0 + Math.cos(a) * 0.09, -0.26); hMin.rotation.z = -a; const b = a / 12; hHr.position.set(CLK + Math.sin(b) * 0.06, 2.0 + Math.cos(b) * 0.06, -0.26); hHr.rotation.z = -b; }
// deadline sign
const dlC = document.createElement('canvas'); dlC.width = 256; dlC.height = 96; const dlX = dlC.getContext('2d'); const dlT = new THREE.CanvasTexture(dlC); dlT.colorSpace = THREE.SRGBColorSpace;
const DLX = xTt(9.6) + 2.2; const dl = plane(0.72, 0.27, bas(1.4, 1.4, 1.4, { map: dlT }), DLX, 2.05, -0.27);
function setDeadline(t) { const on = t >= 9.2 && (t < 10.4 || Math.floor(t * 3) % 2 === 0 || t > 14); dl.visible = t >= 9.2; dlX.fillStyle = '#150506'; dlX.fillRect(0, 0, 256, 96); dlX.strokeStyle = '#ff2a2a'; dlX.lineWidth = 6; dlX.strokeRect(3, 3, 250, 90); dlX.fillStyle = on ? '#ff3b30' : '#5a1512'; dlX.font = '700 72px "Barlow Condensed"'; dlX.textAlign = 'center'; dlX.textBaseline = 'middle'; dlX.fillText('12:00', 128, 52); dlT.needsUpdate = true; }

// ================================================================== figures with 2-bone IK
const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function seg(m, ax, ay, az, bx, by, bz, r) { _a.set(ax, ay, az); _b.set(bx, by, bz); _d.subVectors(_b, _a); const L = Math.max(_d.length(), 1e-4); m.position.copy(_a).add(_b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / L)); m.scale.set(r, L, r); }
function ik2(rx, ry, tx, ty, l1, l2, bend) { const dx = tx - rx, dy = ty - ry, dd = Math.hypot(dx, dy) || 1e-6; const d = clamp(dd, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), ux = dx / dd, uy = dy / dd, a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); return [rx + ux * a - uy * h * bend, ry + uy * a + ux * h * bend, rx + ux * d, ry + uy * d]; }
const glowT = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
class Fig {
  constructor(col, glow) {
    this.g = new THREE.Group(); scene.add(this.g); this.col = col; this.mats = [];
    const mk = (geo, k) => { const mt = bas(col[0] * k, col[1] * k, col[2] * k); mt.userData.k = k; this.mats.push(mt); const m = new THREE.Mesh(geo, mt); this.g.add(m); return m; };
    this.torso = mk(cylG, 1); this.head = mk(sphG, 1); this.neck = mk(cylG, 1);
    this.arm = [0, 1].map(i => [mk(cylG, i ? 0.7 : 1), mk(cylG, i ? 0.7 : 1), mk(sphG, i ? 0.7 : 1), mk(sphG, i ? 0.7 : 1)]);
    this.leg = [0, 1].map(i => [mk(cylG, i ? 0.7 : 1), mk(cylG, i ? 0.7 : 1), mk(sphG, i ? 0.7 : 1), mk(cylG, i ? 0.7 : 1)]);
    this.hipJ = mk(sphG, 1); this.shJ = mk(sphG, 1);
    this.hair = new THREE.Mesh(sphG, bas(0.85, 0.85, 0.9)); this.g.add(this.hair); this.hair.visible = false;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.4), new THREE.MeshBasicMaterial({ map: glowT, color: new THREE.Color(...glow), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.glow.position.z = -0.1; this.g.add(this.glow); this.glow0 = glow;
  }
  gain(k) { for (const m of this.mats) m.color.setRGB(this.col[0] * m.userData.k * k, this.col[1] * m.userData.k * k, this.col[2] * m.userData.k * k); this.glow.material.color.setRGB(this.glow0[0] * k, this.glow0[1] * k, this.glow0[2] * k); }
  update(P) {
    const R = 0.062, [hx, hy] = P.hip, ls = Math.sin(P.lean), lc = Math.cos(P.lean);
    const ch = [hx + ls * 0.5, hy + lc * 0.5], sh = [ch[0] - ls * 0.03, ch[1] - lc * 0.03], ta = P.lean + P.tilt, hd = [ch[0] + Math.sin(ta) * 0.27, ch[1] + Math.cos(ta) * 0.27];
    seg(this.torso, hx, hy, 0, ch[0], ch[1], 0, 0.068); seg(this.neck, ch[0], ch[1], 0, hd[0], hd[1], 0, 0.05); this.head.position.set(hd[0], hd[1], 0); this.head.scale.setScalar(0.128);
    this.hair.visible = (P.age || 0) > 0.5; if (this.hair.visible) { this.hair.position.set(hd[0] - Math.sin(ta) * 0.0, hd[1] + 0.045, -0.01); this.hair.scale.set(0.138, 0.1, 0.138); }
    this.hipJ.position.set(hx, hy, 0); this.hipJ.scale.setScalar(0.075); this.shJ.position.set(sh[0], sh[1], 0); this.shJ.scale.setScalar(0.07);
    for (let i = 0; i < 2; i++) {
      const z = i ? -0.09 : 0.09, A = this.arm[i], [ex, ey, hx2, hy2] = ik2(sh[0], sh[1], P.hands[i][0], P.hands[i][1], 0.33, 0.31, -1);
      seg(A[0], sh[0], sh[1], z, ex, ey, z, R * 0.9); seg(A[1], ex, ey, z, hx2, hy2, z, R * 0.82); A[2].position.set(ex, ey, z); A[2].scale.setScalar(R); A[3].position.set(hx2, hy2, z); A[3].scale.setScalar(R * 1.12);
      const [kx, ky, fx, fy] = ik2(hx, hy, P.feet[i][0], P.feet[i][1], 0.44, 0.44, 1), L = this.leg[i], lz = i ? -0.05 : 0.05;
      seg(L[0], hx, hy, lz, kx, ky, lz, R * 1.05); seg(L[1], kx, ky, lz, fx, fy, lz, R); L[2].position.set(kx, ky, lz); L[2].scale.setScalar(R * 1.05); seg(L[3], fx - 0.01, fy + 0.035, lz, fx + 0.13, fy + 0.03, lz, R * 0.85);
    }
    this.glow.position.x = hx; this.glow.position.y = hy + 0.45; this.sh = sh; this.hd = hd;
  }
}
const TODAY = new Fig([1.1, 0.88, 0.58], [0.5, 0.3, 0.08]), TOMO = new Fig([0.5, 0.66, 0.95], [0.08, 0.16, 0.4]);
TODAY.g.position.z = 0.3; TOMO.g.position.z = 0.3;
function feetWalk(x, t, floor, sp, fq, ph0) {
  const S = Math.min(sp * 0.55 / fq / 2, 0.24), r = [], ph = t * fq + ph0;
  for (let i = 0; i < 2; i++) { let u = ph + i * 0.5; u -= Math.floor(u); let fx, fy = 0; if (u < 0.55) fx = S - 2 * S * (u / 0.55); else { const w = (u - 0.55) / 0.45; fx = -S + 2 * S * eIO(w); fy = 0.15 * Math.sin(Math.PI * w); } r.push([x + fx, floor + fy]); }
  return r;
}
function armsWalk(hip, lean, t, fq, ph0, amp) { const sh = [hip[0] + Math.sin(lean) * 0.47, hip[1] + Math.cos(lean) * 0.47], r = [], ph = t * fq + ph0; for (let i = 0; i < 2; i++) { const a = amp * Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI); r.push([sh[0] + Math.sin(a) * 0.5, sh[1] - Math.cos(a) * 0.5 + 0.02]); } return r; }
const mk = (hx, hy, lean, tilt, f0x, f0y, f1x, f1y, h0x, h0y, h1x, h1y) => ({ hip: [hx, hy], lean, tilt, feet: [[f0x, f0y], [f1x, f1y]], hands: [[h0x, h0y], [h1x, h1y]] });
const lerpP = (p, q, u) => ({ hip: [lerp(p.hip[0], q.hip[0], u), lerp(p.hip[1], q.hip[1], u)], lean: lerp(p.lean, q.lean, u), tilt: lerp(p.tilt, q.tilt, u), feet: p.feet.map((f, i) => [lerp(f[0], q.feet[i][0], u), lerp(f[1], q.feet[i][1], u)]), hands: p.hands.map((f, i) => [lerp(f[0], q.hands[i][0], u), lerp(f[1], q.hands[i][1], u)]) });
function kfPose(t, keys) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i < keys.length - 1; i++) { const [a, pa] = keys[i], [b, pb] = keys[i + 1]; if (t <= b) return lerpP(pa, pb, eIO((t - a) / (b - a))); } return keys[keys.length - 1][1]; }

// ================================================================== TODAY
const PHONE_REL = [0.27, 0.42];
function todayWalk(t, x, sp) {
  const hipH = 0.82, bob = 0.02 * Math.cos(2 * Math.PI * t * FQ * 2), hip = [x, FLOOR_T + hipH + bob];
  let lean = 0.07, tilt = -0.05; const feet = feetWalk(x, t, FLOOR_T, sp, FQ, 0.1), hands = armsWalk(hip, lean, t, FQ, 0.1, 0.55);
  const ph = IT.phone, holding = t < ph.tkc;
  if (holding) { const tk = ph.tk, w = 1 - eIO(rm(tk - 0.25, tk, t)); hands[0] = [lerp(x + 0.5, x + PHONE_REL[0], w), lerp(hip[1] + 0.3, hip[1] + PHONE_REL[1], w)]; if (t < tk - 0.3) hands[0] = [x + PHONE_REL[0] + 0.02 * Math.sin(t * 5), hip[1] + PHONE_REL[1]]; tilt = -0.28 * (1 - rm(tk - 0.3, tk, t)) - 0.05; }
  for (const it of ITEMS) {
    if (!KICK[it.k]) continue;
    const tkc = it.tkc, w = eIO(rm(tkc - 0.5, tkc - 0.22, t)) * (1 - eIO(rm(tkc + 0.3, tkc + 0.62, t)));
    if (w <= 0) continue;
    const reach = it.xr, wind = eIO(rm(tkc - 0.3, tkc - 0.02, t)), strike = eOut(rm(tkc - 0.02, tkc + 0.12, t)), ret = eIO(rm(tkc + 0.16, tkc + 0.5, t));
    let kf;
    if (it.k !== 'plate') kf = [lerp(lerp(x - 0.05, x - 0.3, wind), reach + 0.1, strike), lerp(lerp(FLOOR_T + 0.02, FLOOR_T + 0.28, wind), FLOOR_T + 0.12, strike)];
    else kf = [lerp(x + 0.1, x + 0.34, wind * (1 - strike)) + 0.1 * strike, lerp(lerp(FLOOR_T + 0.02, FLOOR_T + 0.62, wind), FLOOR_T + 0.5, strike)];
    kf = [lerp(kf[0], x + 0.15, ret), lerp(kf[1], FLOOR_T + 0.03, ret)];
    feet[0] = [lerp(feet[0][0], kf[0], w), lerp(feet[0][1], kf[1], w)];
    const hold = feetWalk(xTt(tkc - 0.5), tkc - 0.5, FLOOR_T, V, FQ, 0.1)[1]; feet[1] = [lerp(feet[1][0], hold[0], w), feet[1][1]];
    lean += 0.1 * w * (1 - strike * 0.5) - 0.18 * w * wind * (it.k === 'plate' ? 0.8 : 0.4); tilt -= 0.25 * w;
    hands[1] = [lerp(hands[1][0], hip[0] - 0.35, w * wind), lerp(hands[1][1], hip[1] + 0.35, w * wind)];
  }
  { const tk = ph.tk, tr = ph.tkc, w = eIO(rm(tk - 0.02, tk + 0.1, t)) * (1 - eIO(rm(tr + 0.2, tr + 0.6, t))); if (w > 0) { hands[0] = [lerp(hands[0][0], x + 0.6, w), lerp(hands[0][1], hip[1] + 0.12, w)]; tilt = lerp(tilt, -0.55, w); lean += 0.08 * w; } }
  // deadline panic: arm waves + head up at the sign
  { const w = bump(9.4, 10.2, t); if (w > 0) { tilt += 0.55 * w; hands[1] = [lerp(hands[1][0], x + 0.1, w * 0.7), lerp(hands[1][1], hip[1] + 0.9 + 0.1 * Math.sin(t * 20), w * 0.7)]; } }
  return { hip, lean, tilt, feet, hands };
}
const A_ = xs, X_ = xs;
const LATE = [
  [15.4, mk(X_ - 0.15, 0.55, 0.55, -0.55, X_ + 0.05, 0, X_ - 0.35, 0, X_ + 0.5, 0.3, X_ + 0.1, 0.45)],
  [16.1, mk(X_ - 0.15, 0.55, 0.55, -0.55, X_ + 0.05, 0, X_ - 0.35, 0, X_ + 0.5, 0.3, X_ + 0.1, 0.45)],
  [16.6, mk(X_ - 0.55, 0.8, -0.28, 0.2, X_ - 0.35, 0, X_ - 0.75, 0, X_ - 0.4, 1.45, X_ - 0.55, 1.5)],
  [17.5, mk(X_ - 0.55, 0.82, -0.05, 0.6, X_ - 0.35, 0, X_ - 0.75, 0, X_ - 0.4, 0.55, X_ - 0.5, 0.5)],
  [18.6, mk(X_ - 0.55, 0.82, -0.05, 0.6, X_ - 0.35, 0, X_ - 0.75, 0, X_ - 0.3, 1.4, X_ - 0.5, 0.5)],
  [19.6, mk(X_ - 0.55, 0.82, -0.02, 0.55, X_ - 0.35, 0, X_ - 0.75, 0, X_ - 0.4, 0.55, X_ - 0.5, 0.5)],
  [20.1, mk(X_ - 0.12, 0.7, 0.6, -0.1, X_ + 0.25, 0, X_ - 0.45, 0, PX - 0.42, 0.98, PX - 0.45, 0.9)],
  [21.4, mk(X_ - 0.12, 0.7, 0.6, -0.1, X_ + 0.25, 0, X_ - 0.45, 0, PX - 0.42, 0.98, PX - 0.45, 0.9)],
  [22.0, mk(X_ - 0.35, 0.8, 0.0, -0.3, X_ - 0.1, 0, X_ - 0.55, 0, X_ + 0.0, 0.95, X_ - 0.05, 0.9)],
  [23.5, mk(X_ - 0.35, 0.8, 0.02, -0.35, X_ - 0.1, 0, X_ - 0.55, 0, X_ + 0.0, 0.98, X_ - 0.05, 0.92)],
  [24.2, mk(X2, 0.8, 0.0, -0.2, X2 + 0.15, 0, X2 - 0.25, 0, X2 + 0.3, 1.0, X2 - 0.05, 0.4)],
  [24.8, mk(X2, 0.8, 0.0, -0.1, X2 + 0.15, 0, X2 - 0.25, 0, X2 + 0.08, 0.72, X2 - 0.05, 0.4)],
  [25.2, mk(X2, 0.8, 0.12, -0.25, X2 + 0.15, 0, X2 - 0.25, 0, PX - 0.32, 1.3, X2 - 0.05, 0.4)],
  [27.0, mk(X2, 0.8, 0.12, -0.25, X2 + 0.15, 0, X2 - 0.25, 0, PX - 0.32, 1.3, X2 - 0.05, 0.4)],
  [27.5, mk(X2, 0.8, 0.12, -0.35, X2 + 0.15, 0, X2 - 0.25, 0, PX - 0.34, 0.85, PX - 0.42, 0.82)],
  [28.2, mk(X2, 0.8, 0.12, -0.35, X2 + 0.15, 0, X2 - 0.25, 0, PX - 0.34, 0.85, PX - 0.42, 0.82)],
  [28.6, mk(X2, 0.74, 0.18, -0.2, X2 + 0.2, 0, X2 - 0.3, 0, X2 + 0.3, 0.62, X2 + 0.24, 0.6)],
  [29.3, mk(X2, 0.74, 0.18, -0.2, X2 + 0.2, 0, X2 - 0.3, 0, X2 + 0.3, 0.62, X2 + 0.24, 0.6)],
  [29.8, mk(X2 - 0.15, 0.3, 0.12, -0.4, X2 + 0.5, 0, X2 + 0.68, 0.02, X2 + 0.32, 0.4, X2 + 0.3, 0.34)],
  [30.5, mk(X2 - 0.15, 0.3, 0.12, -0.4, X2 + 0.5, 0, X2 + 0.68, 0.02, X2 + 0.32, 0.4, X2 + 0.3, 0.34)],
  [31.0, mk(X2, 0.84, 0.0, 0.2, X2 + 0.15, 0, X2 - 0.25, 0, X2 + 0.1, 1.75, X2 - 0.1, 1.78)],
  [31.4, mk(X2, 0.82, 0.07, -0.05, X2 + 0.15, 0, X2 - 0.25, 0, X2 + 0.2, 0.4, X2 - 0.05, 0.4)],
];
const ageAt = t => eIO(rm(23.2, 24.2, t)) * (1 - eIO(rm(30.8, 31.3, t)));
function todayPose(t) {
  let P;
  if (t < 14.6) P = todayWalk(t, xTt(t), spT(t));
  else if (t < 15.4) { const a = todayWalk(t, xTt(t), spT(t)); P = lerpP(a, LATE[0][1], eIO(rm(14.7, 15.4, t))); }
  else if (t < T_WALK) { P = kfPose(t, LATE); }
  else P = todayWalk2(t);
  const age = ageAt(t); P = { hip: [P.hip[0], P.hip[1] - 0.04 * age], lean: P.lean + 0.24 * age, tilt: P.tilt - 0.1 * age, feet: P.feet, hands: P.hands.map(h => [h[0], h[1]]), age };
  // overlays
  const trem = bump(20.0, 21.6, t); if (trem > 0) { const s = 0.012 * Math.sin(t * 55) * trem; P.hip[0] += s; P.hands[0][0] += 0.01 * Math.sin(t * 60) * trem; }
  const st = Math.max(bump(25.35, 25.75, t), bump(26.35, 26.75, t)) * (t > 25 && t < 27.1 ? 1 : 0); if (st > 0) P.hands[0][1] -= st * (t < 26.2 ? 0.34 : 0.4);
  if (t > 27.4 && t < 28.3) { const a = (t - 27.4) * 13; P.hands[0][0] += 0.07 * Math.cos(a); P.hands[0][1] += 0.05 * Math.sin(a); P.hands[1][0] += 0.07 * Math.cos(a + 2); P.hands[1][1] += 0.05 * Math.sin(a + 2); P.tilt += 0.0; }
  if (t > 28.6 && t < 29.35) { const c = bump(28.7, 29.0, t) + bump(29.0, 29.3, t); P.hands[0][1] += 0.3 * c * 0.5; P.hands[1][1] += 0.3 * c * 0.5; P.lean -= 0.1 * c * 0.5; }
  if (t > 22.2 && t < 23.7) { P.hip[0] += 0.02 * Math.sin(t * 3); }
  return P;
}
function todayWalk2(t) { const x = xFt(t), sp = spF(t); const p = todayWalk(t, x, sp); p.hands = armsWalk(p.hip, p.lean, t, FQ, 0.1, 0.55); const w = eIO(rm(T_WALK, T_WALK + 0.5, t)); const rest = LATE[LATE.length - 1][1]; return lerpP(rest, p, w); }

// ================================================================== TOMORROW
const XC = xM(TCOL);
function tomoCarry(t) {
  const x = xM(t), sp = spT(t) * (1 - eIO(rm(13.1, 13.6, t))), n = hipMAt(t), strain = eIO(rm(12.3, 13.5, t)), hipH = hipM(n) + dipAt(t) - 0.1 * strain, trem = 0.012 * strain * Math.sin(t * 48);
  const hip = [x + trem, FLOOR_M + hipH + 0.015 * Math.cos(4 * Math.PI * (t * FQ + 0.4))];
  let lean = 0.06 + 0.055 * n, tilt = 0.05; const feet = feetWalk(x, t, FLOOR_M, sp, FQ * 0.92, 0.55);
  const up = handsOff(t), hy = hip[1] + up, hands = [[x + 0.36 + 0.03, hy], [x + 0.36 - 0.02, hy + 0.01]];
  if (t < tcFirst) { lean = -0.12; tilt = -0.55 * eIO(rm(0.0, tcFirst - 0.1, t)) - 0.05; hands[0] = [x + 0.2, hip[1] + 1.02]; hands[1] = [x + 0.26, hip[1] + 1.0]; hands[0][0] += 0.07 * Math.sin(t * 8); }
  else tilt = lerp(-0.35, 0.05, eIO(rm(tcFirst, tcFirst + 0.5, t)));
  for (const it of ITEMS) if (it.k !== 'books') { const w = bump(it.tf - 0.2, it.tc + 0.05, t); tilt -= 0.4 * w; lean -= 0.06 * w; }
  return { hip, lean, tilt, feet, hands };
}
const PRONE = mk(XC - 0.1, FLOOR_M + 0.16, 1.42, -0.55, XC - 0.6, FLOOR_M, XC - 0.8, FLOOR_M + 0.02, XC + 0.6, FLOOR_M + 0.05, XC + 0.76, FLOOR_M + 0.05);
function tomoPose(t) {
  if (t >= T_WALK) { const x = xFt(t) - LAG - 0.0, sp = spF(t), hip = [x, FLOOR_M + 0.82 + 0.02 * Math.cos(4 * Math.PI * t * FQ)]; const feet = feetWalk(x, t, FLOOR_M, sp, FQ, 0.5), hands = armsWalk(hip, 0.07, t, FQ, 0.1, 0.5); return { hip, lean: 0.07, tilt: 0.1, feet, hands }; }
  const c = tomoCarry(Math.min(t, TCOL + 0.01));
  if (t < 13.5) return c;
  const u = eIn(rm(13.5, 14.35, t)), p = lerpP(c, PRONE, u);
  const br = 0.012 * Math.sin(t * 4) * rm(14.5, 15, t); p.hip[1] += br; p.hands[0][1] += 0.04 * bump(15.0, 15.5, t);
  return p;
}
const crackT = tex(512, 160, (g, w, h) => { g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 4; for (let k = 0; k < 6; k++) { g.beginPath(); let x = w / 2 + (rnd(k) - 0.5) * 60, y = 0; g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (rnd(k * 9 + j) - 0.5) * 90; y += h / 7; g.lineTo(x, y); } g.stroke(); } });
const cracks = plane(2.2, 0.5, bas(1, 1, 1, { map: crackT, transparent: true }), XC, FLOOR_M - 0.22, 0.45); cracks.material.transparent = true;

// ================================================================== props
function labelTex(txt, col, bord) { return tex(256, 84, (g, w, h) => { g.fillStyle = 'rgba(14,12,10,.92)'; g.strokeStyle = bord; g.lineWidth = 6; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 18); g.fill(); g.stroke(); g.fillStyle = col; g.font = '700 46px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); }); }
const lblToday = plane(0.62, 0.2, bas(1, 1, 1, { map: labelTex('TODAY', '#ffe9b0', '#e9b040'), transparent: true }), 0, 0, 0.6), lblTomo = plane(0.78, 0.25, bas(1, 1, 1, { map: labelTex('TOMORROW', '#bfe0ff', '#5aa8ff'), transparent: true }), 0, FLOOR_M - 0.42, 0.6);
const txtTex = (t1, c1, bg, w = 256, h = 128, fs = 54) => tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = c1; g.font = `700 ${fs}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t1, w / 2, h / 2); });
const itemG = {};
{
  const bc = [[0.85, 0.25, 0.2], [0.2, 0.5, 0.85], [0.95, 0.7, 0.2]];
  let g = new THREE.Group(); bc.forEach((c, i) => box(0.56 - i * 0.03, 0.1, 0.32, bas(...c.map(v => v * 1.1)), 0, 0.05 + i * 0.1, 0, g)); plane(0.3, 0.075, bas(1, 1, 1, { map: txtTex('EXAM', '#222', '#f4ecd6') }), 0.12, 0.15, 0.17, g); itemG.books = g;
  g = new THREE.Group(); [[0.2, 0.0, [0.3, 0.75, 0.75]], [0.18, 0.1, [0.95, 0.75, 0.3]], [0.15, 0.2, [0.85, 0.4, 0.45]]].forEach(([r, y, c]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 0.7, 0.11, 18), bas(...c)); m.position.y = y + 0.055; g.add(m); }); itemG.dish = g;
  g = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 28), bas(0.12, 0.12, 0.14)); disc.rotation.x = Math.PI / 2; g.add(disc); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 36), bas(2.2, 0.35, 0.2)); ring.position.z = 0.04; g.add(ring); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12), bas(0.6, 0.6, 0.65)); hub.rotation.x = Math.PI / 2; g.add(hub); plane(0.2, 0.07, bas(1, 1, 1, { map: txtTex('GYM', '#fff', '#16161a') }), 0, 0.12, 0.045, g); itemG.plate = g;
  g = new THREE.Group(); box(0.11, 0.2, 0.025, bas(0.08, 0.08, 0.1), 0, 0, 0, g); plane(0.09, 0.17, bas(0.5, 2.6, 1.2), 0, 0, 0.015, g);
  const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: glowT, color: new THREE.Color(0.15, 1.6, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 })); pg.position.z = -0.02; g.add(pg); itemG.phone = g; itemG.phoneGlow = pg;
  g = new THREE.Group(); [0, 1].forEach(i => box(0.5 - i * 0.04, 0.13, 0.3, bas(0.85, 0.82, 0.75), i * 0.01, 0.065 + i * 0.13, 0, g)); plane(0.34, 0.1, bas(1, 1, 1, { map: txtTex('BILLS', '#fff', '#c8221d', 256, 96, 62) }), 0, 0.115, 0.16, g); itemG.bills = g; itemG.billsPaid = plane(0.34, 0.1, bas(1, 1, 1, { map: txtTex('PAID', '#2cff8a', '#06210f', 256, 96, 66), transparent: true }), 0, 0.2, 0.2, g); itemG.billsPaid.visible = false;
  g = new THREE.Group(); [0, 1, 2].forEach(i => { const e = box(0.3, 0.035, 0.2, bas(0.95, 0.92, 0.82), 0.02 * i, 0.02 + i * 0.033, 0, g); e.rotation.y = 0.12 * (i - 1); }); itemG.mail = g;
  for (const k of ['books', 'dish', 'plate', 'phone', 'bills', 'mail']) { itemG[k].position.z = 0.55; scene.add(itemG[k]); }
}
// particle pools
class Pool { constructor(tx, n, blend = THREE.AdditiveBlending) { this.m = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: blend, depthWrite: false })); m.position.z = 0.75; m.visible = false; scene.add(m); this.m.push(m); } this.i = 0; }
  begin() { this.i = 0; } add(x, y, s, col, op = 1, rot = 0, sy = null) { if (this.i >= this.m.length) return; const m = this.m[this.i++]; m.visible = true; m.position.x = x; m.position.y = y; m.scale.set(s, sy ?? s, 1); m.rotation.z = rot; m.material.color.setRGB(col[0], col[1], col[2]); m.material.opacity = op; }
  end() { for (let j = this.i; j < this.m.length; j++) this.m[j].visible = false; } }
const sparkT = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const heartT = tex(64, 64, (g) => { g.fillStyle = '#ff4f8b'; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(4, 34, 10, 8, 32, 22); g.bezierCurveTo(54, 8, 60, 34, 32, 54); g.fill(); });
const ringT = tex(64, 64, (g) => { g.strokeStyle = 'rgba(200,240,255,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.stroke(); g.fillStyle = 'rgba(200,240,255,.12)'; g.fill(); });
const paperT = tex(32, 32, (g) => { g.fillStyle = '#f2efe4'; g.fillRect(2, 4, 28, 24); g.fillStyle = '#aaa'; g.fillRect(6, 10, 20, 2); g.fillRect(6, 16, 16, 2); });
const sparks = new Pool(sparkT, 160), hearts = new Pool(heartT, 40, THREE.NormalBlending), bubbles = new Pool(ringT, 40), papers = new Pool(paperT, 40, THREE.NormalBlending), dust = new Pool(sparkT, 90);
const flashes = ITEMS.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sparkT, color: new THREE.Color(1.5, 1.4, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.z = 0.8; scene.add(m); return m; });
const bigFlash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sparkT, color: new THREE.Color(2.2, 2.2, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); bigFlash.position.z = 0.85; scene.add(bigFlash);

// ================================================================== item states
const carriedPos = (it, t, tom) => {
  let off = 0; for (const o of ITEMS) { if (o === it) break; if (t >= o.tc) off += ITEM_H[o.k]; }
  const wob = ITEMS.reduce((s, o) => { const u = t - o.tc; return u > 0 ? s + (0.03 + 0.018 * o.n) * Math.exp(-u * 2.6) * Math.sin(12 * u) : s; }, 0) + 0.02 * Math.sin(t * 40) * eIO(rm(12.3, 13.4, t));
  if (it.k === 'plate') return [tom.hip[0] + it.cx, tom.hip[1] + 0.62, 0.2 + 0.12 * Math.sin(12 * (t - it.tc)) * Math.exp(-(t - it.tc) * 3)];
  const hgt = off + ITEM_H[it.k] / 2, sw = Math.sin(wob) * hgt;
  return [tom.hands[0][0] - 0.03 - sw, tom.hands[0][1] + hgt, wob];
};
const simCache = {};
function scatter(it, t) {
  if (!simCache[it.k]) { const tc = tomoCarry(TCOL), p = carriedPos(it, TCOL, tc); const i = ITEMS.indexOf(it); simCache[it.k] = { x: p[0], y: p[1], r: p[2], vx: (rnd(i + 2) - 0.2) * 2.8, vy: 2.0 + 1.8 * rnd(i + 5), w: (rnd(i + 9) - 0.5) * 14, t: TCOL }; }
  const s = simCache[it.k]; if (!s.log) { s.log = []; let { x, y, r, vx, vy, w } = s, tt = TCOL; const rad = it.k === 'plate' ? 0.25 : 0.12; for (let n = 0; n < 1200; n++) { s.log.push([x, y, r]); vy -= G * 1 / 120; x += vx / 120; y += vy / 120; r += w / 120; if (y < FLOOR_M + rad) { y = FLOOR_M + rad; if (Math.abs(vy) > 0.5) { vy = -vy * 0.38; vx *= 0.7; w *= 0.6; } else { vy = 0; vx *= 0.9; w *= 0.85; } } tt += 1 / 120; } }
  const f = clamp((t - TCOL) * 120, 0, 1198), i = Math.floor(f), a = s.log[i], b = s.log[i + 1]; return [lerp(a[0], b[0], f - i), lerp(a[1], b[1], f - i), lerp(a[2], b[2], f - i)];
}
function itemState(it, t, tom, td) {
  const k = it.k; let pos = null, rot = 0, show = true, glow = 0, scale = 1;
  if (t < it.tc) {
    if (k === 'books') { if (t < it.tf) show = false; else { const u = t - it.tf; pos = [it.xh, it.y0 - 0.5 * G * u * u]; rot = 0.1 * Math.sin(u * 9); } }
    else if (KICK[k]) { const plate = k === 'plate';
      if (t < it.tkc) pos = [it.xr, FLOOR_T + (plate ? 0.25 : 0.0) + (plate ? 0 : 0.15)];
      else if (t < it.tf) { const u = (t - it.tkc) / (it.tf - it.tkc), yy = 0.2 + 0.35 * Math.sin(Math.PI * u); pos = [lerp(it.xr, it.xh, u), yy]; rot = u * (plate ? -9 : 6); }
      else { const u = t - it.tf; pos = [it.xh, 0.15 - 0.5 * G * u * u]; rot = (plate ? -9 : 6) + u * (plate ? -8 : 7); } }
    else { // phone
      if (t < it.tkc) { const h = td.hands[0]; pos = [h[0] + 0.02, h[1] + 0.1]; rot = -0.1; glow = 0.5 + 0.3 * Math.sin(t * 6); }
      else { const u = t - it.tkc; pos = [it.px0 + it.vp * u, 1.12 - 0.5 * G * u * u]; rot = u * 3.5; glow = 1.0; } }
  } else if (t < TCOL) { const p = carriedPos(it, t, tom); pos = [p[0], p[1]]; rot = k === 'plate' ? p[2] : p[2]; if (k === 'phone') glow = 0.9 + 0.5 * Math.sin((t - it.tc) * 9); }
  else if (t < TVAN) { const p = scatter(it, t); pos = [p[0], p[1]]; rot = p[2]; scale = 1 - eIO(rm(15.6, TVAN, t)); if (k === 'phone') glow = 1; }
  else if (t < TPILE) show = false;
  else {
    const rem = REM[k], app = eBack(rm(TPILE, TPILE + 0.55, t)), PS = 1.45; it.ps = PS;
    if (t >= rem + 0.28) show = false;
    else {
      scale = app * (1 - eIO(rm(rem, rem + 0.28, t)));
      if (k === 'plate') {
        pos = [PX + 0.4 * PS, 0.25 * PS * app]; rot = 0.28;
        if (t > 28.35) { const w = eIO(rm(28.35, 28.7, t)), h = td.hands[0]; pos = [lerp(PX + 0.4 * PS, h[0] + 0.05, w), lerp(0.25 * PS, h[1] + 0.05, w)]; rot = lerp(0.28, 0, w) + (t > 28.7 ? 0.3 * Math.sin((t - 28.7) * 10) * 0.2 : 0); }
      } else if (k === 'phone') {
        const base = pileBase('phone') + ITEM_H.phone / 2; pos = [PX, base * PS * app + 0.0]; rot = 0.1; glow = 0.8;
        if (t > T_PHONE_PICK) { const w = eIO(rm(T_PHONE_PICK, T_PHONE_PICK + 0.7, t)), h = td.hands[0]; pos = [lerp(PX, h[0] + 0.03, w), lerp(base * PS, h[1] + 0.0, w)]; rot = lerp(0.1, 0.0, w); glow = 1.0 + 0.3 * Math.sin(t * 6); }
      } else if (k === 'books' && t > 29.5) { const w = eIO(rm(29.5, 29.9, t)), h = td.hands[0]; pos = [lerp(PX, h[0] + 0.1, w), lerp(0.15 * PS, h[1] + 0.0, w)]; rot = 0; }
      else { const wob = (0.012 + 0.03 * (t > 20 && t < 21.5 ? 1 : 0)) * Math.sin(t * (t > 20 && t < 21.5 ? 33 : 2.4)) * (t < 23 ? 1 : 0), base = pileBase(k) + ITEM_H[k] / 2; pos = [PX + wob * (pileBase(k) + 0.2) * PS, base * PS * app]; rot = wob * 0.8; }
    }
  }
  return { pos, rot, show, glow, scale };
}
function particles(t, tom, td) {
  sparks.begin(); hearts.begin(); bubbles.begin(); papers.begin(); dust.begin();
  // landing sparks (first six)
  ITEMS.forEach((it, i) => {
    const u = t - it.tc, f = flashes[i];
    if (u > 0 && u < 0.35 && t < TCOL) { const s = (0.25 + 0.9 * eOut(u / 0.35)) * (it.k === 'books' ? 1.0 : 0.7), tp = tomoCarry(it.tc); f.position.set(tp.hip[0] + it.cx, it.land, 0.8); f.scale.set(s, s, 1); f.material.opacity = 1 - u / 0.35; f.visible = true; } else f.visible = false;
    if (t < TCOL) for (let j = 0; j < 9; j++) { const uu = t - it.tc - 0.02; if (uu < 0 || uu > 0.7) continue; const a = (j / 9) * Math.PI * 2 + i, sp = 1.2 + 1.5 * rnd(i * 10 + j), tp = tomoCarry(it.tc); sparks.add(tp.hip[0] + it.cx + Math.cos(a) * sp * uu, it.land + Math.sin(a) * sp * uu * 0.9 - 2.2 * uu * uu, 0.06 * (1 - uu / 0.7), [2.6, 2.1, 1.4]); }
  });
  // collapse: dust, papers, big flash
  { const u = t - TCOL; if (u > 0 && u < 2.2) { for (let j = 0; j < 40; j++) { const a = rnd(j) * Math.PI, sp = 0.6 + 1.8 * rnd(j + 7), x = XC + (rnd(j + 3) - 0.5) * 1.4 + Math.cos(a) * sp * u * 0.6, y = FLOOR_M + 0.05 + Math.abs(Math.sin(a)) * sp * u * 0.5 * (1 - u / 3); dust.add(x, y, 0.18 + 0.5 * u * rnd(j + 11), [0.7, 0.7, 0.75], 0.5 * (1 - u / 2.2)); }
    for (let j = 0; j < 30; j++) { const x0 = XC + (rnd(j + 20) - 0.3) * 2.2 * (0.3 + u * 0.3), y = FLOOR_M + 0.9 + 1.6 * rnd(j + 5) * Math.exp(-u * 0.6) - 0.5 * u * rnd(j + 8) * 1.4 - 0.2; const yy = Math.max(FLOOR_M + 0.04, y); if (t < TVAN) papers.add(x0 + 0.2 * Math.sin(u * 4 + j), yy, 0.13, [1, 1, 1], clamp(1 - rm(15.5, TVAN, t)), Math.sin(u * 5 + j) * 1.2); } }
    const bf = bigFlash; const f1 = Math.exp(-(t - TCOL) * 9) * (t >= TCOL ? 1 : 0), f2 = bump(15.6, 16.5, t); const f = Math.max(f1 * 0.7, f2); if (f > 0.01) { bf.visible = true; bf.position.set(f2 > f1 ? XC : XC + 0.3, FLOOR_M + 0.6, 0.85); bf.scale.set(1 + 2.2 * f2, 1 + 2.2 * f2, 1); bf.material.opacity = f * 0.55; } else bf.visible = false; }
  // vanish: rising sparkles from the debris
  if (t > 15.4 && t < 16.8) { const u = (t - 15.4) / 1.4; for (let j = 0; j < 60; j++) { const x = XC + (rnd(j) - 0.4) * 2.6, y = FLOOR_M + 0.1 + rnd(j + 4) * 0.5 + u * (1.5 + 3.5 * rnd(j + 9)); if (y < 3) sparks.add(x, y, 0.05 + 0.05 * rnd(j + 1), [2.4, 2.4, 3.0], Math.sin(Math.PI * clamp(u * 1.2 - rnd(j + 2) * 0.3)) * 0.9); } }
  // pile pop sparkles
  if (t > TPILE && t < TPILE + 0.8) { const u = (t - TPILE) / 0.8; for (let j = 0; j < 40; j++) { const a = rnd(j) * Math.PI * 2, sp = 0.8 + 1.8 * rnd(j + 6); sparks.add(PX + Math.cos(a) * sp * u, 0.3 + Math.abs(Math.sin(a)) * sp * u * 1.0, 0.07, [2.2, 2, 1.4], 1 - u); } }
  // hearts
  if (t > 21.9 && t < 23.6) for (let j = 0; j < 9; j++) { const u = ((t - 21.9) * 0.7 + j / 9) % 1, h = td.hands[0]; hearts.add(h[0] + 0.1 * Math.sin(u * 7 + j * 2), h[1] + 0.2 + u * 1.2, 0.1 + 0.06 * rnd(j), [1, 1, 1], Math.sin(Math.PI * u), Math.sin(u * 5 + j) * 0.3); }
  // stamp flashes
  for (const ts of [25.6, 26.6]) { const u = t - ts; if (u > 0 && u < 0.35) { const y = ts < 26 ? 0.96 : 0.86; for (let j = 0; j < 8; j++) { const a = j / 8 * Math.PI * 2; sparks.add(PX + Math.cos(a) * u * 1.6, y + Math.sin(a) * u * 1.2, 0.06, [0.8, 2.6, 1.2], 1 - u / 0.35); } } }
  // removal sparkles
  for (const k in REM) { const u = t - REM[k]; if (u > 0 && u < 0.5) for (let j = 0; j < 12; j++) { const a = j / 12 * Math.PI * 2 + rnd(j); sparks.add(PX + 0.1 + Math.cos(a) * u * 1.3, 0.5 + Math.sin(a) * u * 1.0 + u, 0.06, [0.9, 2.5, 1.4], 1 - u / 0.5); } }
  // bubbles while washing
  if (t > 27.4 && t < 28.4) for (let j = 0; j < 14; j++) { const u = ((t - 27.4) * 1.4 + j / 14) % 1; bubbles.add(PX - 0.3 + 0.2 * Math.sin(j * 3 + u * 5), 0.85 + u * 0.8, 0.07 + 0.06 * rnd(j), [1, 1, 1], Math.sin(Math.PI * u) * 0.9); }
  // ambient dust motes (screen space follows camera)
  const cx = camera.position.x; for (let j = 0; j < 50; j++) { const x = cx + (rnd(j) - 0.5) * VW * 1.1 / camera.zoom, y = camera.position.y + (rnd(j + 3) - 0.5) * VH / camera.zoom + 0.08 * Math.sin(t * 0.8 + j); sparks.add(x, y, 0.03 + 0.03 * rnd(j + 9), [1, 0.85, 0.6], 0.15 + 0.2 * Math.abs(Math.sin(t * 1.2 + j))); }
  sparks.end(); hearts.end(); bubbles.end(); papers.end(); dust.end();
}

// ================================================================== camera + frame
const els = { fl: document.getElementById('fl'), title: document.getElementById('title') };
function camAt(t) {
  let cx = xTt(t) + 0.18, cy = -1.55, z = 1;
  const toXc = eIO(rm(11.8, 12.8, t)) * (1 - eIO(rm(14.7, 16.0, t)));
  cx = lerp(cx, XC + 0.5, toXc); if (t >= 14.7 && t < 16.2) cx = lerp(cx, xs + 0.3, eIO(rm(14.7, 16.0, t))); 
  if (t >= 14.7) { cx = lerp(XC + 0.5, xs + 0.3, eIO(rm(14.7, 16.0, t))); if (t < 14.7) cx = xTt(t) + 0.18; }
  const zin = eIO(rm(16.2, 17.4, t)) * (1 - eIO(rm(30.8, 31.8, t)));
  z = lerp(1, 1.42, zin); cy = lerp(-1.55, 0.7, zin); cx = lerp(cx, PX - 0.35, zin);
  if (t >= 31.8) { cx = lerp(PX - 0.35, xFt(t) + 0.18, eIO(rm(31.8, 33.0, t))); }
  const sh = 0.07 * Math.exp(-(t - TCOL) * 4) * (t >= TCOL ? 1 : 0) * Math.sin(t * 70); cy += sh;
  return [cx, cy, z];
}
function frame(t) {
  drawWin(t); setClock(t); setLeaves(t); setDeadline(t);
  const td = todayPose(t), tm = tomoPose(t); TODAY.update(td); TOMO.update(tm);
  const tomoVis = t < TVAN || t >= T_WALK; TOMO.g.visible = tomoVis; lblTomo.visible = tomoVis; TOMO.gain(1 + 1.3 * bump(15.0, 16.0, t) * (t > 15 && t < 16 ? 1 : 0)); TOMO.g.scale.setScalar(1);
  lblToday.position.set(td.hip[0] + 0.12, td.hip[1] + 0.5 + 0.7 + 0.12 - (td.hip[1] < 0.5 ? 0.0 : 0), 0.6); lblTomo.position.x = tm.hip[0]; lblTomo.position.y = FLOOR_M - 0.42; lblToday.position.y = Math.max(lblToday.position.y, 1.5);
  cracks.material.opacity = eIO(rm(12.7, 13.4, t)); cracks.visible = t < TVAN + 0.5; cracks.scale.set(1 + 0.4 * eIO(rm(13.4, 14.0, t)), 1, 1);
  holeBeamUpdate(t);
  for (const it of ITEMS) { const s = itemState(it, t, tm, td), g = itemG[it.k]; g.visible = s.show && s.scale > 0.01; if (s.pos) { const yoff = it.k === 'books' || it.k === 'dish' ? -0.15 : 0; g.position.set(s.pos[0], s.pos[1] + (t >= TPILE ? 0 : yoff), 0.55); g.rotation.z = s.rot; g.scale.setScalar(Math.max(s.scale, 0.001) * (t >= TPILE && !(it.k === 'phone' && t > T_PHONE_PICK + 0.7) && !(it.k === 'plate' && t > 28.7) && !(it.k === 'books' && t > 29.9) ? (it.ps || 1) : 1)); }
    if (it.k === 'phone') { itemG.phoneGlow.material.opacity = 0.35 * s.glow; itemG.phoneGlow.scale.setScalar(0.9 + 0.2 * s.glow); }
    if (it.k === 'bills') { itemG.billsPaid.visible = t > 25.9 && t < REM.bills + 0.1 || (t > 26.6 && t < REM.bills + 0.1); itemG.billsPaid.visible = t > 26.65 && t < REM.bills + 0.28; } }
  particles(t, tm, td);
}
const holeBeams = HOLES.map(h => cone(h, -0.4, FLOOR_M, 0.8, 1.9, [1.0, 0.78, 0.45], 0, 0.15));
function holeBeamUpdate(t) { holeBeams.forEach((b, i) => { b.material.opacity = 0.5 * holeOpen(i, t); }); }
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const K = 3, acc = document.getElementById('acc'), g2 = acc.getContext('2d'), gl = document.getElementById('gl');
  for (let k = 0; k < K; k++) {
    const ts = Math.max(0, (n + (k - 1) * 0.25) / FPS), [cx, cy, z] = camAt(ts);
    camera.zoom = z; camera.updateProjectionMatrix(); camera.position.set(cx, cy + 0.02 * Math.sin(ts * 1.3), 10); camera.updateMatrixWorld();
    frame(ts); composer.render(); g2.globalAlpha = 1 / (k + 1); g2.drawImage(gl, 0, 0);
  }
  const t = n / FPS; els.title.style.opacity = clamp(1 - (t - 2.1) / 0.5) * clamp(t / 0.05 + 1);
  let f = 0; for (const it of ITEMS) { const u = t - it.tc; if (u > 0 && u < 0.5 && t < TCOL) f = Math.max(f, 0.07 * Math.exp(-u * 18)); } f = Math.max(f, 0.3 * Math.exp(-(t - TCOL) * 10) * (t >= TCOL ? 1 : 0), 0.45 * bump(15.7, 16.3, t)); els.fl.style.opacity = clamp(f);
  const fo = clamp((DUR - t) / 0.6); document.getElementById('stage').style.opacity = fo;
};
drawWin(0); window.setFrame(0); window.READY = true;
