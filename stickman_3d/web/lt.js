import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// "ALWAYS LATE" — 36 s.  Same idea as the reference (a father who is always late; the photo shows he was always there),
// new design: violin recital, bow tie, night bakery, snow, last train, open-air graduation.
const W = 1080, H = 1920, FPS = 60, DUR = 36;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rm = (a, b, x) => clamp((x - a) / (b - a));
const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const eIn = t => { t = clamp(t); return t * t * t; };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const bump = (a, b, t) => Math.sin(Math.PI * rm(a, b, t));
const VH = 6.4, VW = VH * W / H;

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x03040a);
const camera = new THREE.OrthographicCamera(-VW / 2, VW / 2, VH / 2, -VH / 2, 0.1, 60); camera.position.z = 20;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.2, 0.5, 0.97)); composer.addPass(new OutputPass());
await document.fonts.load('700 40px "Barlow Condensed"'); await document.fonts.load('40px Anton');

// ------------------------------------------------------------------ helpers
function tex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const bas = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.color.setRGB(r, g, b); return m; };
const box = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z ?? 0); p.add(o); return o; };
const plane = (w, h, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z ?? 0); p.add(o); return o; };
const cylG = new THREE.CylinderGeometry(1, 1, 1, 12), sphG = new THREE.SphereGeometry(1, 16, 12);
const sph = (r, m, x, y, z, p, sx = 1, sy = 1) => { const o = new THREE.Mesh(sphG, m); o.position.set(x, y, z ?? 0); o.scale.set(r * sx, r * sy, r); p.add(o); return o; };
const UPV = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function seg(m, ax, ay, az, bx, by, bz, r) { _a.set(ax, ay, az); _b.set(bx, by, bz); _d.subVectors(_b, _a); const L = Math.max(_d.length(), 1e-4); m.position.copy(_a).add(_b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UPV, _d.multiplyScalar(1 / L)); m.scale.set(r, L, r); }
function rod(p, ax, ay, bx, by, r, m, z = 0) { const o = new THREE.Mesh(cylG, m); seg(o, ax, ay, z, bx, by, z, r); p.add(o); return o; }
function gradTex(stops, w = 4, h = 256) { return tex(w, h, (g) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
const gradPlane = (w, h, stops, x, y, z, p) => plane(w, h, new THREE.MeshBasicMaterial({ map: gradTex(stops) }), x, y, z, p);
const glowT = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const glowPlane = (w, h, col, a, x, y, z, p) => { const m = new THREE.MeshBasicMaterial({ map: glowT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a }); m.color.setRGB(...col); return plane(w, h, m, x, y, z, p); };
const coneTex = tex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.globalAlpha = 0.85; g.fillRect(0, 0, w, h); });
function cone(p, x0, y0, x1, y1, w0, w1, col, a, z = -0.1) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([x0 - w0 / 2, y0, 0, x0 + w0 / 2, y0, 0, x1 + w1 / 2, y1, 0, x1 - w1 / 2, y1, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a }); m.color.setRGB(...col); const o = new THREE.Mesh(geo, m); o.position.z = z; p.add(o); return o;
}
const txtTex = (t1, c1, bg, w = 256, h = 128, fs = 54, border) => tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); } g.fillStyle = c1; g.font = `700 ${fs}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t1, w / 2, h / 2 + 3); });
const woodTex = (a, b, rows = 6) => tex(512, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let c = 0; c < 8; c++) { const k = 0.8 + rnd(c * 3 + rows) * 0.4; g.fillStyle = b.replace(/K/g, k.toFixed(2)); g.fillRect(c * 64 + 1, 0, 62, h); g.fillStyle = 'rgba(255,230,190,.07)'; g.fillRect(c * 64 + 1, 0, 3, h); for (let j = 0; j < 4; j++) { g.strokeStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.moveTo(c * 64 + 8 + j * 12, 0); g.lineTo(c * 64 + 10 + j * 12, h); g.stroke(); } } });
const rep = (t, a, b) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(a, b); return t; };

// ------------------------------------------------------------------ figures (2-bone IK, clothes, accessories)
const skinC = [0.8, 0.58, 0.45];
class Fig {
  constructor(o) {
    this.k = o.k || 1; this.g = new THREE.Group(); scene.add(this.g); const m = (c, s = 1) => bas(c[0] * s, c[1] * s, c[2] * s);
    this.M = { shirt: m(o.shirt), shirtF: m(o.shirt, 0.7), pants: m(o.pants), pantsF: m(o.pants, 0.7), skin: m(skinC), skinF: m(skinC, 0.75), shoe: m(o.shoe || [0.06, 0.06, 0.08]), eye: bas(0.02, 0.02, 0.03) };
    const mk = (geo, mat) => { const x = new THREE.Mesh(geo, mat); this.g.add(x); return x; };
    this.torso = mk(cylG, this.M.shirt); this.neck = mk(cylG, this.M.skin); this.head = mk(sphG, this.M.skin); this.hipJ = mk(sphG, this.M.pants); this.shJ = mk(sphG, this.M.shirt);
    this.arm = [0, 1].map(i => [mk(cylG, i ? this.M.shirtF : this.M.shirt), mk(cylG, i ? this.M.shirtF : this.M.shirt), mk(sphG, i ? this.M.shirtF : this.M.shirt), mk(sphG, i ? this.M.skinF : this.M.skin)]);
    this.leg = [0, 1].map(i => [mk(cylG, i ? this.M.pantsF : this.M.pants), mk(cylG, i ? this.M.pantsF : this.M.pants), mk(sphG, i ? this.M.pantsF : this.M.pants), mk(cylG, this.M.shoe)]);
    this.eye = mk(sphG, this.M.eye); this.acc = o.acc || {}; this.accM = {};
    const A = this.acc, cm = c => bas(c[0], c[1], c[2]);
    if (A.beanie) { this.accM.beanie = mk(sphG, cm(A.beanie)); this.accM.pom = mk(sphG, cm(A.pom || A.beanie)); }
    if (A.scarf) { this.accM.scarf = mk(cylG, cm(A.scarf)); this.accM.tail = mk(cylG, cm(A.scarf)); }
    if (A.bowtie) { this.accM.bt1 = mk(sphG, cm(A.bowtie)); this.accM.bt2 = mk(sphG, cm(A.bowtie)); this.accM.bt3 = mk(sphG, cm(A.bowtie)); }
    if (A.grad) { this.accM.cap = mk(new THREE.BoxGeometry(1, 1, 1), cm(A.grad)); this.accM.capb = mk(cylG, cm(A.grad)); this.accM.tas = mk(cylG, cm([1.3, 1.0, 0.3])); }
    if (A.gown) { this.accM.gown = mk(new THREE.BoxGeometry(1, 1, 1), cm(A.gown)); }
    if (A.apron) { this.accM.apron = mk(new THREE.BoxGeometry(1, 1, 1), cm(A.apron)); }
    if (A.hat) { this.accM.hat = mk(cylG, cm(A.hat)); this.accM.hatb = mk(cylG, cm(A.hat)); }
  }
  update(P) {
    const k = this.k, R = 0.056 * k, [hx, hy] = P.hip, ls = Math.sin(P.lean), lc = Math.cos(P.lean), A = this.accM;
    const ch = [hx + ls * 0.5 * k, hy + lc * 0.5 * k], sh = [ch[0] - ls * 0.03 * k, ch[1] - lc * 0.03 * k], ta = P.lean + P.tilt, hd = [ch[0] + Math.sin(ta) * 0.27 * k, ch[1] + Math.cos(ta) * 0.27 * k];
    seg(this.torso, hx, hy, 0, ch[0], ch[1], 0, 0.07 * k); seg(this.neck, ch[0], ch[1], 0, hd[0], hd[1], 0, 0.05 * k); this.head.position.set(hd[0], hd[1], 0); this.head.scale.setScalar(0.135 * k);
    this.hipJ.position.set(hx, hy, 0); this.hipJ.scale.setScalar(0.078 * k); this.shJ.position.set(sh[0], sh[1], 0); this.shJ.scale.setScalar(0.072 * k);
    this.eye.position.set(hd[0] + Math.cos(ta) * 0.075 * k + Math.sin(ta) * 0.03 * k, hd[1] + 0.02 * k, 0.12 * k); this.eye.scale.setScalar(0.02 * k);
    for (let i = 0; i < 2; i++) {
      const z = (i ? -0.09 : 0.09) * k, a = this.arm[i], [ex, ey, hx2, hy2] = ik2(sh[0], sh[1], P.hands[i][0], P.hands[i][1], 0.33 * k, 0.31 * k, -1);
      seg(a[0], sh[0], sh[1], z, ex, ey, z, R * 0.92); seg(a[1], ex, ey, z, hx2, hy2, z, R * 0.84); a[2].position.set(ex, ey, z); a[2].scale.setScalar(R); a[3].position.set(hx2, hy2, z); a[3].scale.setScalar(R * 1.18);
      const [kx, ky, fx, fy] = ik2(hx, hy, P.feet[i][0], P.feet[i][1], 0.44 * k, 0.44 * k, 1), l = this.leg[i], lz = (i ? -0.05 : 0.05) * k;
      seg(l[0], hx, hy, lz, kx, ky, lz, R * 1.1); seg(l[1], kx, ky, lz, fx, fy, lz, R); l[2].position.set(kx, ky, lz); l[2].scale.setScalar(R * 1.1); seg(l[3], fx - 0.01 * k, fy + 0.04 * k, lz, fx + 0.14 * k, fy + 0.035 * k, lz, R * 0.95);
    }
    const cs = Math.cos(ta), sn = Math.sin(ta);
    if (A.beanie) { A.beanie.position.set(hd[0] - sn * 0.02 * k, hd[1] + 0.045 * k, 0); A.beanie.scale.set(0.15 * k, 0.12 * k, 0.15 * k); A.pom.position.set(hd[0] - sn * 0.01 * k - 0.0, hd[1] + 0.17 * k, 0); A.pom.scale.setScalar(0.04 * k); }
    if (A.scarf) { A.scarf.position.set(ch[0] + sn * 0.0, ch[1] + 0.0, 0); A.scarf.scale.set(0.085 * k, 0.07 * k, 0.085 * k); seg(A.tail, ch[0] - 0.04 * k, ch[1] - 0.02 * k, 0.05 * k, ch[0] - 0.12 * k + 0.03 * Math.sin(P.t || 0), ch[1] - 0.28 * k, 0.05 * k, 0.04 * k); }
    if (A.bt1) { const bx = ch[0] + 0.05 * k, by = ch[1] - 0.01 * k; A.bt1.position.set(bx - 0.04 * k, by, 0.07 * k); A.bt1.scale.set(0.05 * k, 0.035 * k, 0.03 * k); A.bt2.position.set(bx + 0.04 * k, by, 0.07 * k); A.bt2.scale.set(0.05 * k, 0.035 * k, 0.03 * k); A.bt3.position.set(bx, by, 0.08 * k); A.bt3.scale.setScalar(0.022 * k); }
    if (A.cap) { A.cap.position.set(hd[0], hd[1] + 0.14 * k, 0); A.cap.scale.set(0.34 * k, 0.03 * k, 0.34 * k); A.cap.rotation.z = -0.08; A.capb.position.set(hd[0], hd[1] + 0.095 * k, 0); A.capb.scale.set(0.12 * k, 0.08 * k, 0.12 * k); seg(A.tas, hd[0] + 0.12 * k, hd[1] + 0.15 * k, 0.05 * k, hd[0] + 0.17 * k, hd[1] + 0.02 * k, 0.05 * k, 0.012 * k); }
    if (A.gown) { A.gown.position.set((hx + ch[0]) / 2 - ls * 0.0, (hy + ch[1]) / 2 - 0.12 * k, 0.0); A.gown.scale.set(0.3 * k, 0.78 * k, 0.28 * k); A.gown.rotation.z = -P.lean; }
    if (A.apron) { A.apron.position.set((hx + ch[0]) / 2 + 0.03 * k, (hy + ch[1]) / 2 - 0.1 * k, 0.07 * k); A.apron.scale.set(0.2 * k, 0.55 * k, 0.04 * k); A.apron.rotation.z = -P.lean; }
    if (A.hat) { A.hat.position.set(hd[0], hd[1] + 0.2 * k, 0); A.hat.scale.set(0.12 * k, 0.12 * k, 0.12 * k); A.hatb.position.set(hd[0], hd[1] + 0.12 * k, 0); A.hatb.scale.set(0.14 * k, 0.05 * k, 0.14 * k); }
    this.sh = sh; this.hd = hd; this.ch = ch;
  }
  place(P, ox, fl = false) { const a = P.hip[0]; this.g.scale.x = fl ? -1 : 1; this.g.position.set(ox + (fl ? 2 * a : 0), 0, 0.3); this.update(P); }
}
function ik2(rx, ry, tx, ty, l1, l2, bend) { const dx = tx - rx, dy = ty - ry, dd = Math.hypot(dx, dy) || 1e-6; const d = clamp(dd, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), ux = dx / dd, uy = dy / dd, a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); return [rx + ux * a - uy * h * bend, ry + uy * a + ux * h * bend, rx + ux * d, ry + uy * d]; }
const DAD = new Fig({ k: 1, shirt: [0.2, 0.55, 0.36], pants: [0.14, 0.15, 0.2], acc: { beanie: [0.75, 0.15, 0.12], pom: [1.2, 1.1, 1.0], scarf: [1.3, 0.95, 0.2] } });
const SON = new Fig({ k: 0.72, shirt: [0.5, 0.38, 0.95], pants: [0.1, 0.1, 0.16], acc: { bowtie: [1.4, 0.9, 0.2] } });
const GRAD = new Fig({ k: 1.04, shirt: [0.1, 0.16, 0.42], pants: [0.08, 0.1, 0.22], acc: { grad: [0.06, 0.09, 0.2], gown: [0.08, 0.12, 0.34] } });
const BOSS = new Fig({ k: 1.06, shirt: [0.55, 0.55, 0.6], pants: [0.2, 0.2, 0.24], acc: { hat: [1.2, 1.2, 1.2], apron: [1.1, 1.1, 1.1] } });
const FIGS = [DAD, SON, GRAD, BOSS]; FIGS.forEach(f => f.g.visible = false);
// pose helpers (all facing +x; mirrored by Fig.place)
const idle = (x, fl, k, t = 0, o = {}) => ({ hip: [x, fl + 0.82 * k + 0.004 * Math.sin(t * 2.2)], lean: 0.02, tilt: 0, feet: [[x + 0.1 * k, fl], [x - 0.12 * k, fl]], hands: o.hands || [[x + 0.05 * k, fl + 0.52 * k], [x - 0.05 * k, fl + 0.5 * k]], t });
function walkP(x, t, fl, sp, k = 1, o = {}) {
  const fq = (o.fq || 1.55), S = Math.min(sp * 0.55 / fq / 2, 0.26 * k), ph = t * fq + (o.ph || 0), feet = [], bob = 0.02 * k * Math.cos(4 * Math.PI * ph), hy = fl + 0.82 * k + bob, lean = o.lean ?? 0.07;
  for (let i = 0; i < 2; i++) { let u = ph + i * 0.5; u -= Math.floor(u); let fx, fy = 0; if (u < 0.55) fx = S - 2 * S * (u / 0.55); else { const w = (u - 0.55) / 0.45; fx = -S + 2 * S * eIO(w); fy = 0.15 * k * Math.sin(Math.PI * w); } feet.push([x + fx, fl + fy]); }
  const shx = x + Math.sin(lean) * 0.47 * k, shy = hy + Math.cos(lean) * 0.47 * k, hands = [];
  for (let i = 0; i < 2; i++) { const a = 0.55 * Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI) * (o.swing ?? 1); hands.push([shx + Math.sin(a) * 0.5 * k, shy - Math.cos(a) * 0.5 * k]); }
  return { hip: [x, hy], lean, tilt: o.tilt ?? -0.05, feet, hands: o.hands || hands, t };
}
function runP(x, t, fl, sp, k = 1, o = {}) {
  const fq = 2.6, S = Math.min(sp * 0.42 / fq / 2, 0.31 * k), ph = t * fq + (o.ph || 0), feet = [], bob = 0.035 * k * Math.abs(Math.sin(2 * Math.PI * ph)), hy = fl + 0.8 * k + bob, lean = 0.28;
  for (let i = 0; i < 2; i++) { let u = ph + i * 0.5; u -= Math.floor(u); let fx, fy = 0; if (u < 0.42) fx = S - 2 * S * (u / 0.42); else { const w = (u - 0.42) / 0.58; fx = -S + 2 * S * eIO(w); fy = 0.34 * k * Math.sin(Math.PI * w) ** 0.8; } feet.push([x + fx, fl + fy]); }
  const shx = x + Math.sin(lean) * 0.47 * k, shy = hy + Math.cos(lean) * 0.47 * k, hands = [];
  for (let i = 0; i < 2; i++) { const a = Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI); hands.push([shx + 0.3 * k * a + 0.15 * k, shy - 0.32 * k + 0.1 * k * Math.abs(a)]); }
  return { hip: [x, hy], lean, tilt: -0.2, feet, hands, t };
}
const lerpP = (p, q, u) => ({ hip: [lerp(p.hip[0], q.hip[0], u), lerp(p.hip[1], q.hip[1], u)], lean: lerp(p.lean, q.lean, u), tilt: lerp(p.tilt, q.tilt, u), feet: p.feet.map((f, i) => [lerp(f[0], q.feet[i][0], u), lerp(f[1], q.feet[i][1], u)]), hands: p.hands.map((f, i) => [lerp(f[0], q.hands[i][0], u), lerp(f[1], q.hands[i][1], u)]), t: p.t });

// ------------------------------------------------------------------ particles
class Pool { constructor(tx, n, blend = THREE.AdditiveBlending) { this.m = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, blending: blend, depthWrite: false })); m.position.z = 1.0; m.visible = false; scene.add(m); this.m.push(m); } this.i = 0; }
  begin() { this.i = 0; } add(x, y, s, col, op = 1, rot = 0) { if (this.i >= this.m.length) return; const m = this.m[this.i++]; m.visible = true; m.position.x = x; m.position.y = y; m.scale.set(s, s, 1); m.rotation.z = rot; m.material.color.setRGB(col[0], col[1], col[2]); m.material.opacity = op; }
  end() { for (let j = this.i; j < this.m.length; j++) this.m[j].visible = false; } }
const sparkT = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const fx = new Pool(sparkT, 220), snow = new Pool(sparkT, 160);
const SCENES = [];
const mkScene = (id, t0, t1, ox) => { const g = new THREE.Group(); g.position.x = ox; g.visible = false; scene.add(g); const s = { id, t0, t1, ox, g }; SCENES.push(s); return s; };
const S = {};
S.hall = mkScene('hall', 0, 5.0, 0); S.home = mkScene('home', 5.0, 9.6, 40); S.sew = mkScene('sew', 9.6, 12.6, 80); S.bake = mkScene('bake', 12.6, 16.2, 120);
S.run = mkScene('run', 16.2, 20.2, 160); S.mont = mkScene('mont', 20.2, 23.6, 200); S.train = mkScene('train', 23.6, 26.8, 240); S.grad = mkScene('grad', 26.8, 30.8, 280); S.photo = mkScene('photo', 30.8, 36.01, 320);

// ================================================================== S1 — recital hall (profile)
{
  const g = S.hall.g, d = 'dark';
  gradPlane(16, 10, [[0, '#04050d'], [1, '#141a38']], 4, 3, -3, g);
  // back wall of hall with windows
  plane(14, 2.4, bas(0.06, 0.08, 0.16), 5, 3.6, -2.5, g); for (let i = 0; i < 5; i++) plane(0.55, 0.9, bas(0.22 + 0.3 * rnd(i), 0.3 + 0.2 * rnd(i), 0.5), 3.6 + i * 1.6, 3.7, -2.4, g);
  const curtT = tex(256, 256, (c, w, h) => { c.fillStyle = '#4a0f1a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const gr = c.createLinearGradient(i * 16, 0, i * 16 + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(0.5, 'rgba(255,120,120,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = gr; c.fillRect(i * 16, 0, 16, h); } });
  plane(4.4, 6, bas(1, 1, 1, { map: curtT }), -2.3, 3, -1.2, g); plane(0.9, 6, bas(0.75, 0.75, 0.75, { map: curtT }), 0.2, 3.2, -1.1, g);
  plane(5, 0.5, bas(0.6, 0.1, 0.12), -2.0, 5.8, -1.0, g);
  const stageT = rep(woodTex('#2a1a10', 'rgb(K,K,K)'.replace(/K/g, '60')), 3, 1);
  box(6, 0.7, 2, bas(0.5, 0.36, 0.26, { map: stageT }), -1.5, 0.35, 0, g); box(0.05, 0.7, 2.02, bas(1.3, 0.95, 0.5), 1.5, 0.35, 0.05, g);
  box(5, 0.04, 2, bas(0.9, 0.7, 0.45), -1.5, 0.72, 0.0, g);
  // rig + spot cones
  box(5, 0.06, 0.1, bas(0.1, 0.1, 0.12), -1.5, 4.5, 0, g);
  for (let i = 0; i < 4; i++) { const lx = -3.1 + i * 1.3; box(0.2, 0.2, 0.2, bas(1.8, 1.7, 1.4), lx, 4.35, 0.05, g); cone(g, lx, 4.3, -0.9 + (i - 1.5) * 0.45, 0.72, 0.28, 1.5, [1.0, 0.95, 0.85], 0.28, 0.2); }
  glowPlane(2.2, 0.5, [1.0, 0.9, 0.6], 0.3, -0.9, 0.76, 0.1, g); glowPlane(5, 6, [0.5, 0.5, 0.7], 0.05, -0.5, 2.5, 0.05, g);
  // audience tiers
  const seatM = r => bas(0.05 + 0.02 * r, 0.06 + 0.02 * r, 0.12 + 0.03 * r);
  const phones = [];
  for (let r = 0; r < 8; r++) {
    const x = 2.4 + r * 1.05, y = r * 0.3, m = seatM(r), pm = bas(0.02 + 0.015 * r, 0.025 + 0.015 * r, 0.06 + 0.02 * r);
    box(1.1, 0.05, 1.2, bas(0.03, 0.035, 0.07), x + 0.1, y - 0.05, -0.2, g);
    box(0.5, 0.07, 0.6, m, x, y + 0.42, 0.0, g); box(0.07, 0.62, 0.6, m, x + 0.27, y + 0.7, 0.0, g); box(0.06, 0.4, 0.06, m, x - 0.2, y + 0.2, 0.2, g);
    const cnt = r === 0 ? 1 : 3;
    for (let j = 0; j < cnt; j++) {
      const px = x + (r === 0 ? 0.62 : (j - 1) * 0.28 + (rnd(r * 7 + j) - 0.5) * 0.12), py = y + 0.44 + (r === 0 ? 0 : rnd(r * 11 + j) * 0.04);
      box(0.3, 0.55, 0.36, pm, px, py + 0.32, 0.1, g); sph(0.14, pm, px + 0.02, py + 0.78, 0.1, g);
      if (rnd(r * 13 + j) > 0.45) { const ph = box(0.07, 0.12, 0.02, bas(1.6, 1.8, 2.4), px + 0.2, py + 0.88, 0.2, g); phones.push(ph); glowPlane(0.5, 0.5, [0.5, 0.7, 1.3], 0.4, px + 0.2, py + 0.88, 0.22, g); }
    }
  }
  // DAD chair sign
  const sign = plane(0.62, 0.38, bas(1, 1, 1, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 128, 78, '#1d4fd8') }), 2.5, 0.85, 0.3, g); sign.rotation.z = -0.12;
  S.hall.upd = (u, t) => {
    const k = 0.72, x = -0.9, fl = 0.72;
    const fall = rm(3.5, 4.4, u), sx = 2.5 - 0.5 * eIO(fall) - 0.12 * Math.sin(fall * 9), sy = lerp(0.85, 0.12, eIn(fall)) + 0.06 * Math.sin(fall * 12) * (1 - fall);
    sign.position.set(sx, sy, 0.3); sign.rotation.z = -0.12 - fall * 2.4 + 0.3 * Math.sin(fall * 10);
    const play = 1 - eIO(rm(1.7, 2.3, u)), bow = Math.sin(u * 7.5) * 0.5 + 0.5;
    const hipY = fl + 0.82 * k, shx = x + 0.04, shy = hipY + 0.47 * k;
    const P = idle(x, fl, k, u); P.tilt = lerp(0.1, -0.15, play) - 0.25 * eIO(rm(2.2, 3.0, u)); P.lean = 0.02;
    const rest = [[x + 0.05, fl + 0.5 * k], [x - 0.05, fl + 0.5 * k]];
    P.hands = [[lerp(rest[0][0], shx + 0.52 * k, play), lerp(rest[0][1], shy + 0.12 * k, play)], [lerp(rest[1][0], shx + 0.22 * k + 0.2 * k * (bow - 0.5), play), lerp(rest[1][1], shy - 0.02 * k + 0.05 * k * Math.sin(u * 7.5), play)]];
    SON.g.visible = true; SON.place(P, 0);
    violin.visible = play > 0.02; violin.position.set(shx + 0.2 * k, shy - 0.02 * k, 0.35); violin.rotation.z = -1.25; violin.scale.setScalar(k * 1.1 * play);
    bowM.visible = play > 0.02; bowM.position.set(shx + 0.35 * k + 0.2 * k * (bow - 0.5), shy - 0.02 * k, 0.4); bowM.rotation.z = 0.25;
    phones.forEach((p, i) => { p.material.color.setRGB(1.4 + 0.5 * Math.sin(t * 5 + i), 1.6, 2.2); });
  };
  const violin = new THREE.Group(); violin.visible = false; g.add(violin);
  sph(0.15, bas(0.7, 0.32, 0.12), 0, 0, 0, violin, 1, 1.25); sph(0.1, bas(0.7, 0.32, 0.12), 0, 0.2, 0, violin, 1, 1); box(0.045, 0.45, 0.03, bas(0.12, 0.07, 0.05), 0, 0.5, 0, violin);
  const bowM = box(0.015, 0.7, 0.015, bas(0.9, 0.8, 0.6), 0, 0, 0, g); bowM.visible = false;
  S.hall.cam = (u) => { const a = eIO(rm(1.6, 3.0, u)), z = lerp(1.0, 1.75, a) + 0.1 * rm(3.0, 5, u); return [lerp(0.6, 2.55, a), lerp(1.45, 1.05, a), z]; };
}

// ================================================================== S2 — home argument
{
  const g = S.home.g;
  const wp = tex(256, 256, (c, w, h) => { c.fillStyle = '#16383d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.12)'; c.fillRect(i * 21, 0, 21, h); } for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,220,160,.05)'; c.beginPath(); c.arc(rnd(i) * w, rnd(i + 3) * h, 6, 0, 7); c.fill(); } });
  plane(10, 5, bas(0.9, 0.9, 0.9, { map: rep(wp, 5, 1.3) }), 0, 2.5, -1, g);
  plane(10, 1.15, bas(0.28, 0.17, 0.1), 0, 0.58, -0.95, g); box(10, 0.05, 0.06, bas(0.8, 0.6, 0.35), 0, 1.16, -0.9, g);
  const fl = rep(woodTex('#241408', 'rgb(150,100,60)'), 3, 1); plane(10, 1.2, bas(0.55, 0.4, 0.3, { map: fl }), 0, -0.3, -0.5, g); box(10, 0.1, 0.1, bas(0.2, 0.12, 0.08), 0, 0.05, -0.4, g);
  box(3.6, 0.04, 1.0, bas(0.55, 0.14, 0.12), 0, 0.02, 0.0, g); box(3.6, 0.006, 0.9, bas(0.9, 0.7, 0.4), 0, 0.045, 0.0, g);
  // window with snow night
  box(1.1, 1.5, 0.08, bas(0.2, 0.12, 0.08), -2.6, 2.3, -0.9, g); plane(0.95, 1.35, bas(1, 1, 1, { map: gradTex([[0, '#0b1230'], [1, '#243a70']]) }), -2.6, 2.3, -0.85, g); box(0.05, 1.35, 0.02, bas(0.2, 0.12, 0.08), -2.6, 2.3, -0.84, g); box(0.95, 0.05, 0.02, bas(0.2, 0.12, 0.08), -2.6, 2.3, -0.84, g);
  for (let i = 0; i < 14; i++) sph(0.018, bas(2, 2, 2), -2.6 + (rnd(i) - 0.5) * 0.9, 2.3 + (rnd(i + 3) - 0.5) * 1.2, -0.83, g);
  // lamp
  box(0.04, 1.7, 0.04, bas(0.15, 0.1, 0.07), -1.2, 0.85, -0.3, g); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.38, 14, 1, true), bas(1.8, 1.3, 0.7, { side: THREE.DoubleSide })); sh.position.set(-1.2, 1.85, -0.3); g.add(sh);
  cone(g, -1.2, 1.7, -1.2, 0, 0.5, 3.2, [1.0, 0.7, 0.35], 0.34, -0.2); glowPlane(1.6, 1.6, [1.0, 0.7, 0.3], 0.35, -1.2, 1.85, -0.25, g);
  // decor: frames + shelf
  [[-0.5, 2.2, 0.5, 0.65, '#d7a64c'], [0.25, 2.3, 0.4, 0.5, '#5aa8c4'], [0.9, 2.1, 0.45, 0.55, '#c85a6a']].forEach(([x, y, w, h, c], i) => { box(w + 0.07, h + 0.07, 0.04, bas(0.18, 0.1, 0.06), x, y, -0.9, g); plane(w, h, bas(1, 1, 1, { map: tex(64, 64, (cx) => { cx.fillStyle = '#e9dfc9'; cx.fillRect(0, 0, 64, 64); cx.fillStyle = c; cx.beginPath(); cx.arc(32, 28, 18, 0, 7); cx.fill(); cx.fillStyle = '#233'; cx.fillRect(10, 46, 44, 8); }) }), x, y, -0.87, g); });
  box(1.4, 0.05, 0.3, bas(0.35, 0.2, 0.1), 0.2, 1.55, -0.8, g); [0, 1, 2, 3, 4].forEach(i => box(0.12, 0.3 + 0.08 * (i % 3), 0.2, bas(0.8 * rnd(i) + 0.3, 0.5, 0.4 + 0.3 * rnd(i + 5)), -0.2 + i * 0.16, 1.75, -0.8, g));
  // door
  box(1.1, 2.4, 0.1, bas(0.04, 0.03, 0.05), 2.5, 1.2, -0.85, g); box(1.2, 0.08, 0.14, bas(0.4, 0.25, 0.14), 2.5, 2.42, -0.8, g);
  const leaf = box(1.0, 2.35, 0.08, bas(0.5, 0.3, 0.17), 2.0, 1.17, -0.78, g); leaf.geometry.translate(0.5, 0, 0); leaf.position.x = 2.0; leaf.scale.x = 0.07;
  const keep = plane(0.6, 0.3, bas(1, 1, 1, { map: txtTex('KEEP OUT', '#fff', '#b8201e', 256, 128, 58, '#fff') }), 2.5, 1.35, -0.7, g); keep.visible = false; const bt = new THREE.Group(); g.add(bt);
  [-1, 1].forEach(s => { const m = sph(0.07, bas(1.4, 0.9, 0.2), s * 0.07, 0, 0.0, bt, 1, 0.65); }); sph(0.03, bas(1.4, 0.9, 0.2), 0, 0, 0.02, bt); bt.visible = false;
  S.home.upd = (u, t) => {
    // dad
    const xd = lerp(-3.4, -0.75, eIO(rm(0, 1.3, u))); let Pd;
    if (u < 1.3) Pd = walkP(xd, t, 0, 1.6, 1); else Pd = idle(xd, 0, 1, t);
    // dad arguing gestures
    const tau = u - 1.3; if (tau > 0 && u < 3.1) { const sw = Math.sin(t * 6) * 0.1; Pd.tilt = 0.1; Pd.hands = [[xd + 0.5 + sw, 1.0], [xd + 0.3 - sw, 0.85]]; Pd.lean = 0.05; }
    // after door: dad sad then picks tie
    const pick = eIO(rm(3.7, 4.2, u)) * (1 - eIO(rm(4.4, 4.6, u)));
    if (u >= 3.1) { Pd.hip[1] = lerp(0.82, 0.55, pick) - 0.02 * eIO(rm(3.1, 3.7, u)); Pd.tilt = -0.3 + 0.0; Pd.lean = lerp(0.03, 0.5, pick); Pd.hands = [[lerp(xd + 0.12, 0.45, pick), lerp(0.5, 0.1, pick)], [lerp(xd - 0.02, 0.4, pick), lerp(0.5, 0.12, pick)]]; Pd.feet = [[xd + 0.2, 0], [xd - 0.2, 0]]; if (u > 4.0) { Pd.hip[1] = lerp(0.55, 0.78, eIO(rm(4.4, 4.7, u))); Pd.hands = [[xd + 0.3, lerp(0.1, 0.7, eIO(rm(4.4, 4.7, u)))], [xd + 0.25, lerp(0.12, 0.65, eIO(rm(4.4, 4.7, u)))]]; Pd.lean = lerp(0.5, 0.15, eIO(rm(4.4, 4.7, u))); } }
    DAD.g.visible = true; DAD.place(Pd, S.home.ox);
    // son
    const xs = 0.95, run = rm(3.2, 3.85, u), k = 0.72; let Ps;
    const sxp = lerp(xs, 2.3, run);
    if (u < 3.2) { Ps = idle(xs, 0, k, t); const arg = u > 1.6 ? 1 : 0; const sw = Math.sin(t * 9) * 0.15; Ps.hands = [[xs + 0.2 - 0.45 * arg - sw, 0.85 + 0.1 * Math.sin(t * 8) * arg], [xs - 0.02 - 0.4 * arg + sw, 0.78]]; Ps.lean = 0.04 + 0.08 * arg; Ps.tilt = 0.05; }
    else Ps = runP(sxp, t, 0, 3.2, k);
    SON.g.visible = u < 3.95; SON.place(Ps, S.home.ox, true);
    // door anim and bow tie
    leaf.scale.x = lerp(0.07, 1, eIO(rm(3.85, 4.0, u))); keep.visible = u > 4.0; const shake = 0.04 * Math.exp(-(u - 3.95) * 14) * (u > 3.95 ? 1 : 0) * Math.sin(u * 90);
    S.home.shake = shake;
    // bow tie thrown at ~3.1
    if (u < 3.1) { bt.visible = u > 1.9 && u < 3.1 ? true : false; const sh = SON.sh; if (u > 1.9) { const w = u < 2.6 ? 0 : eOut(rm(2.6, 3.1, u)); bt.position.set(lerp(xs - 0.3, 0.45, w), lerp(0.85, 0.08, eIn(w)), 0.3); bt.rotation.z = w * 6; } bt.visible = u > 1.9; }
    else { bt.visible = u < 4.5; bt.position.set(0.45, 0.08, 0.3); const d = eIO(rm(4.1, 4.5, u)); if (u > 4.1) { bt.position.set(lerp(0.45, xd + 0.3, d), lerp(0.08, 0.7, d), 0.3); } if (u >= 4.5) bt.visible = true; if (u > 4.5) bt.position.set(xd + 0.3, 0.68, 0.3); }
  };
  S.home.cam = (u) => [0.0 + 0.1 * u, 1.45, 1.25 + 0.04 * u];
}

// ================================================================== S3 — sewing closeup + desk
{
  const g = S.sew.g;
  gradPlane(10, 7, [[0, '#0a1020'], [1, '#2a2438']], 0, 2.5, -2, g);
  // wide: desk scene (right part, x 4..)
  const wall = tex(128, 128, (c) => { c.fillStyle = '#1c2540'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(0, i * 22, 128, 2); } });
  plane(9, 5, bas(0.9, 0.9, 1, { map: rep(wall, 4, 2) }), 5, 2.5, -1, g);
  box(9, 0.1, 1, bas(0.2, 0.14, 0.1), 5, -0.05, -0.2, g); plane(9, 1.6, bas(0.14, 0.1, 0.09), 5, -0.9, -0.5, g);
  box(1.8, 0.08, 0.7, bas(0.45, 0.28, 0.16), 5.6, 0.95, 0, g); [-0.8, 0.8].forEach(x => box(0.08, 0.95, 0.5, bas(0.35, 0.22, 0.12), 5.6 + x, 0.47, 0, g));
  box(0.5, 0.3, 0.4, bas(0.3, 0.3, 0.45), 4.2, 0.16, 0.1, g); // stool body replaced below
  rod(g, 5.1, 0.99, 5.1, 1.5, 0.018, bas(0.15, 0.15, 0.18), 0.1); rod(g, 5.1, 1.5, 5.5, 1.6, 0.018, bas(0.15, 0.15, 0.18), 0.1); const lh = sph(0.1, bas(2.0, 1.6, 0.9), 5.55, 1.58, 0.1, g, 1.4, 0.8);
  cone(g, 5.55, 1.55, 5.4, 0.95, 0.2, 1.6, [1.0, 0.8, 0.45], 0.4, 0.05); glowPlane(1.8, 1.4, [1.0, 0.75, 0.35], 0.3, 5.5, 1.45, 0.05, g);
  const tieG = new THREE.Group(); [-1, 1].forEach(s => sph(0.08, bas(1.4, 0.9, 0.2), s * 0.08, 0, 0, tieG, 1, 0.65)); sph(0.035, bas(1.4, 0.9, 0.2), 0, 0, 0.02, tieG); tieG.position.set(5.9, 1.04, 0.2); g.add(tieG);
  plane(0.9, 0.7, bas(1, 1, 1, { map: tex(64, 64, (c) => { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#0b1230'); gr.addColorStop(1, '#25407a'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); c.fillStyle = '#f6efc8'; c.beginPath(); c.arc(44, 20, 9, 0, 7); c.fill(); c.strokeStyle = '#10161f'; c.lineWidth = 5; c.strokeRect(2, 2, 60, 60); }) }), 6.8, 2.5, -0.9, g);
  const clk = new THREE.Group(); clk.position.set(4.3, 2.5, -0.85); g.add(clk); sph(0.28, bas(1.1, 1.1, 1.0), 0, 0, 0, clk, 1, 1); const ch1 = box(0.02, 0.2, 0.02, bas(0.05, 0.05, 0.05), 0, 0.1, 0.3, clk); ch1.geometry.translate(0, 0.0, 0);
  // closeup (left part, x -2..2)
  gradPlane(10, 8, [[0, '#4b3a2c'], [1, '#d5b98e']], 0, 2, -1, g);
  [[-2.3, 2.4, 0.8, 1.0], [2.0, 3.0, 0.7, 0.8]].forEach(([x, y, w, h]) => { box(w + 0.1, h + 0.1, 0.05, bas(0.4, 0.28, 0.16), x, y, -0.9, g); plane(w, h, bas(0.9, 0.85, 0.75), x, y, -0.85, g); });
  const face = new THREE.Group(); g.add(face); face.position.set(-0.2, 1.6, 0);
  const fc = sph(2.1, bas(0.95, 0.74, 0.6), 0, 0, 0, face); fc.scale.z = 0.05; const bn = sph(2.2, bas(0.75, 0.14, 0.12), 0, 0.55, 0.02, face, 1, 0.8); bn.scale.z = 0.05; sph(0.23, bas(0.9, 0.7, 0.56), 0, 2.15, 0.02, face);
  rod(face, -1.6, 0.95, 1.6, 1.1, 0.11, bas(0.55, 0.1, 0.1), 0.08);
  const eyeW = sph(0.5, bas(1.5, 1.5, 1.5), 0.55, 0.05, 0.3, face, 1.15, 0.8), pup = sph(0.22, bas(0.03, 0.03, 0.04), 0.6, 0.05, 0.36, face); sph(0.07, bas(2, 2, 2), 0.66, 0.1, 0.4, face);
  const mag = new THREE.Group(); mag.position.set(0.6, 0.05, 0.6); face.add(mag); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 10, 36), bas(0.65, 0.5, 0.3)); mag.add(ring); const lens = sph(0.84, bas(1.4, 1.5, 1.7, { transparent: true, opacity: 0.25 }), 0, 0, 0.0, mag); lens.scale.z = 0.01; rod(mag, 0.6, -0.6, 1.4, -1.5, 0.08, bas(0.4, 0.28, 0.16), 0);
  const needle = rod(face, -0.8, -0.9, 0.5, 0.0, 0.025, bas(2.1, 2.1, 2.3), 0.5), thread = rod(face, -1.6, -1.9, 0.4, -0.05, 0.016, bas(1.8, 0.6, 0.4), 0.5);
  const hand = sph(0.3, bas(0.95, 0.72, 0.58), -1.0, -1.0, 0.5, face, 1, 1);
  S.sew.upd = (u, t) => {
    const close = u < 1.35;
    face.visible = close; DADview.visible = false;
    // closeup animate
    const tr = 0.04 * Math.sin(t * 25) * (u < 0.9 ? 1 : 0.2), thr = eIO(rm(0.9, 1.15, u));
    seg(needle, -0.8 + tr, -0.9 + tr, 0, 0.55 + 0.02 * Math.sin(u * 5), -0.02 + tr, 0.5, 0.025);
    seg(thread, lerp(-1.6, -0.2, thr) + tr, lerp(-1.9, -0.7, thr), 0.5, lerp(0.15, 0.7, thr), lerp(-0.12, -0.15, thr), 0.5, 0.017);
    pup.position.x = 0.6 + 0.05 * Math.sin(u * 3); face.position.x = -0.2 + 0.05 * u; face.position.y = 1.6 + 0.03 * Math.sin(u * 2);
    // wide
    const wide = u >= 1.35; const X = 4.95;
    if (wide) { const P = idle(X, 0, 1, t); const sew = Math.sin(t * 9); P.hip = [X, 0.52]; P.lean = 0.45; P.tilt = -0.5; P.feet = [[X + 0.35, 0], [X + 0.15, 0]]; P.hands = [[X + 0.95, 1.03 + 0.03 * sew], [X + 0.85, 1.01 - 0.03 * sew]]; DAD.g.visible = true; DAD.place(P, S.sew.ox); }
    else DAD.g.visible = false;
    tieG.visible = true; tieG.position.set(5.92 + 0.0, 1.05, 0.2); tieG.rotation.z = 0.05 * Math.sin(t * 9);
    clk.visible = true;
    S.sew.fade = wide ? 1 : 0;
  };
  const DADview = new THREE.Group();
  S.sew.cam = (u) => u < 1.35 ? [0.0, 1.5, 1.0 + 0.04 * u] : [5.3, 1.1, 1.35 + 0.03 * (u - 1.35)];
}

// ================================================================== S4 — night bakery
{
  const g = S.bake.g;
  const tile = tex(128, 128, (c) => { c.fillStyle = '#e8d6b4'; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(80,50,20,.35)'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.moveTo(0, i * 32); c.lineTo(128, i * 32); c.stroke(); } });
  plane(11, 5, bas(0.62, 0.45, 0.32, { map: rep(tile, 11, 5) }), 0.5, 2.5, -1, g); plane(11, 5, new THREE.MeshBasicMaterial({ color: 0x1a0c04, transparent: true, opacity: 0.35 }), 0.5, 2.5, -0.95, g);
  box(11, 0.12, 1.2, bas(0.22, 0.14, 0.1), 0.5, -0.06, -0.2, g); plane(11, 1.5, bas(0.12, 0.08, 0.06), 0.5, -0.8, -0.4, g);
  // shelves with loaves
  for (let r = 0; r < 3; r++) { box(4.2, 0.06, 0.4, bas(0.4, 0.26, 0.14), -0.6, 1.1 + r * 0.7, -0.7, g); for (let i = 0; i < 10; i++) sph(0.16, bas(1.15 - 0.2 * rnd(i + r), 0.78 - 0.15 * rnd(i + 2), 0.35), -2.4 + i * 0.4 + rnd(i * 3 + r) * 0.05, 1.28 + r * 0.7, -0.65, g, 1.3, 0.75); }
  // oven (right)
  box(2.0, 2.0, 0.8, bas(0.12, 0.12, 0.14), 3.3, 1.0, -0.5, g); box(1.3, 0.75, 0.05, bas(0.04, 0.04, 0.05), 3.3, 1.05, -0.08, g); const fire = plane(1.2, 0.62, bas(2.4, 1.1, 0.3), 3.3, 1.03, -0.04, g); glowPlane(4.2, 3.0, [1.2, 0.5, 0.15], 0.34, 3.0, 1.0, 0.0, g); cone(g, 3.3, 1.1, 2.0, 0, 0.8, 2.6, [1.0, 0.5, 0.2], 0.25, 0.0);
  // clock
  const ck = new THREE.Group(); ck.position.set(-1.8, 3.4, -0.85); g.add(ck); sph(0.5, bas(0.08, 0.06, 0.05), 0, 0, 0, ck); sph(0.45, bas(1.5, 1.45, 1.3), 0, 0, 0.02, ck); const mh = box(0.04, 0.34, 0.02, bas(0.05, 0.05, 0.05), 0, 0, 0.1, ck), hh = box(0.05, 0.22, 0.02, bas(0.05, 0.05, 0.05), 0, 0, 0.1, ck); mh.geometry.translate(0, 0.17, 0); hh.geometry.translate(0, 0.11, 0);
  // cork board with flyer
  box(1.0, 0.8, 0.05, bas(0.6, 0.4, 0.22), -1.1, 2.4, -0.8, g); const fly = plane(0.45, 0.6, bas(1, 1, 1, { map: tex(128, 160, (c) => { c.fillStyle = '#f6f2e8'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#6a2f2f'; c.font = '700 20px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('VIOLIN', 64, 34); c.fillText('RECITAL', 64, 58); c.fillStyle = '#c0392b'; c.font = '700 46px "Barlow Condensed"'; c.fillText('7 PM', 64, 112); }) }), -1.1, 2.4, -0.75, g);
  // prep table + trays
  box(2.2, 0.1, 0.8, bas(0.5, 0.5, 0.52), -0.3, 0.95, -0.2, g); [-0.8, 0.8].forEach(x => box(0.08, 0.9, 0.7, bas(0.4, 0.4, 0.42), -0.3 + x, 0.46, -0.2, g));
  const trays = []; for (let i = 0; i < 4; i++) { const tr = new THREE.Group(); box(0.7, 0.04, 0.4, bas(0.6, 0.6, 0.64), 0, 0, 0, tr); for (let j = 0; j < 3; j++) sph(0.1, bas(1.2, 0.8, 0.38), -0.2 + j * 0.2, 0.08, 0, tr, 1.3, 0.8); g.add(tr); trays.push(tr); }
  // exit door
  box(1.0, 2.3, 0.1, bas(0.03, 0.03, 0.05), 5.2, 1.15, -0.8, g); plane(0.7, 0.18, bas(1, 1, 1, { map: txtTex('EXIT', '#fff', '#12803a', 128, 40, 30) }), 5.2, 2.5, -0.7, g);
  S.bake.upd = (u, t) => {
    const lap = (u * 0.5), cyc = 1.6; let x, hold = 1; const ph = (u % cyc) / cyc; let Pd;
    const leave = rm(2.75, 3.6, u), look = bump(1.35, 2.5, u);
    if (u < 2.4) { x = lerp(-0.2, 1.6, eIO(Math.abs(((u / 1.8) % 2) - 1))); const dirR = (Math.floor(u / 1.8) % 2) === 0; Pd = walkP(x, t, 0, 1.0, 1, { swing: 0 }); Pd.hands = [[x + 0.45, 1.05], [x + 0.4, 1.0]]; Pd.lean = 0.04; Pd.tilt = 0.0; }
    else if (u < 2.75) { x = 0.9; Pd = idle(x, 0, 1, t); Pd.hands = [[x + 0.3, 1.2], [x + 0.25, 1.15]]; }
    else { x = lerp(0.9, 5.4, eIO(leave)); Pd = runP(x, t, 0, 4.0, 1); }
    // facing: dad faces right when going to oven, left when going back (mirror)
    let flip = false; if (u < 2.4) { const c = Math.floor(u / 1.8) % 2; flip = c === 1; }
    // look at flyer
    if (u >= 1.35 && u < 2.75) { const w = look; flip = true; Pd = idle(1.3, 0, 1, t); x = 1.3; Pd.tilt = 0.25 * w; Pd.hands = [[x - 0.25, 0.9], [x - 0.3, 0.85]]; }
    // trays carried
    trays.forEach((tr, i) => { if (u < 2.4) { const c = Math.floor(u / 1.8) % 2; tr.visible = true; if (i === 0 || i === 1) tr.position.set(Pd.hip[0] + (flip ? -0.5 : 0.5), 1.0 + 0.06 * i, 0.5); else tr.position.set(-0.3 - 0.8 + i * 0.55 - 1.0, 1.05, 0.0); } else if (u < 2.75) { tr.visible = i > 1; if (i > 1) tr.position.set(-0.3 - 0.8 + i * 0.55 - 1.0, 1.05, 0.0); if (i < 2) tr.position.set(0, 0, 0); } else { tr.visible = i > 1; if (i > 1) tr.position.set(-0.3 - 0.8 + i * 0.55 - 1.0, 1.05, 0.0); } });
    // dropped trays
    if (u >= 2.4 && u < 2.9) { const dd = u - 2.4; for (let i = 0; i < 2; i++) { trays[i].visible = true; trays[i].position.set(1.5 + i * 0.1, Math.max(0.04, 1.0 - 4.9 * dd * dd), 0.5); trays[i].rotation.z = dd * (i ? -3 : 3); } } else if (u >= 2.9) { for (let i = 0; i < 2; i++) { trays[i].visible = true; trays[i].position.set(1.5 + i * 0.12, 0.04, 0.5); trays[i].rotation.z = i ? -0.4 : 0.3; } }
    if (u < 2.4) { trays[0].rotation.z = 0; trays[1].rotation.z = 0; }
    DAD.g.visible = true; DAD.place(Pd, S.bake.ox, flip);
    fly.visible = u < 2.55 || true; fly.position.set(lerp(-1.1, 0.0, 0), 2.4, -0.75); if (u > 2.6) { fly.position.set(Pd.hip[0] + 0.3, 1.0, 0.5); fly.rotation.z = 0.4; fly.scale.setScalar(0.7); }
    // boss
    const Pb = idle(2.4, 0, 1.06, t); Pb.hands = [[2.4 + 0.35, 0.95], [2.4 + 0.3, 0.9]]; Pb.hands = u > 2.7 ? [[2.4 + 0.5 + 0.1 * Math.sin(t * 10), 1.1], [2.4 + 0.2, 0.9]] : [[2.4 + 0.25, 0.85], [2.4 + 0.15, 0.83]]; Pb.tilt = 0; BOSS.g.visible = true; BOSS.place(Pb, S.bake.ox, true);
    mh.rotation.z = -u * 4.0; hh.rotation.z = -u * 0.33 - 1.5;
    fire.material.color.setRGB(2.0 + 0.5 * Math.sin(t * 17), 0.9 + 0.2 * Math.sin(t * 13), 0.25);
  };
  S.bake.cam = (u) => [0.9 + 0.5 * eIO(rm(2.7, 3.6, u)), 1.45, 1.1 + 0.05 * u];
}

// ================================================================== S5 — snow run + hall window
{
  const g = S.run.g, L = [];
  gradPlane(40, 14, [[0, '#03040c'], [0.6, '#101a3a'], [1, '#2a3a66']], 8, 3, -4, g);
  const layer = (f, y, hs, col, seed, wcol) => { const lg = new THREE.Group(); g.add(lg); lg.userData.f = f; for (let i = -6; i < 40; i++) { const w = 1.3 + rnd(i + seed) * 1.2, h = hs * (0.6 + rnd(i * 3 + seed) * 0.9), x = i * 1.7; box(w, h, 0.05, bas(...col), x, y + h / 2, 0, lg); for (let yy = y + 0.5; yy < y + h - 0.2; yy += 0.5) for (let xx = x - w / 2 + 0.2; xx < x + w / 2 - 0.1; xx += 0.42) if (rnd(xx * 7 + yy * 3 + seed) > 0.55) plane(0.16, 0.22, bas(...wcol), xx, yy, 0.03, lg); } L.push(lg); return lg; };
  layer(0.35, 0.5, 5.0, [0.03, 0.05, 0.1], 3, [0.9, 0.75, 0.4]); layer(0.7, 0.2, 3.4, [0.05, 0.07, 0.14], 9, [1.4, 1.1, 0.55]);
  plane(40, 3, bas(0.035, 0.045, 0.09), 8, -1.5, 0.1, g); plane(40, 0.14, bas(0.14, 0.18, 0.3), 8, 0.0, 0.12, g);
  for (let i = 0; i < 9; i++) { const x = 0.5 + i * 2.6; rod(g, x, 0, x, 2.7, 0.035, bas(0.08, 0.09, 0.12), 0.1); box(0.45, 0.07, 0.07, bas(0.08, 0.09, 0.12), x + 0.2, 2.72, 0.1, g); sph(0.1, bas(2.4, 2.0, 1.2), x + 0.35, 2.66, 0.1, g, 1.4, 0.7); cone(g, x + 0.35, 2.62, x + 0.35, 0, 0.2, 1.9, [1.0, 0.82, 0.5], 0.3, 0.05); plane(0.3, 1.6, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.9, 0.5), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), x + 0.35, -0.9, 0.12, g); }
  // hall exterior
  const HX = 8.0; box(4.5, 3.6, 0.12, bas(0.18, 0.09, 0.08), HX + 0.6, 1.8, -0.2, g); const brick = tex(64, 64, (c) => { c.fillStyle = '#1b0f0e'; c.fillRect(0, 0, 64, 64); for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { c.fillStyle = `rgb(${95 + rnd(r * 3 + q) * 30},${50},${44})`; c.fillRect(q * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 14); } });
  plane(4.5, 3.6, bas(0.8, 0.8, 0.8, { map: rep(brick, 9, 7) }), HX + 0.6, 1.8, -0.13, g);
  box(1.8, 1.7, 0.1, bas(0.14, 0.1, 0.08), HX + 0.8, 1.95, -0.05, g); const inner = new THREE.Group(); g.add(inner); plane(1.6, 1.5, bas(2.0, 1.55, 0.95), HX + 0.8, 1.95, 0.0, inner); plane(1.6, 0.5, bas(0.5, 0.2, 0.15), HX + 0.8, 1.5, 0.02, inner); box(1.6, 0.14, 0.04, bas(0.5, 0.35, 0.2), HX + 0.8, 1.27, 0.03, inner);
  const mini = new Fig({ k: 0.32, shirt: [0.5, 0.38, 0.95], pants: [0.1, 0.1, 0.16] }); mini.g.visible = false;
  [[-0.2, 0], [0.22, 0]].forEach(([dx]) => { }); box(0.05, 1.7, 0.06, bas(0.1, 0.07, 0.06), HX + 0.8, 1.95, 0.06, g); box(1.8, 0.05, 0.06, bas(0.1, 0.07, 0.06), HX + 0.8, 1.95, 0.06, g);
  const win = new THREE.Group(); g.add(win); for (let i = 0; i < 20; i++) { const s = sph(0.02, bas(2, 2, 2), HX - 0.3 + rnd(i) * 2.5, 0.2 + rnd(i + 4) * 3.1, 0.3, win); }
  const doorSign = plane(0.62, 0.8, bas(1, 1, 1, { map: tex(128, 160, (c) => { c.fillStyle = '#f2f2ec'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#c52b2b'; c.font = '700 36px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('DOORS', 64, 36); c.fillText('CLOSED', 64, 70); c.strokeStyle = '#c52b2b'; c.lineWidth = 8; c.beginPath(); c.arc(64, 118, 28, 0, 7); c.moveTo(44, 138); c.lineTo(84, 98); c.stroke(); }) }), HX - 0.9, 1.4, 0.05, g);
  box(0.9, 2.2, 0.08, bas(0.22, 0.12, 0.1), HX - 0.35, 1.1, 0.02, g);
  S.run.upd = (u, t) => {
    const cx = camX(u); L.forEach(l => { l.position.x = cx * (1 - l.userData.f); });
    let P;
    const xr = lerp(-1.2, 6.9, eIO(rm(0, 2.0, u) ** 0.7)), arr = rm(1.9, 2.45, u);
    if (u < 2.1) P = runP(xr, t, 0, 4.2, 1); else { P = idle(6.9, 0, 1, t); const cheer = u > 2.3 ? 1 : 0; P.lean = 0.3 + 0.0; P.tilt = -0.1; const pump = 0.12 * Math.sin(t * 10) * cheer; P.hands = [[7.3, lerp(1.1, 1.5 + pump, cheer)], [7.25, lerp(1.05, 1.35 - pump, cheer)]]; if (u < 2.3) P = lerpP(runP(6.9, t, 0, 1.0, 1), P, eIO(rm(2.1, 2.3, u))); P.feet = [[7.05, 0], [6.7, 0]]; if (cheer && u > 2.6) { const hop = Math.abs(Math.sin(t * 7)) * 0.07; P.hip[1] += hop; } }
    DAD.g.visible = true; DAD.place(P, S.run.ox);
    // the boy inside the window
    mini.g.visible = true; const bx = HX + 0.55, by = 1.45; const Pm = idle(bx, by - 0.0, 0.32, t); Pm.hands = [[bx + 0.1, by + 0.3], [bx + 0.0 + 0.04 * Math.sin(t * 7), by + 0.27]]; mini.place(Pm, S.run.ox);
  };
  const camX = u => lerp(-0.3, 6.6, eIO(rm(0, 2.0, u) ** 0.7));
  S.run.cam = (u) => { const a = eIO(rm(2.0, 2.8, u)); return [lerp(camX(u) + 0.9, 7.3, a), lerp(1.3, 1.65, a), lerp(1.05, 1.5, a)]; };
  S.run.snowOn = true;
}

// ================================================================== S6 — montage (fence game / window cake / bench gift)
{
  const g = S.mont.g, A = new THREE.Group(), B = new THREE.Group(), C = new THREE.Group(); g.add(A, B, C);
  // A: fence + field
  gradPlane(14, 8, [[0, '#050a1c'], [1, '#2a3f78']], 0, 2.5, -3, A); plane(14, 2, bas(0.5, 0.58, 0.72), 0, -0.2, -2.9, A); plane(14, 1.2, bas(0.18, 0.28, 0.36), 0, 0.5, -2.8, A);
  for (let i = 0; i < 6; i++) sph(0.3, bas(1.4, 1.5, 1.8), -4 + i * 1.8, 3.6, -2.7, A, 1, 0.5);
  [-3, 3].forEach(x => { box(0.05, 0.8, 0.05, bas(1.2, 1.2, 1.2), x, 0.6, -2.5, A); box(0.05, 0.05, 0.9, bas(1.2, 1.2, 1.2), x, 1.0, -2.5, A); box(0.7, 0.05, 0.05, bas(1.2, 1.2, 1.2), x, 1.0, -2.5, A); });
  const kids = []; for (let i = 0; i < 6; i++) { const f = new Fig({ k: 0.32, shirt: i % 2 ? [0.7, 0.2, 0.2] : [0.2, 0.4, 0.8], pants: [0.1, 0.1, 0.14] }); kids.push(f); f.g.visible = false; }
  const ball = sph(0.06, bas(1.8, 1.8, 1.8), 0, 0, 0.1, A);
  const fenceT = tex(128, 128, (c) => { c.strokeStyle = 'rgba(210,225,255,.9)'; c.lineWidth = 3; for (let i = -2; i < 6; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 128, 128); c.moveTo(i * 32 + 128, 0); c.lineTo(i * 32, 128); c.stroke(); } });
  const fenceM = bas(0.7, 0.8, 1.1, { map: rep(fenceT, 9, 3), transparent: true }); const fn = plane(9, 3, fenceM, 0, 1.5, 0.5, A); box(0.08, 3.2, 0.08, bas(0.4, 0.45, 0.55), -2.4, 1.6, 0.52, A); box(0.08, 3.2, 0.08, bas(0.4, 0.45, 0.55), 2.4, 1.6, 0.52, A); box(9, 0.08, 0.08, bas(0.4, 0.45, 0.55), 0, 3.0, 0.52, A);
  cone(A, 3.8, 5.5, 2.5, 0, 0.5, 3.8, [0.8, 0.9, 1.2], 0.25, -1.5);
  // B: window with cake
  plane(10, 7, bas(0.03, 0.04, 0.08), 0, 2.5, -1, B); plane(10, 7, bas(0.28, 0.16, 0.14, { map: rep(tex(64, 64, (c) => { c.fillStyle = '#2a1512'; c.fillRect(0, 0, 64, 64); for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { c.fillStyle = `rgb(${90 + rnd(r * 3 + q) * 30},${48},${42})`; c.fillRect(q * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 14); } }), 12, 9) }), 0, 2.5, -0.9, B);
  box(2.8, 2.2, 0.12, bas(0.12, 0.08, 0.06), -0.2, 1.8, -0.8, B); plane(2.5, 1.9, bas(2.0, 1.5, 0.9), -0.2, 1.8, -0.72, B); plane(2.5, 0.7, bas(0.7, 0.35, 0.2), -0.2, 1.2, -0.7, B); box(1.1, 0.4, 0.1, bas(0.5, 0.33, 0.2), -0.2, 1.15, -0.65, B);
  sph(0.22, bas(2.0, 1.7, 1.7), -0.2, 1.5, -0.6, B, 1.4, 0.7); const flame = sph(0.04, bas(3, 2, 0.5), -0.2, 1.74, -0.58, B, 0.8, 1.6); glowPlane(1.4, 1.4, [1.0, 0.7, 0.3], 0.4, -0.2, 1.7, -0.5, B);
  const bday = new Fig({ k: 0.5, shirt: [0.5, 0.38, 0.95], pants: [0.1, 0.1, 0.16] }), mom = new Fig({ k: 0.8, shirt: [0.9, 0.35, 0.5], pants: [0.2, 0.15, 0.2] }); bday.g.visible = mom.g.visible = false;
  box(0.05, 2.0, 0.05, bas(0.12, 0.08, 0.06), -0.2, 1.8, -0.55, B); box(2.6, 0.05, 0.05, bas(0.12, 0.08, 0.06), -0.2, 1.8, -0.55, B);
  const gift = new THREE.Group(); box(0.28, 0.24, 0.24, bas(1.3, 0.3, 0.3), 0, 0, 0, gift); box(0.04, 0.26, 0.26, bas(1.4, 1.1, 0.3), 0, 0, 0, gift); gift.visible = false; B.add(gift);
  // C: bench + lamp
  gradPlane(12, 8, [[0, '#04060f'], [1, '#18244a']], 0, 2.5, -3, C); plane(12, 3, bas(0.04, 0.05, 0.09), 0, -1.2, -1, C); plane(12, 0.12, bas(0.12, 0.16, 0.28), 0, 0.0, -0.9, C);
  rod(C, -1.6, 0, -1.6, 3.4, 0.04, bas(0.08, 0.09, 0.12), -0.3); sph(0.12, bas(2.4, 2.0, 1.2), -1.4, 3.35, -0.3, C, 1.5, 0.7); cone(C, -1.4, 3.3, -0.4, 0, 0.3, 3.2, [1.0, 0.82, 0.5], 0.4, -0.2);
  box(2.3, 0.08, 0.5, bas(0.3, 0.2, 0.12), 0.1, 0.5, 0, C); [-0.9, 0.9].forEach(x => box(0.07, 0.5, 0.4, bas(0.12, 0.12, 0.14), 0.1 + x, 0.25, 0, C)); box(2.3, 0.07, 0.07, bas(0.3, 0.2, 0.12), 0.1, 1.0, -0.2, C); [-0.9, 0.9].forEach(x => box(0.05, 0.5, 0.05, bas(0.12, 0.12, 0.14), 0.1 + x, 0.75, -0.2, C));
  const gift2 = new THREE.Group(); box(0.4, 0.3, 0.3, bas(1.1, 0.85, 0.2), 0, 0, 0, gift2); box(0.05, 0.32, 0.32, bas(1.3, 0.25, 0.25), 0, 0, 0, gift2); box(0.42, 0.05, 0.32, bas(1.3, 0.25, 0.25), 0, 0.0, 0, gift2); C.add(gift2); const wrist = sph(0.04, bas(2, 2, 2), 0, 0, 0, C);
  S.mont.upd = (u, t) => {
    const seg_ = u < 1.15 ? 0 : u < 2.3 ? 1 : 2; A.visible = seg_ === 0; B.visible = seg_ === 1; C.visible = seg_ === 2;
    kids.forEach(k => k.g.visible = false); bday.g.visible = mom.g.visible = false; DAD.g.visible = true; ball.visible = false;
    if (seg_ === 0) {
      const ua = u, xs = -0.6;
      kids.forEach((k, i) => { const x = -3 + i * 1.1 + 0.4 * Math.sin(t * 2 + i), P = runP(x, t + i * 0.3, 0.35, 2.5, 0.32, { ph: i * 0.17 }); P.hip[1] = 0.35 + 0.82 * 0.32 + 0.01 * Math.abs(Math.sin(t * 8 + i)); k.g.visible = true; k.place(P, S.mont.ox, i % 2 === 0); });
      const goal = rm(0.5, 0.95, ua); ball.visible = true; ball.position.set(lerp(-1.5, 2.9, goal), 0.4 + 0.9 * Math.sin(Math.PI * goal), 0.1);
      const cheer = rm(0.7, 0.95, ua); const P = idle(-0.2, 0, 1, t); P.lean = 0.12; P.tilt = 0; const pump = 0.1 * Math.sin(t * 12) * cheer; P.hands = [[0.15, lerp(1.4, 2.2 + pump, cheer)], [0.1, lerp(1.35, 2.15 - pump, cheer)]]; P.hip[1] += 0.08 * Math.abs(Math.sin(t * 8)) * cheer; DAD.place(P, S.mont.ox);
      // gripping the fence early
    } else if (seg_ === 1) {
      const ub = u - 1.15; bday.g.visible = true; mom.g.visible = true; const Pb = idle(-0.6, 0.95, 0.5, t); Pb.hands = [[-0.4, 1.45], [-0.45, 1.4]]; bday.place(Pb, S.mont.ox, false); const Pm = idle(0.45, 0.95, 0.8, t); Pm.hands = [[0.3 + 0.05 * Math.sin(t * 6), 1.55], [0.2, 1.5]]; Pm.tilt = 0.1; mom.place(Pm, S.mont.ox, true);
      flame.visible = ub < 0.6; gift.visible = true; const P = idle(2.0, 0, 1, t); P.tilt = 0.0; P.hands = [[2.0 - 0.38, 0.75], [2.0 - 0.34, 0.72]]; DAD.place(P, S.mont.ox, true); gift.position.set(2.0 - 0.5, 0.82, 0.5);
    } else {
      gift.visible = false; const uc = u - 2.3, X = 0.2; const P = idle(X, 0, 1, t); P.hip = [X, 0.58]; P.lean = 0.35; P.tilt = -0.45; P.feet = [[X + 0.4, 0], [X + 0.2, 0]]; const wr = Math.sin(t * 6); P.hands = [[X + 0.8, 0.82 + 0.02 * wr], [X + 0.72, 0.8 - 0.02 * wr]]; const look = bump(0.6, 1.1, uc); P.tilt = lerp(-0.45, 0.1, look); DAD.place(P, S.mont.ox); gift2.position.set(X + 0.85, 0.72, 0.4); gift2.rotation.z = 0.05 * wr; wrist.visible = false;
    }
    gift2.visible = seg_ === 2;
  };
  S.mont.cam = (u) => u < 1.15 ? [0.2, 1.5, 1.15 + 0.05 * u] : u < 2.3 ? [0.5, 1.4, 1.3 + 0.04 * (u - 1.15)] : [0.5, 1.0, 1.3 + 0.04 * (u - 2.3)];
  S.mont.snowOn = true;
}

// ================================================================== S7 — last train
{
  const g = S.train.g;
  gradPlane(40, 12, [[0, '#04050c'], [1, '#162038']], 8, 3, -4, g);
  const farL = new THREE.Group(); g.add(farL); for (let i = -4; i < 30; i++) { const h = 1.5 + rnd(i) * 3; box(1.2, h, 0.05, bas(0.04, 0.05, 0.1), i * 1.5, h / 2, -3, farL); for (let y = 0.4; y < h; y += 0.5) if (rnd(i * 9 + y) > 0.6) plane(0.14, 0.2, bas(1.3, 1.0, 0.5), i * 1.5 + (rnd(y) - 0.5) * 0.6, y, -2.95, farL); }
  plane(40, 1.8, bas(0.045, 0.055, 0.1), 8, -0.85, -0.2, g); box(40, 0.4, 1.0, bas(0.14, 0.15, 0.2), 8, -0.2, 0.1, g); box(40, 0.05, 1.0, bas(1.4, 1.1, 0.2), 8, 0.0, 0.4, g);
  [0, 1].forEach(i => { box(40, 0.05, 0.04, bas(0.5, 0.5, 0.58), 8, -0.5 - i * 0.0, -0.6 + i * 0.5, g); }); for (let i = 0; i < 40; i++) box(0.12, 0.05, 0.9, bas(0.22, 0.16, 0.1), i - 6, -0.55, -0.3, g);
  // canopy + columns
  box(30, 0.3, 1.4, bas(0.06, 0.07, 0.11), 8, 4.1, 0, g); for (let i = 0; i < 8; i++) { const x = -1 + i * 4; box(0.2, 4.0, 0.2, bas(0.09, 0.1, 0.15), x, 2.0, 0.05, g); sph(0.12, bas(2.2, 2.0, 1.4), x + 0.5, 3.9, 0.1, g, 1.5, 0.6); cone(g, x + 0.5, 3.9, x + 0.5, 0.0, 0.3, 2.8, [1.0, 0.9, 0.65], 0.28, 0.0); }
  plane(1.2, 0.55, bas(1, 1, 1, { map: txtTex('LAST TRAIN 23:40', '#ffd24a', '#10131c', 256, 80, 34, '#ffd24a') }), 3.2, 3.3, 0.1, g);
  // train (moves)
  const train = new THREE.Group(); g.add(train); const N = 5; for (let i = 0; i < N; i++) { const cx = i * 4.2; box(4.0, 2.0, 0.1, bas(0.55, 0.12, 0.14), cx, 1.35, -0.4, train); box(4.0, 0.2, 0.12, bas(0.15, 0.15, 0.2), cx, 0.35, -0.38, train); box(4.0, 0.12, 0.12, bas(1.2, 0.9, 0.3), cx, 1.0, -0.33, train); for (let w = 0; w < 4; w++) { box(0.7, 0.7, 0.04, bas(2.0, 1.55, 0.95), cx - 1.4 + w * 0.95, 1.55, -0.33, train); const fp = new THREE.Group(); sph(0.12, bas(0.05, 0.05, 0.08), cx - 1.4 + w * 0.95, 1.5, -0.3, train); box(0.2, 0.28, 0.02, bas(0.05, 0.05, 0.08), cx - 1.4 + w * 0.95, 1.3, -0.3, train); } box(0.1, 0.4, 0.12, bas(0.1, 0.1, 0.12), cx + 2.1, 0.95, -0.35, train); for (const wx of [-1.4, 1.4]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16), bas(0.1, 0.1, 0.12)); wh.rotation.x = Math.PI / 2; wh.position.set(cx + wx, 0.1, -0.32); train.add(wh); } }
  const tail = glowPlane(0.8, 0.8, [3, 0.2, 0.15], 0.9, 0, 0.9, -0.2, g); train.userData.x0 = -16.0;
  S.train.upd = (u, t) => {
    const dep = Math.max(0, u - 0.9); const tx = -16 + 1.2 * 0 + 0.0 + 1.0 * (0.5 * 2.0 * dep * dep) * 2.2; train.position.x = tx - 0.0;
    // tail light follows last carriage rear (right end)
    tail.position.x = tx + (N - 1) * 4.2 + 2.1; 
    const P = u < 1.6 ? runP(lerp(-3.4, 3.4, eIO(rm(0, 1.6, u))), t, 0.05, 4.2, 1) : null; let Pd;
    if (u < 1.6) Pd = P; else { Pd = idle(3.4, 0.05, 1, t); const reach = bump(1.6, 2.1, u); Pd.hands = [[3.4 + 0.65 * reach + 0.2, 1.2 * reach + 0.5 * (1 - reach)], [3.4 + 0.55 * reach, 1.15 * reach + 0.5 * (1 - reach)]]; const stop = rm(1.6, 1.9, u), bend = bump(2.0, 2.9, u) * (u < 2.9 ? 1 : 0); Pd.lean = lerp(0.3, 0.05, rm(2.4, 3.1, u)) + 0.5 * eIO(rm(1.9, 2.2, u)) * (1 - eIO(rm(2.3, 2.8, u))); Pd.hip[1] = 0.05 + lerp(0.68, 0.82, rm(2.4, 3.1, u)); Pd.tilt = -0.2 + 0.4 * rm(2.5, 3.0, u); if (u > 2.0 && u < 2.8) { Pd.hands = [[3.4 + 0.3, 0.55], [3.4 + 0.25, 0.5]]; } Pd.feet = [[3.55, 0.05], [3.2, 0.05]]; if (u > 2.9) { const go = rm(2.9, 3.2, u); Pd = lerpP(Pd, runP(3.4 + 4 * (u - 2.9) * go, t, 0.05, 4.2, 1), go); } }
    DAD.g.visible = true; DAD.place(Pd, S.train.ox);
    farL.position.x = camX(u) * 0.55;
  };
  const camX = u => u < 1.6 ? lerp(-2.3, 4.0, eIO(rm(0, 1.6, u))) : (u < 2.9 ? 4.0 : 4.0 + 3.0 * eIO(rm(2.9, 3.2, u)));
  S.train.cam = (u) => [camX(u), 1.55, 1.1];
  S.train.snowOn = true;
}

// ================================================================== S8 — graduation night (empty tiers)
{
  const g = S.grad.g;
  gradPlane(18, 11, [[0, '#04050d'], [1, '#101936']], 4, 3, -3, g); plane(14, 2.4, bas(0.05, 0.07, 0.15), 5, 3.8, -2.5, g);
  for (let i = 0; i < 5; i++) plane(0.55, 0.9, bas(0.2, 0.3, 0.55), 3.4 + i * 1.7, 3.8, -2.4, g);
  const banner = plane(3.4, 0.6, bas(1, 1, 1, { map: txtTex('GRADUATION', '#e8f0ff', '#1d3a8a', 512, 96, 64, '#e8f0ff') }), 0.5, 4.2, -0.3, g); rod(g, -1.0, 4.5, -1.0, 6, 0.012, bas(0.1, 0.1, 0.1), -0.3); rod(g, 2.0, 4.5, 2.0, 6, 0.012, bas(0.1, 0.1, 0.1), -0.3);
  [-0.8, 0.0, 0.8, 1.6].forEach((x, i) => rod(g, x - 0.8, 4.1, x - 0.4 + 0.2 * rnd(i), 3.75, 0.02, bas(1.2, 0.8, 0.2), -0.25));
  const fl = rep(woodTex('#10131f', 'rgb(40,50,80)'), 4, 1); plane(14, 1.2, bas(0.8, 0.8, 0.9, { map: fl }), 3, -0.5, -0.4, g); box(14, 0.1, 1.4, bas(0.14, 0.16, 0.26), 3, -0.05, 0, g);
  const chair = (x, y, c, z = 0) => { box(0.46, 0.07, 0.5, bas(...c), x, y + 0.42, z, g); box(0.07, 0.6, 0.5, bas(...c), x + 0.25, y + 0.7, z, g); box(0.05, 0.4, 0.05, bas(...c), x - 0.18, y + 0.2, z + 0.2, g); };
  for (let r = 0; r < 9; r++) { const x = 2.4 + r * 1.05, y = r * 0.3; const c = [0.1 + 0.015 * r, 0.12 + 0.015 * r, 0.22 + 0.02 * r]; box(1.1, 0.05, 1.2, bas(0.04, 0.05, 0.1), x + 0.1, y - 0.05, -0.2, g); chair(x, y, c); if (r > 0) { chair(x + 0.3, y, c, -0.25); } }
  const sign = plane(0.62, 0.38, bas(1, 1, 1, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 128, 78, '#1d4fd8') }), 2.5, 0.88, 0.3, g); sign.rotation.z = -0.1;
  cone(g, 2.3, 5.2, 2.2, 0, 0.5, 2.6, [1.0, 0.95, 0.85], 0.4, 0.15); glowPlane(2.8, 0.7, [1.3, 1.2, 0.9], 0.6, 2.2, 0.02, 0.1, g); cone(g, 2.0, 5.2, 1.0, 0, 0.5, 2.0, [1.0, 0.95, 0.85], 0.12, 0.1);
  // stage left with lectern
  box(4, 0.7, 1.6, bas(0.14, 0.12, 0.18), -2.6, 0.35, -0.2, g); box(0.5, 1.1, 0.4, bas(0.2, 0.14, 0.1), -2.0, 1.25, -0.1, g);
  const paper = box(0.28, 0.2, 0.01, bas(1.4, 1.4, 1.35), 0, 0, 0.5, g);
  S.grad.upd = (u, t) => {
    const x = lerp(-0.8, 1.55, eIO(rm(0, 1.5, u))); let P;
    if (u < 1.5) P = walkP(x, t, 0, 1.0, 1, { fq: 1.2, lean: 0.12, tilt: -0.3, swing: 0.5 }); else { P = idle(x, 0, 1, t); const dr = rm(1.5, 1.9, u), kn = eIO(rm(2.0, 2.6, u)); P.lean = lerp(0.12, 0.5, kn); P.tilt = -0.4; P.hip[1] = lerp(0.82, 0.5, kn); P.feet = [[x + 0.3, 0], [x - 0.2, 0.0 + 0.0]]; P.hands = [[lerp(x + 0.05, x + 0.4, kn * 0.0 + 1) - 0.0, lerp(0.55, 0.9, kn)], [x + 0.35, lerp(0.5, 0.95, kn)]]; }
    DAD.g.visible = true; DAD.place(P, S.grad.ox);
    const dr = rm(1.55, 2.4, u); paper.visible = u > 1.5; paper.position.set(1.55 + 0.35 + 0.2 * dr, lerp(0.7, 0.07, eIn(dr)), 0.5); paper.rotation.z = 0.8 * dr;
    sign.position.set(2.5, 0.88, 0.3);
  };
  S.grad.cam = (u) => [lerp(1.0, 2.0, eIO(rm(0, 3.5, u))), lerp(1.4, 1.1, eIO(rm(0, 3.5, u))), lerp(1.1, 1.65, eIO(rm(0, 3.5, u)))];
}

// ================================================================== S9 — photo + reunion
{
  const g = S.photo.g;
  // wide group (reuse graduation set look): spotlight + chair
  const W1 = new THREE.Group(), W2 = new THREE.Group(), W3 = new THREE.Group(); g.add(W1, W2, W3);
  gradPlane(18, 11, [[0, '#04050d'], [1, '#101936']], 4, 3, -3, W1); plane(14, 2.4, bas(0.05, 0.07, 0.15), 5, 3.8, -2.5, W1);
  plane(3.4, 0.6, bas(1, 1, 1, { map: txtTex('GRADUATION', '#e8f0ff', '#1d3a8a', 512, 96, 64, '#e8f0ff') }), 0.5, 4.2, -0.3, W1);
  const fl = rep(woodTex('#10131f', 'rgb(40,50,80)'), 4, 1); plane(14, 1.2, bas(0.8, 0.8, 0.9, { map: fl }), 3, -0.5, -0.4, W1); box(14, 0.1, 1.4, bas(0.14, 0.16, 0.26), 3, -0.05, 0, W1);
  const chair = (x, y, c, z = 0) => { box(0.46, 0.07, 0.5, bas(...c), x, y + 0.42, z, W1); box(0.07, 0.6, 0.5, bas(...c), x + 0.25, y + 0.7, z, W1); box(0.05, 0.4, 0.05, bas(...c), x - 0.18, y + 0.2, z + 0.2, W1); };
  for (let r = 0; r < 9; r++) { const x = 2.4 + r * 1.05, y = r * 0.3, c = [0.1 + 0.015 * r, 0.12 + 0.015 * r, 0.22 + 0.02 * r]; box(1.1, 0.05, 1.2, bas(0.04, 0.05, 0.1), x + 0.1, y - 0.05, -0.2, W1); chair(x, y, c); if (r > 0) chair(x + 0.3, y, c, -0.25); }
  plane(0.62, 0.38, bas(1, 1, 1, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 128, 78, '#1d4fd8') }), 2.5, 0.88, 0.3, W1).rotation.z = -0.1;
  cone(W1, 2.3, 5.2, 2.2, 0, 0.5, 2.6, [1.0, 0.95, 0.85], 0.4, 0.15); glowPlane(2.8, 0.7, [1.3, 1.2, 0.9], 0.6, 2.2, 0.02, 0.1, W1);
  const paperF = box(0.28, 0.2, 0.01, bas(1.4, 1.4, 1.35), 1.95, 0.07, 0.5, W1); paperF.rotation.z = 0.8; const capF = box(0.3, 0.06, 0.2, bas(0.75, 0.15, 0.12), 1.7, 0.04, 0.5, W1);
  // photo closeup
  gradPlane(10, 12, [[0, '#101828'], [1, '#26324a']], 0, 2, -2, W2);
  const art = tex(512, 400, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1830'); gr.addColorStop(1, '#6b3d3a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#4a0f1a'; c.fillRect(0, 0, 90, h); c.fillRect(w - 90, 0, 90, h); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(255,240,200,.18)'; c.beginPath(); c.moveTo(130 + i * 80, 0); c.lineTo(100 + i * 80 + 30, h * 0.8); c.lineTo(170 + i * 80 + 30, h * 0.8); c.closePath(); c.fill(); } c.fillStyle = '#6b4a2e'; c.fillRect(0, h * 0.78, w, h * 0.22); c.fillStyle = '#5a3c88'; c.fillRect(220, h * 0.5, 14, h * 0.28); c.beginPath(); c.arc(227, h * 0.45, 14, 0, 7); c.fill(); c.fillStyle = '#d9a63c'; c.fillRect(222, h * 0.55, 10, 6); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(10,10,20,.9)'; c.beginPath(); c.arc(rnd(i) * w, h * 0.62 + rnd(i + 5) * h * 0.14, 12, 0, 7); c.fill(); } c.fillStyle = '#101424'; c.fillRect(w - 150, 40, 70, 90); c.fillStyle = '#ffd98a'; c.fillRect(w - 145, 45, 60, 80); c.fillStyle = '#1c2a18'; c.beginPath(); c.arc(w - 115, 80, 8, 0, 7); c.fill(); c.fillRect(w - 119, 88, 8, 28); c.strokeStyle = '#2f7bff'; c.lineWidth = 6; c.beginPath(); c.arc(w - 115, 85, 52, 0, 7); c.stroke(); c.fillStyle = '#2f7bff'; c.font = '700 40px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('DAD!', w - 115, 28); });
  const polar = new THREE.Group(); W2.add(polar); box(3.0, 3.5, 0.06, bas(1.25, 1.22, 1.15), 0, 1.9, 0, polar); plane(2.7, 2.1, bas(1, 1, 1, { map: art }), 0, 2.15, 0.04, polar); plane(2.4, 0.4, bas(1, 1, 1, { map: txtTex('violin recital \u2665 7 PM', '#4a5a7a', '#f1ede4', 512, 90, 40) }), 0, 0.5, 0.04, polar);
  [-1, 1].forEach(s => { sph(0.3, bas(1.3, 1.2, 1.1), s * 1.45, 0.9, 0.06, polar, 1, 1); rod(polar, s * 1.45, 0.9, s * 2.4, -0.4, 0.2, bas(0.2, 0.28, 0.6), 0.04); });
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 40), bas(0.2, 0.5, 2.2)); ringC.position.set(1.0, 2.55, 0.1); polar.add(ringC); ringC.visible = true;
  // window reveal (close up)
  gradPlane(10, 12, [[0, '#06080f'], [1, '#101a30']], 0, 2, -2, W3);
  const win = new THREE.Group(); win.position.set(0, 2.0, 0); W3.add(win); box(3.6, 4.0, 0.2, bas(0.2, 0.1, 0.08), 0, 0, -0.1, win); plane(3.2, 3.6, bas(1.05, 0.8, 0.5), 0, 0, 0.02, win); plane(3.2, 1.5, bas(0.5, 0.2, 0.14), 0, -1.0, 0.03, win);
  const mdad = new Fig({ k: 1.35, shirt: [0.2, 0.55, 0.36], pants: [0.14, 0.15, 0.2], acc: { beanie: [0.75, 0.15, 0.12], pom: [1.2, 1.1, 1.0], scarf: [1.3, 0.95, 0.2] } }); mdad.g.visible = false;
  box(0.1, 3.6, 0.08, bas(0.18, 0.1, 0.08), 0, 2.0, 0.3, W3); box(3.2, 0.1, 0.08, bas(0.18, 0.1, 0.08), 0, 2.4, 0.3, W3);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.06, 10, 60), bas(0.2, 0.5, 2.2)); ring2.position.set(0, 2.0, 0.6); W3.add(ring2);
  S.photo.upd = (u, t) => {
    W1.visible = u < 1.6 || u >= 4.2; W2.visible = u >= 1.6 && u < 3.0; W3.visible = u >= 3.0 && u < 4.2;
    GRAD.g.visible = DAD.g.visible = false; mdad.g.visible = false;
    if (W1.visible) {
      // son (grad) enters, dad kneels -> stands -> hug at 4.2+
      const reunite = u >= 4.2 ? eIO(rm(4.3, 5.0, u)) : 0;
      let Pd, Pg;
      if (u < 1.6) { const kn = 1 - eIO(rm(0.5, 1.2, u)); Pd = idle(1.55, 0, 1, t); Pd.hip[1] = lerp(0.82, 0.5, kn); Pd.lean = lerp(0.04, 0.5, kn); Pd.tilt = -0.4 * kn; Pd.feet = [[1.85, 0], [1.35, 0]]; Pd.hands = [[1.95, lerp(0.6, 0.9, kn)], [1.9, lerp(0.55, 0.95, kn)]]; const xg = lerp(5.5, 3.05, eIO(rm(0, 1.4, u))); Pg = u < 1.4 ? walkP(xg, t, 0, 1.6, 1.04, { lean: 0.05 }) : idle(xg, 0, 1.04, t); Pg.hands = [[xg - 0.3, 0.95], [xg - 0.25, 0.9]]; }
      else { const a = rm(4.2, 5.2, u), hug = eIO(rm(4.4, 5.0, u)); const xd = 1.55 + 0.35 * eIO(rm(4.2, 4.8, u)), xg = 3.05 - 0.1 * eIO(rm(4.2, 4.8, u)); Pd = idle(xd, 0, 1, t); Pd.lean = 0.12 * hug; Pd.hands = [[lerp(xd + 0.05, xg + 0.3, hug), lerp(0.55, 0.95, hug)], [lerp(xd - 0.02, xg + 0.35, hug), lerp(0.5, 0.85, hug)]]; Pd.feet = [[xd + 0.2, 0], [xd - 0.2, 0]]; Pg = idle(xg, 0, 1.04, t); Pg.lean = 0.1 * hug; Pg.hands = [[lerp(xg - 0.3, xd - 0.15, hug), lerp(0.9, 0.9, hug)], [lerp(xg - 0.25, xd - 0.1, hug), 0.8]]; Pg.feet = [[xg + 0.2, 0], [xg - 0.15, 0]]; Pd.hip[1] = 0.82; }
      DAD.g.visible = true; DAD.place(Pd, S.photo.ox); GRAD.g.visible = true; GRAD.place(Pg, S.photo.ox, true);
      const gap = u < 1.6 ? 1 : 0; paperF.visible = u < 1.6; capF.visible = u < 1.6 || true;
    }
    if (W2.visible) { const a = rm(1.6, 2.2, u); polar.position.set(0, lerp(-3, -0.2, eOut(a)), 0); polar.rotation.z = 0.04 * Math.sin(t * 1.5); ringC.material.color.setRGB(0.2, 0.5, 1.6 + 0.8 * Math.sin(t * 8)); }
    if (W3.visible) { const p = { hip: [0, 0.0], lean: 0, tilt: 0, feet: [], hands: [] }; const Pm = idle(0, 0, 1.35, t); const pump = 0.14 * Math.sin(t * 10); Pm.hip = [0, 0.9]; Pm.lean = 0.08; Pm.tilt = 0.05; Pm.hands = [[0.7, 1.9 + pump], [0.6, 1.75 - pump]]; Pm.feet = [[0.3, 0.0], [-0.2, 0.0]]; mdad.g.visible = true; mdad.place(Pm, S.photo.ox); mdad.g.position.y = 0.2; for (let i = 0; i < 40; i++) fx.add(S.photo.ox + (rnd(i) - 0.5) * 6, ((t * 1.2 + rnd(i + 3) * 8) % 8) - 1, 0.04, [1, 1, 1], 0.5); }
  };
  S.photo.cam = (u) => { if (u < 1.6) return [2.2 + 0.1 * u, 1.45, 1.25]; if (u < 3.0) return [0, 1.6, 0.95 + 0.04 * (u - 1.6)]; if (u < 4.2) return [0, 2.0, 1.0 + 0.04 * (u - 3.0)]; return [2.3, 1.35, 1.25 + 0.05 * (u - 4.2)]; };
}

// ================================================================== engine
const SUBS = [[0.3, 2.5, "DAD SAID HE'D COME."], [3.4, 4.9, "HE'S LATE AGAIN."], [6.4, 8.0, "YOU'RE NEVER THERE!"], [13.4, 15.4, 'I PROMISED HIM.'], [18.4, 19.9, "THAT'S MY BOY."], [24.6, 26.1, 'NOT TODAY.'], [28.0, 29.8, "I'M LATE AGAIN."], [33.2, 35.5, 'YOU WERE ALWAYS THERE.']];
window.EVENTS = { scenes: SCENES.map(s => ({ id: s.id, t0: s.t0, t1: s.t1 })), subs: SUBS };
const els = { fl: document.getElementById('fl'), blk: document.getElementById('blk'), sub: document.getElementById('sub'), subt: document.getElementById('subt'), stage: document.getElementById('stage') };
let lastScene = null;
function frame(t) {
  const sc = SCENES.find(s => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1], u = t - sc.t0;
  for (const s of SCENES) s.g.visible = s === sc; FIGS.forEach(f => f.g.visible = false);
  sc.shake = 0; if (sc.upd) sc.upd(u, t);
  const [cx, cy, z] = sc.cam(u); camera.zoom = z; camera.updateProjectionMatrix(); camera.position.set(cx + sc.ox + (sc.shake || 0), cy + (sc.shake || 0) * 0.7, 20); camera.updateMatrixWorld();
  // particles
  snow.begin(); if (sc.snowOn) for (let i = 0; i < 150; i++) { const w = VW / z + 1, x = cx + sc.ox + ((rnd(i) * w * 1.4 + t * (0.5 + rnd(i + 2)) * -0.0 + t * (-0.3 - 0.4 * rnd(i + 5)) * -1) % w) - w / 2 + 0.0, y = ((cy + VH / (2 * z) + 0.4) - ((rnd(i + 7) * 8 + t * (0.9 + 0.8 * rnd(i + 1))) % (VH / z + 0.8))); snow.add(x, y, 0.025 + 0.03 * rnd(i + 3), [1.4, 1.5, 1.8], 0.55 + 0.3 * rnd(i + 9)); } snow.end();
  fx.begin(); if (sc.id === 'hall' || sc.id === 'grad') for (let i = 0; i < 40; i++) fx.add(sc.ox + 1.5 + (rnd(i) * 7), 0.5 + ((t * 0.05 + rnd(i + 3)) % 1) * 4, 0.025 + 0.03 * rnd(i + 5), [1, 0.95, 0.8], 0.25 + 0.25 * Math.abs(Math.sin(t * 0.9 + i))); if (sc.id === 'photo' && u > 4.4) for (let i = 0; i < 30; i++) fx.add(sc.ox + 2.2 + (rnd(i) - 0.5) * 1.6, 0.2 + ((t * 0.3 + rnd(i + 2)) % 1) * 1.4, 0.04, [2, 1.8, 1.3], 0.7 * (1 - ((t * 0.3 + rnd(i + 2)) % 1))); if (sc.id === 'mont' && u < 1.15 && u > 0.7) for (let i = 0; i < 12; i++) fx.add(sc.ox + 2.9 + (rnd(i) - 0.5) * 0.6, 0.8 + rnd(i + 4) * 0.5, 0.05, [2, 2, 2], 0.8 * (1 - (u - 0.7) / 0.45)); fx.end();
}
function overlay(t) {
  let a = 0, txt = ''; for (const [s, e, tx] of SUBS) if (t >= s && t < e) { a = clamp((t - s) / 0.15) * clamp((e - t) / 0.2); txt = tx; }
  els.sub.style.opacity = a; if (txt) els.subt.textContent = txt;
  // scene-change fades
  let b = 0, w = 0; for (const s of SCENES) { if (s.t0 === 0) continue; const d = t - s.t0; if (d > -0.12 && d < 0.16) { const k = 1 - Math.abs(d - 0.02) / 0.14; if (['bake', 'run', 'photo'].includes(s.id) && false) w = Math.max(w, k); else b = Math.max(b, clamp(k)); } }
  if (t > 12.5 && t < 13.0 && false) w = 0.5; els.blk.style.opacity = clamp(b * 0.9); els.fl.style.opacity = w;
  // white flash on selected cuts
  for (const tc of [16.2, 30.8, 20.2]) { const d = t - tc; if (d > -0.05 && d < 0.3) els.fl.style.opacity = clamp(0.8 * (1 - Math.abs(d - 0.05) / 0.25)); }
  els.stage.style.opacity = clamp((DUR - t) / 0.8) * clamp(t / 0.1 + 0.2);
}
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const K = 3, acc = document.getElementById('acc'), g2 = acc.getContext('2d'), gl = document.getElementById('gl');
  for (let k = 0; k < K; k++) { const ts = Math.min(DUR - 0.001, Math.max(0, (n + (k - 1) * 0.25) / FPS)); frame(ts); composer.render(); g2.globalAlpha = 1 / (k + 1); g2.drawImage(gl, 0, 0); }
  overlay(n / FPS);
};
window.setFrame(0); window.READY = true;

