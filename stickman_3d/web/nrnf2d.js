// NO RISK, NO FREEDOM — 45 s, true 2D canvas. Same story as the reference (employees -> management -> CEO, one worker quits the wheel,
// walks through the RISK door, crosses the dark alone, touches the switch, climbs to the light). New visual world: tower cutaway.
const W = 1080, H = 1920, FPS = 60, DUR = 50;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rm = (a, b, x) => clamp((x - a) / (b - a));
const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const eIn = t => { t = clamp(t); return t * t * t; };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const bump = (a, b, x) => Math.sin(Math.PI * rm(a, b, x));
const mixa = (a, b, w) => (typeof a === 'number') ? lerp(a, b, w) : a.map((v, i) => mixa(v, b[i], w));

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const off = document.createElement('canvas'); off.width = W; off.height = H; const g = off.getContext('2d');
await document.fonts.load('40px Anton'); await document.fonts.load('700 40px "Barlow Condensed"');

// ------------------------------------------------------------------ camera / layers
const CAM = { x: 0, y: 0, s: 300 };
function setLayer(f = 1, hor = 3.4) { g.setTransform(CAM.s * f, 0, 0, -CAM.s * f, 540 - CAM.s * f * CAM.x, 960 - CAM.s * (hor * (1 - f) - CAM.y)); }
const visX = (f) => [CAM.x - 540 / (CAM.s * f) - 1, CAM.x + 540 / (CAM.s * f) + 1];
const visY = (f, hor) => { const lo = (CAM.y - 960 / CAM.s - hor * (1 - f)) / f + 0, hi = (CAM.y + 960 / CAM.s - hor * (1 - f)) / f; return [lo - 1, hi + 1]; };
const rgb = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const dim = (c, f) => c.map(v => v * f);
function R(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
function circ(x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function rrect(x, y, w, h, r, col) { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function lin(ax, ay, bx, by, w, col) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
const sprites = {};
function glowSprite(c) { const key = c.join(','); if (sprites[key]) return sprites[key]; const k = document.createElement('canvas'); k.width = k.height = 128; const q = k.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},1)`); gr.addColorStop(0.3, `rgba(${c[0]},${c[1]},${c[2]},.38)`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return sprites[key] = k; }
function glow(x, y, r, c, a = 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite(c), x - r, y - r, 2 * r, 2 * r); g.restore(); }
function txt(str, x, y, size, col, gl) { g.save(); g.translate(x, y); g.scale(size / 100, -size / 100); g.font = '100px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (gl) { g.shadowColor = gl; g.shadowBlur = 40; } g.fillStyle = col; g.fillText(str, 0, 0); g.restore(); }
const GOLD = [255, 190, 70], RED = [255, 40, 50], BG = [5, 5, 8];

// ------------------------------------------------------------------ 2D stick figure (profile, faces +x, local metres, origin at feet)
// CHARACTER LOCK (matches the reference video): big glossy sphere head, thick tubular limbs with a glossy gradient and bold black outline,
// capsule torso, pill-shaped white shoes, no V-torso, no hands. Workers = dark navy, hero = glossy white, management = black suits with tan heads.
const PAL = {
  white: { base: [150, 156, 176], mid: [226, 229, 238], hi: [255, 255, 255], head: [[255, 255, 255], [143, 149, 168]], o: '#04040a' },
  work: { base: [14, 17, 32], mid: [44, 52, 82], hi: [96, 106, 142], head: [[78, 88, 126], [10, 12, 24]], o: '#020207' },
  suit: { base: [10, 11, 16], mid: [30, 33, 48], hi: [74, 80, 104], head: [[238, 216, 178], [128, 108, 80]], o: '#020207' },
};
const STY = { white: 'white', work: 'work', suit: 'suit' };
const LV = [-0.5, 0.85]; // light direction (up-left)
function ik2(rx, ry, tx, ty, l1, l2, bend) { const dx = tx - rx, dy = ty - ry, dd = Math.hypot(dx, dy) || 1e-6, ux = dx / dd, uy = dy / dd, dc = clamp(dd, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); return { mid: [rx + ux * a - uy * h * bend, ry + uy * a + ux * h * bend], end: [rx + ux * dc, ry + uy * dc] }; }
function tube(a, b, w, pal, ex, dm) {
  const c = v => rgb(v.map(q => q * dm)), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L; let px = -uy, py = ux; if (px * LV[0] + py * LV[1] < 0) { px = -px; py = -py; }
  lin(a[0], a[1], b[0], b[1], w + ex, pal.o); lin(a[0], a[1], b[0], b[1], w, c(pal.base));
  const o1 = w * 0.18, s1 = w * 0.1; lin(a[0] + px * o1 * 0.8, a[1] + py * o1 * 0.8, b[0] + px * o1 * 0.8, b[1] + py * o1 * 0.8, w * 0.62, c(pal.mid));
  const sh = Math.min(0.18 * L, 0.04), a2 = [a[0] + ux * sh, a[1] + uy * sh], b2 = [b[0] - ux * sh, b[1] - uy * sh]; lin(a2[0] + px * w * 0.27, a2[1] + py * w * 0.27, b2[0] + px * w * 0.27, b2[1] + py * w * 0.27, w * 0.2, c(pal.hi));
}
function ball(x, y, r, pal, ex, dm) { circ(x, y, r + ex / 2, pal.o); const gr = g.createRadialGradient(x - r * 0.35, y + r * 0.38, r * 0.05, x, y, r); gr.addColorStop(0, rgb(pal.head[0].map(q => q * Math.min(1, dm + 0.15)))); gr.addColorStop(1, rgb(pal.head[1].map(q => q * dm))); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function drawFig(P, o) {
  const k = o.k || 1, fc = o.face || 1, X = lx => o.x + fc * lx * k, Y = ly => o.y + ly * k, pal = PAL[o.sty || 'white'] || PAL.white, th = o.thin || 1, ex = 0.05 * k, fg = o.fog || 1;
  const hip = [X(P.hip[0]), Y(P.hip[1])], a = P.lean || 0, sd = [Math.sin(a) * fc, Math.cos(a)], b = a + (P.tilt || 0), hd = [Math.sin(b) * fc, Math.cos(b)];
  const chest = [hip[0] + sd[0] * 0.47 * k, hip[1] + sd[1] * 0.47 * k], neck = [chest[0] + hd[0] * 0.06 * k, chest[1] + hd[1] * 0.06 * k], head = [neck[0] + hd[0] * 0.17 * k, neck[1] + hd[1] * 0.17 * k], sh = [chest[0] - sd[0] * 0.04 * k, chest[1] - sd[1] * 0.05 * k];
  const arms = P.hands.map(h => ik2(sh[0], sh[1], X(h[0]), Y(h[1]), 0.32 * k, 0.31 * k, -fc)), legs = P.feet.map((f, i) => ik2(hip[0] + fc * (i ? 0.02 : -0.02) * k, hip[1], X(f[0]), Y(f[1]), 0.43 * k, 0.43 * k, fc));
  const foot = (e, dm) => { const ax = e.end[0] - fc * 0.02 * k, ay = e.end[1] + 0.005 * k; tube([ax, ay], [ax + fc * 0.17 * k, ay - 0.012 * k], 0.085 * k * Math.max(th, 0.8), { ...pal, base: PAL.white.base.map(q => q * (pal === PAL.white ? 1 : 0.9)), mid: pal === PAL.white ? PAL.white.mid : pal.mid, hi: pal.hi }, ex, dm); };
  // far leg + far arm
  tube(hip, legs[1].mid, 0.115 * k * th, pal, ex, 0.78 * fg); tube(legs[1].mid, legs[1].end, 0.1 * k * th, pal, ex, 0.78 * fg); foot(legs[1], 0.78 * fg);
  tube(sh, arms[1].mid, 0.095 * k * th, pal, ex, 0.78 * fg); tube(arms[1].mid, arms[1].end, 0.085 * k * th, pal, ex, 0.78 * fg);
  // torso (capsule), neck
  tube(hip, chest, 0.155 * k * Math.max(th, 0.78), pal, ex, fg); tube(chest, neck, 0.07 * k * th, pal, ex, fg);
  if (o.shirt) { g.fillStyle = '#e9ebf2'; g.beginPath(); g.moveTo(chest[0] + fc * 0.02 * k, chest[1] + 0.03 * k); g.lineTo(chest[0] + fc * 0.075 * k, chest[1] - 0.0 * k); g.lineTo(chest[0] + fc * 0.05 * k, chest[1] - 0.24 * k); g.closePath(); g.fill(); }
  if (o.tie) { g.fillStyle = rgb(o.tie); g.beginPath(); g.moveTo(chest[0] + fc * 0.05 * k, chest[1] - 0.02 * k); g.lineTo(chest[0] + fc * 0.085 * k, chest[1] - 0.2 * k); g.lineTo(chest[0] + fc * 0.035 * k, chest[1] - 0.2 * k); g.closePath(); g.fill(); }
  // near leg, near arm
  tube(hip, legs[0].mid, 0.115 * k * th, pal, ex, fg); tube(legs[0].mid, legs[0].end, 0.1 * k * th, pal, ex, fg); foot(legs[0], fg);
  tube(sh, arms[0].mid, 0.095 * k * th, pal, ex, fg); tube(arms[0].mid, arms[0].end, 0.085 * k * th, pal, ex, fg);
  ball(head[0], head[1], 0.155 * k, pal, ex, fg);
  return { head, chest, hip, sh, arms, legs };
}
const idleP = (t = 0) => ({ hip: [0, 0.86 + 0.004 * Math.sin(t * 2.2)], lean: 0.02, tilt: 0, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.02, 0.72], [0.07, 0.74]] });
function walkP2(d, run = false) { // d: distance travelled; planted feet
  const S_ = run ? 0.42 : 0.27, ph = d / (4 * S_), feet = [], hands = [], hy = (run ? 0.79 : 0.83) + 0.016 * Math.abs(Math.cos(2 * Math.PI * ph));
  for (let i = 0; i < 2; i++) { let u = (ph + i * 0.5) % 1; if (u < 0) u += 1; let x, y = 0; if (u < 0.5) x = S_ - 4 * S_ * u; else { const w = (u - 0.5) * 2; x = -S_ + 2 * S_ * eIO(w); y = (run ? 0.3 : 0.12) * Math.sin(Math.PI * w); } feet.push([x, y]); const s = Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI); hands.push(run ? [0.1 + 0.28 * s, 0.98 - 0.12 * Math.abs(s)] : [0.02 + 0.26 * s, 0.74]); }
  return { hip: [0, hy], lean: run ? 0.26 : 0.06, tilt: run ? -0.18 : -0.03, feet, hands };
}
const blendP = (A, B, w) => ({ hip: mixa(A.hip, B.hip, w), lean: lerp(A.lean, B.lean, w), tilt: lerp(A.tilt || 0, B.tilt || 0, w), feet: mixa(A.feet, B.feet, w), hands: mixa(A.hands, B.hands, w) });
const SLIP = { hip: [-0.05, 0.8], lean: -0.12, tilt: 0.1, feet: [[0.25, 0.03], [-0.1, 0]], hands: [[-0.38, 1.18], [0.48, 1.32]] };
const SUPER = { hip: [0.04, 0.4], lean: 0.55, tilt: -0.45, feet: [[0.32, 0], [-0.34, 0.04]], hands: [[0.52, 0.03], [-0.32, 0.6]] };
const TUCK = { hip: [0, 0.9], lean: 0.5, tilt: 0.2, feet: [[0.22, 0.58], [0.05, 0.52]], hands: [[0.3, 0.72], [0.12, 0.66]] };
const KNEEL = { hip: [0.02, 0.46], lean: 0.38, tilt: -0.25, feet: [[0.3, 0], [-0.3, 0.05]], hands: [[0.3, 0.52], [0.18, 0.5]] };
const JUMP = { hip: [0, 0.95], lean: 0.24, tilt: -0.15, feet: [[0.3, 0.32], [-0.22, 0.26]], hands: [[-0.15, 1.02], [0.32, 1.16]] };
const SIT = { hip: [0, 0.5], lean: 0.04, tilt: 0.02, feet: [[0.42, 0], [0.56, 0]], hands: [[0.34, 0.8], [0.46, 0.8]] };

// ------------------------------------------------------------------ timeline
const LABELS = [[0.4, 3.0, 'EMPLOYEES', '#F5F6FA'], [3.7, 5.7, 'MANAGEMENT', '#F5F6FA'], [6.3, 8.8, 'CEO', '#ffc85a']];
const SC = { tower: [0, 17.6], door: [17.6, 21.0], void: [21.0, 37.0], fin: [37.0, 44.8], garden: [44.8, 50.0] };
function keys(ks, t) { if (t <= ks[0][0]) return ks[0].slice(1); for (let i = 0; i < ks.length - 1; i++) { const a = ks[i], b = ks[i + 1]; if (t < b[0]) { const w = eIO((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], w)); } } return ks[ks.length - 1].slice(1); }

// ------------------------------------------------------------------ TOWER
const PX = 2.6, F1 = 7.15, F2 = 14.35, HOR = 3.4;
const stallF = t => eIO(rm(13.2, 13.6, t)) * (1 - eIO(rm(14.3, 14.8, t)));
const CW = [], CH = []; { let a = 0, b = 0; for (let i = 0; i <= 17.6 * 240; i++) { const t = i / 240, w = 1 - stallF(t), h = w * (1 - eIO(rm(14.8, 15.5, t))); a += w / 240; b += h / 240; CW.push(a); CH.push(b); } }
const tbl = (A, t) => A[Math.min(A.length - 1, Math.max(0, Math.round(t * 240)))] || 0;
const thetaAt = t => 3.3 * tbl(CH, t), flowT = t => tbl(CH, t), cwAt = t => tbl(CW, t);
const CAMK = [[0, 0.55, 2.55, 330], [3.2, 0.7, 2.6, 350], [3.7, 0.7, 2.6, 350], [5.8, 0.9, 9.0, 300], [6.3, 0.9, 9.0, 300], [8.6, 0.2, 16.9, 158], [10.0, 0.2, 16.9, 158], [11.6, 0.6, 9.0, 300], [13.3, 0.55, 2.55, 330], [13.4, 0.55, 2.55, 330], [15.2, 0.4, 1.7, 520], [17.6, -0.4, 1.9, 380]];
function bead(x, y, a) { glow(x, y, 0.2, GOLD, 0.8 * a); circ(x, y, 0.05, '#ffe3a0'); }
function pipe(x, y0, y1, ft, ph, f, a = 1) { lin(x, y0, x, y1, 0.07, rgb(dim([120, 130, 160], 0.28 * f + 0.15), a)); lin(x, y0, x, y1, 0.03, rgb([255, 190, 80], 0.22 * a)); const L = y1 - y0, n = Math.max(3, Math.round(L / 1.1)); for (let j = 0; j < n; j++) { const y = y0 + (((ft * 1.7 + ph + j * L / n) % L) + L) % L; bead(x, y, a * Math.min(1, (y - y0) * 3) * Math.min(1, (y1 - y) * 3)); } }
function crankP(th, bob, sl = 0) { const r = 0.17, c = [0.43, 1.06], h0 = [c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)], h1 = [c[0] + r * Math.cos(th + Math.PI), c[1] + r * Math.sin(th + Math.PI)]; return { hip: [0.0, 0.85 + bob - 0.025 * sl], lean: 0.13 - 0.07 * sl, tilt: 0.04 + 0.26 * sl, feet: [[-0.12, 0], [0.15, 0]], hands: [h0, h1] }; }
function machine(x, th, f, hero) { const bc = hero ? [34, 38, 54] : dim([34, 38, 54], 0.4 + 0.6 * f); rrect(x + 0.08, 0, 1.4, 1.55, 0.05, rgb(bc)); R(x + 0.08, 1.5, 1.4, 0.06, rgb(dim([120, 130, 160], hero ? 0.9 : 0.5 * f + 0.2))); R(x + 0.9, 1.55, 0.14, 0.12, '#222633'); for (let i = 0; i < 4; i++) R(x + 0.85, 0.2 + i * 0.12, 0.5, 0.03, rgb(dim([90, 96, 120], 0.5))); const c = [x + 0.43, 1.06]; g.strokeStyle = rgb(dim([150, 156, 178], hero ? 1 : 0.4 + 0.6 * f)); g.lineWidth = 0.05; g.beginPath(); g.arc(c[0], c[1], 0.27, 0, 7); g.stroke(); for (let i = 0; i < 3; i++) { const a = th + i * Math.PI / 1.5; lin(c[0], c[1], c[0] + 0.27 * Math.cos(a), c[1] + 0.27 * Math.sin(a), 0.035, rgb(dim([150, 156, 178], hero ? 1 : 0.4 + 0.6 * f))); } circ(c[0], c[1], 0.05, '#aeb4c8'); }
function hall(t, f, k, hero) {
  const hor = HOR, [x0, x1] = visX(f), shade = 0.35 + 0.65 * f;
  R(x0, -6, x1 - x0, 6, rgb(dim([14, 15, 24], shade * 1.3))); R(x0, -0.02, x1 - x0, 0.06, rgb(dim([130, 140, 180], shade * 0.5)));
  R(x0, 6.82, x1 - x0, 0.4, rgb(dim([16, 17, 26], 0.5 + 0.5 * f)));
  for (let lx = Math.floor(x0 / 3.2) * 3.2; lx < x1; lx += 3.2) { if (k < 2) R(lx, 6.74, 1.3, 0.08, rgb(dim([230, 235, 255], 0.4 * f))); glow(lx + 0.65, 6.4, 1.4, [150, 170, 230], 0.16 * f); }
  const i0 = Math.floor(x0 / PX) - 1, i1 = Math.ceil(x1 / PX);
  for (let i = i0; i <= i1; i++) { const x = i * PX, isHero = hero && i === 0 && k === 0, th = isHero ? thetaAt(t) : (3.3 * cwAt(t) * (0.8 + 0.4 * rnd(i * 7 + k)) + rnd(i + k * 13) * 6), pf = isHero ? flowT(t) : cwAt(t);
    pipe(x + 0.97, 1.65, 6.8, pf, rnd(i * 3 + k) * 5, f);
    machine(x, th, f, isHero);
    if (!isHero) { const ta = 13.65 + 0.12 * rnd(i * 5 + k * 3), r = rm(ta, ta + 0.65, t); if (r > 0 && r < 1) { const oy = lerp(6.7, 1.5, eIn(r)); glow(x + 0.45, oy, 0.55, GOLD, 0.9); circ(x + 0.45, oy, 0.075, '#ffe9a8'); } }
    drawFig(crankP(th, 0.004 * Math.sin(th * 2), stallF(t)), { x: x, y: 0, k: 1, sty: 'work', fog: 0.45 + 0.55 * f }); }
}
function heroTower(t) {
  const th = thetaAt(t); let P, x = 0, face = 1;
  if (t < 15.5) { P = crankP(th, 0.012 * Math.sin(th * 2) * (1 - eIO(rm(14.8, 15.5, t))), stallF(t)); }
  else if (t < 16.1) { const w = eIO(rm(15.5, 16.1, t)); P = blendP(crankP(th, 0), blendP(idleP(t), { hip: [-0.02, 0.86], lean: 0.0, tilt: 0.28, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.3, 1.36], [0.05, 0.72]] }, 0.9), w); x = -0.12 * w; }
  else if (t < 16.45) { P = idleP(t); P.tilt = 0.12; P.hands[0] = [0.3, 1.36]; x = -0.12; face = 1; }
  else { face = -1; const d = (t - 16.45) * 1.4; P = walkP2(d); P.hands[0] = [0.32, 1.32]; x = -0.12 - d; }
  glow(x, 1.1, 1.4, [255, 255, 255], 0.1);
  const F = drawFig(P, { x, y: 0, k: 1, face, sty: STY.white });
  if (t > 14.35) { const e = F.arms[0].end; glow(e[0], e[1], 0.4, GOLD, 0.85); circ(e[0], e[1], 0.085, '#05050a'); circ(e[0], e[1], 0.07, '#ffd25a'); circ(e[0] - 0.02, e[1] + 0.02, 0.025, '#fff3c4'); }
}
function mgmt(t, f, k) {
  const [x0, x1] = visX(f), B = F1, shade = 0.35 + 0.65 * f;
  R(x0, B - 0.3, x1 - x0, 0.3, rgb(dim([20, 21, 32], 1.0))); R(x0, B - 0.01, x1 - x0, 0.04, rgb(dim([150, 120, 80], shade * 0.7))); if (f < 1) R(x0, B, x1 - x0, 6.4, '#07070b');
  if (f === 1) { R(x0, B + 6.4, x1 - x0, 0.4, '#101119'); R(x0, B + 6.38, x1 - x0, 0.03, rgb([255, 190, 90], 0.3)); }
  for (let lx = Math.floor(x0 / 3.9) * 3.9; lx < x1; lx += 3.9) { glow(lx, B + 6.0, 1.6, [255, 190, 100], 0.22 * f); }
  const i0 = Math.floor(x0 / 3.2) - 1, i1 = Math.ceil(x1 / 3.2);
  for (let i = i0; i <= i1; i++) { const x = i * 3.2;
    rrect(x - 0.62, B + 0.46, 0.14, 0.8, 0.05, rgb(dim([40, 42, 58], shade)));
    drawFig(blendP(SIT, { ...SIT, hands: [[0.34 + 0.08 * Math.sin(t * 3 + i), 0.8], [0.46, 0.8 + 0.04 * Math.sin(t * 4 + i)]] }, 0.6), { x, y: B + 0.02, k: 1, sty: 'suit', fog: 0.55 + 0.45 * f, shirt: f > 0.6, tie: [230, 60, 70] });
    R(x + 0.2, B, 1.45, 0.8, rgb(dim([34, 28, 36], shade * 1.1))); R(x + 0.2, B + 0.78, 1.45, 0.05, rgb(dim([190, 150, 90], shade * 0.8)));
    pile(x + 1.45, B + 0.83, 0.5, 0.52, 40, i + k * 9, f); }
  for (let i = i0; i <= i1; i++) { const x = i * 3.2 + 2.1; if (k === 0) pipe(x, B + 1.3, F2 - 0.3, t, rnd(i) * 3, f, 0.9); }
}
function pile(x, y, hw, h, n, seed, f, big) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y, hw * 1.15, hw * 0.1, 0, 0, 7); g.fill(); const gr = g.createLinearGradient(0, y + h, 0, y); gr.addColorStop(0, '#ffd978'); gr.addColorStop(1, '#a86a18'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - hw, y); g.quadraticCurveTo(x - hw * 0.45, y + h * 0.95, x, y + h); g.quadraticCurveTo(x + hw * 0.45, y + h * 0.95, x + hw, y); g.closePath(); g.fill(); for (let i = 0; i < n; i++) { const r1 = rnd(seed * 31 + i), r2 = rnd(seed * 17 + i * 3 + 1), py = r1 * h * 0.9, mw = hw * (1 - py / h) * 0.9, px = x + (r2 * 2 - 1) * mw; circ(px, y + py + 0.03, hw * (big ? 0.075 : 0.1), rgb([255, 200 + 55 * rnd(i + seed), 90 + 60 * rnd(i * 5 + seed)], 0.55 + 0.45 * rnd(i * 9))); } glow(x, y + h * 0.5, hw * 2.4, GOLD, 0.3 * f); }
function ceoFloor(t) {
  const [x0, x1] = visX(1), B = F2;
  R(x0, B - 0.3, x1 - x0, 0.3, '#15121e'); R(x0, B - 0.01, x1 - x0, 0.04, rgb([160, 120, 220], 0.4)); R(x0, B, x1 - x0, 7, '#09090f');
  glow(-0.4, B + 4, 5, [255, 170, 60], 0.16); glow(1.2, B + 5, 2.6, [230, 210, 255], 0.1);
  for (const a of ARCH) { const pts = archPts(a, B); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.strokeStyle = 'rgba(150,165,205,.30)'; g.lineWidth = 0.1; g.stroke(); g.strokeStyle = 'rgba(255,200,100,.22)'; g.lineWidth = 0.04; g.stroke();
    for (let j = 0; j < 28; j++) { const s2 = (((t * 0.32 + j / 28 + a[0] * 0.07) % 1) + 1) % 1, q = pts[Math.min(pts.length - 1, Math.floor(s2 * (pts.length - 1)))]; bead(q[0], q[1], 1); } }
  pile(-1.7, B, 1.8, 2.5, 260, 99, 1, true);
  rrect(0.3, B + 0.55, 0.5, 0.1, 0.03, '#3a2d12'); g.fillStyle = '#ffcf6a'; g.beginPath(); g.moveTo(0.2, B + 1.1); g.lineTo(0.9, B + 1.1); g.lineTo(0.62, B + 0.7); g.lineTo(0.48, B + 0.7); g.closePath(); g.fill(); glow(0.55, B + 1.0, 0.9, GOLD, 0.4);
  rrect(1.2, B, 1.5, 0.52, 0.05, '#1b1626'); rrect(2.4, B + 0.4, 0.22, 1.5, 0.08, '#1b1626'); rrect(1.15, B + 0.5, 1.1, 0.1, 0.04, '#2b2238');
  const sw = Math.sin(t * 2.6), P = blendP(SIT, { ...SIT, lean: 0.12, tilt: 0.1, hands: [[0.34 + 0.12 * sw, 0.84 + 0.1 * Math.max(0, sw)], [0.5, 0.74]] }, 0.8);
  drawFig(P, { x: 2.0, y: B + 0.1, k: 1.12, face: -1, sty: 'suit', shirt: true, tie: [255, 200, 80] });
  glow(0.0, B + 2.4, 0.3 + 0.1 * Math.sin(t * 9), [255, 240, 200], 0.5);
}
const ARCH = [[-6.6, -2.1, 4.6, 2.5], [-6.1, -1.7, 5.4, 2.3], [-5.6, -1.3, 6.2, 2.1], [-5.1, -0.9, 7.0, 1.9]];
function archPts(a, B) { const [xs, xe, h, ye] = a, P0 = [xs, B], P1 = [xs, B + h * 1.3], P2 = [xe, B + h * 1.3], P3 = [xe, B + ye], pts = []; for (let i = 0; i <= 60; i++) { const u = i / 60, v = 1 - u, w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u; pts.push([w0 * P0[0] + w1 * P1[0] + w2 * P2[0] + w3 * P3[0], w0 * P0[1] + w1 * P1[1] + w2 * P2[1] + w3 * P3[1]]); } return pts; }
function tower(t) {
  const [cx, cy, s] = keys(CAMK, t); CAM.x = cx; CAM.y = cy; CAM.s = s;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050508'; g.fillRect(0, 0, W, H);
  const FS = [1, 0.7, 0.54, 0.44, 0.37, 0.32];
  for (let k = FS.length - 1; k >= 0; k--) { setLayer(FS[k], HOR); hall(t, FS[k], k, true); if (k > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(5,5,8,${0.1 * k})`; g.fillRect(0, 0, W, H); } }
  setLayer(1, HOR); R(CAM.x - 20, 6.85, 40, 0.3, '#131420'); R(CAM.x - 20, 6.84, 40, 0.025, rgb([140, 150, 200], 0.45));
  heroTower(t);
  for (const f of [0.62, 1]) { setLayer(f, F1 + HOR); mgmt(t, f, f === 1 ? 0 : 1); }
  setLayer(1, 0); ceoFloor(t);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// ------------------------------------------------------------------ DOOR
function hazard(x, y, w, h, t0) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); R(x, y, w, h, '#1b1612'); g.fillStyle = '#e0a21c'; for (let i = -10; i < w * 8 + h * 8; i++) { const sx = x + i * 0.09; g.beginPath(); g.moveTo(sx, y); g.lineTo(sx + 0.045, y); g.lineTo(sx + 0.045 - h, y + h); g.lineTo(sx - h, y + h); g.closePath(); if (i % 2 === 0) g.fill(); } g.restore(); }
function doorScene(t) {
  const u = t - SC.door[0], [cx, cy, s] = keys([[0, 0.9, 1.75, 300], [1.7, 0.7, 1.75, 320], [3.4, 0.2, 1.75, 340]], u); CAM.x = cx; CAM.y = cy; CAM.s = s;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#07070c'; g.fillRect(0, 0, W, H); setLayer(1, 3);
  R(-12, -8, 24, 8, '#0b0b11'); R(-12, 0, 24, 5.5, '#0e0f17'); for (let i = -6; i <= 6; i++) R(i * 1.8, 0, 0.03, 5.5, '#14151e'); R(-12, 5.2, 24, 0.3, '#0a0a10'); R(-12, 0, 24, 0.05, rgb([120, 40, 50], 0.5));
  const flick = 0.92 + 0.08 * Math.sin(t * 31) * (rnd(Math.floor(t * 12)) > 0.7 ? 1 : 0.3), op = eIO(rm(2.3, 3.0, u));
  glow(0, 0.2, 4.2, RED, 0.35 * flick); glow(0, 2.2, 3.0, RED, 0.18 * flick);
  g.fillStyle = rgb([120, 20, 30], 0.28); g.beginPath(); g.ellipse(0, -0.1, 3.4, 0.35, 0, 0, 7); g.fill();
  // opening + light
  R(-0.75, 0, 1.5, 2.55, '#0a0a0e'); if (op > 0) { const gr = g.createRadialGradient(0, 1.2, 0.1, 0, 1.2, 1.9); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = gr; g.fillRect(-0.75, 0, 1.5, 2.55); glow(0, 1.2, 4.5 * op, [255, 255, 255], 0.55 * op); }
  // leaf
  const lw = 1.5 * Math.cos(op * 1.45); if (lw > 0.02) { g.fillStyle = '#23242e'; g.fillRect(-0.75, 0, lw, 2.55); R(-0.75, 1.1, lw, 0.05, '#3a3c4a'); for (let i = 0; i < 4; i++) circ(-0.75 + lw * (0.15 + i * 0.23), 2.3, 0.03, '#44475a'); }
  hazard(-0.95, 0, 0.2, 2.72); hazard(0.75, 0, 0.2, 2.72); hazard(-0.95, 2.55, 1.9, 0.17);
  rrect(-0.85, 2.85, 1.7, 0.62, 0.06, '#150a0e'); g.strokeStyle = rgb(RED, 0.7 * flick); g.lineWidth = 0.025; g.beginPath(); g.roundRect(-0.85, 2.85, 1.7, 0.62, 0.06); g.stroke();
  glow(0, 3.15, 1.6, RED, 0.5 * flick); txt('RISK', 0, 3.16, 0.46, rgb([255, 120, 130], 1), 'rgba(255,40,50,1)'); txt('RISK', 0, 3.16, 0.46, rgb([255, 190, 195], 0.8 * flick));
  // hero
  let x, k = 1, P, a = 1; const face = -1;
  if (u < 1.75) { const w = eOut(u / 1.75); x = lerp(3.6, 1.0, w); P = walkP2(3.6 - x); if (u > 1.2) { const b = eIO(rm(1.2, 1.75, u)); P = blendP(P, idleP(t), b); } }
  else if (u < 2.9) { x = 1.0; P = idleP(t); const r = eIO(rm(2.0, 2.4, u)) * (1 - eIO(rm(2.7, 2.9, u))); P = blendP(P, { ...P, lean: 0.12, hands: [[0.62, 1.12], [0.1, 0.76]] }, r); }
  else { const w = rm(2.9, 3.4, u); x = lerp(1.0, 0.15, eIO(w)); k = lerp(1, 0.9, w); P = walkP2(1.0 - x + 5); a = 1 - rm(3.1, 3.4, u) * 0.8; }
  g.globalAlpha = a; glow(x, 1.1, 1.3, [255, 255, 255], 0.08); drawFig(P, { x, y: 0, k, face, sty: STY.white }); g.globalAlpha = 1;
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// ------------------------------------------------------------------ VOID
const PL = [{ k: 'box', x0: -3, x1: 1.6, y: 0, fall: 21.98 }, { k: 'disc', c: 4.2, r: 1.1, y: 0.5, fall: 22.6 }, { k: 'disc', c: 7.8, r: 1.0, y: 1.1, fall: 23.42 }, { k: 'disc', c: 11.5, r: 1.6, y: 1.6, ring: 1, fall: 26.9 }];
for (let i = 0; i < 4; i++) PL.push({ k: 'box', x0: 13.1 + 0.5 * i, x1: 13.6 + 0.5 * i, y: 1.9 + 0.3 * i });
PL.push({ k: 'box', x0: 15.1, x1: 17.0, y: 2.8 }, { k: 'col', c: 20.2, r: 1.0, y: 2.2, fall: 31.0 }, { k: 'col', c: 23.4, r: 0.9, y: 3.4, fall: 31.65 }, { k: 'col', c: 26.4, r: 0.9, y: 2.9, fall: 32.7 }, { k: 'box', x0: 28.4, x1: 31.4, y: 4.2 }, { k: 'box', x0: 32.6, x1: 36.6, y: 5.95, wall: 1 });
const IV = PL.map(p => p.k === 'box' ? [p.x0, p.x1, p.y] : [p.c - p.r, p.c + p.r, p.y]);
const Hs0 = x => { let h = -99; for (const [a, b, y] of IV) if (x >= a && x <= b) h = Math.max(h, y); return h; };
const Hs = x => { let n = 0, s = 0, last = null; for (let d = -0.3; d <= 0.31; d += 0.15) { const h = Hs0(x + d); if (h > -90) { s += h; n++; } } return n ? s / n : (Hs0(x) > -90 ? Hs0(x) : 0); };
const VSEG = [
  { a: 21.0, b: 21.8, k: 'run', x0: -0.6, x1: 1.4 }, { a: 21.8, b: 22.3, k: 'jump', x0: 1.4, x1: 4.2, y0: 0, y1: 0.5, h: 0.5 }, { a: 22.3, b: 22.6, k: 'run', x0: 4.2, x1: 5.0 },
  { a: 22.6, b: 23.1, k: 'jump', x0: 5.0, x1: 7.8, y0: 0.5, y1: 1.1, h: 0.6 }, { a: 23.1, b: 23.4, k: 'run', x0: 7.8, x1: 8.6 }, { a: 23.4, b: 23.95, k: 'jump', x0: 8.6, x1: 10.9, y0: 1.1, y1: 1.6, h: 1.0, flip: 1 },
  { a: 23.95, b: 24.5, k: 'land', x0: 10.9, x1: 11.6 }, { a: 24.5, b: 26.3, k: 'kneel', x0: 11.6, cont: 1 }, { a: 26.3, b: 28.3, k: 'walk', x0: 11.6, x1: 15.2 }, { a: 28.3, b: 29.8, k: 'think', x0: 15.2 },
  { a: 29.8, b: 30.3, k: 'run', x0: 15.2, x1: 16.8 }, { a: 30.3, b: 30.85, k: 'jump', x0: 16.8, x1: 20.2, y0: 2.8, y1: 2.2, h: 0.7 }, { a: 30.85, b: 31.1, k: 'run', x0: 20.2, x1: 20.9 },
  { a: 31.1, b: 31.65, k: 'jump', x0: 20.9, x1: 23.4, y0: 2.2, y1: 3.4, h: 0.7 }, { a: 31.65, b: 31.9, k: 'run', x0: 23.4, x1: 24.0 }, { a: 31.9, b: 32.4, k: 'jump', x0: 24.0, x1: 26.4, y0: 3.4, y1: 2.9, h: 0.9, flip: 1 },
  { a: 32.4, b: 32.65, k: 'run', x0: 26.4, x1: 27.0, slip: 1 }, { a: 32.65, b: 33.2, k: 'jump', x0: 27.0, x1: 29.6, y0: 2.9, y1: 4.2, h: 0.8 }, { a: 33.2, b: 34.4, k: 'kneel', x0: 29.6, sup: 1 },
  { a: 34.4, b: 35.2, k: 'walk', x0: 29.6, x1: 32.1 }, { a: 35.2, b: 37.0, k: 'climb' }];
function vHero(t) {
  const sg = VSEG.find(s => t >= s.a && t < s.b) || VSEG[VSEG.length - 1], u = clamp((t - sg.a) / (sg.b - sg.a)); let x, y, P, ang = 0;
  const foots = (P, x, y) => { P.feet = P.feet.map(f => [f[0], f[1] + Hs(x + f[0]) - y]); return P; };
  if (sg.k === 'run' || sg.k === 'walk') { x = lerp(sg.x0, sg.x1, sg.ease ? eOut(u) : u); y = Hs(x); P = walkP2(x, sg.k === 'run'); foots(P, x, y); if (sg.slip) P = blendP(P, SLIP, 0.95 * bump(0, 1, u)); if (sg.ease) P = blendP(P, { ...idleP(t), lean: 0.1, hip: [0, 0.8], tilt: 0.1 }, eIO(rm(0.4, 1, u))); }
  else if (sg.k === 'jump') { x = lerp(sg.x0, sg.x1, u); y = lerp(sg.y0, sg.y1, eIO(u)) + 4 * sg.h * u * (1 - u); P = blendP(walkP2(x, true), JUMP, eIO(rm(0, 0.25, u)) * (1 - eIO(rm(0.8, 1, u)))); if (sg.flip) { P = blendP(P, TUCK, bump(0.12, 0.88, u)); ang = 2 * Math.PI * eIO(rm(0.12, 0.88, u)); } }
  else if (sg.k === 'land') { x = lerp(sg.x0, sg.x1, eOut(u)); y = Hs(x); P = blendP(SUPER, KNEEL, eIO(rm(0.45, 1, u))); }
  else if (sg.k === 'kneel') { x = sg.x0; y = Hs(x); const w = (sg.cont ? 1 : eIO(rm(0, 0.22, u))) * (1 - eIO(rm(0.82, 1, u))); P = blendP({ ...idleP(t), hip: [0, 0.8], lean: 0.12, tilt: 0.1 }, KNEEL, w); if (sg.sup) P = blendP(P, SUPER, 1 - eIO(rm(0.02, 0.4, u))); P.hip = [P.hip[0], P.hip[1] + 0.012 * Math.sin(t * 10) * w]; P.lean += 0.02 * Math.sin(t * 10) * w; }
  else if (sg.k === 'think') { x = sg.x0; y = Hs(x); const w = eIO(rm(0, 0.3, u)); P = blendP(idleP(t), { ...idleP(t), lean: 0.05, tilt: 0.22, hands: [[0.3, 1.36], [0.05, 0.74]] }, w); }
  else { const ex = 32.6, ey = 5.95; let x0 = 32.1, y0 = 4.2; P = idleP(t); if (u < 0.2) { const w = eIO(u / 0.2); y0 = 4.2 + 0.1 * Math.sin(Math.PI * u / 0.2); P = blendP(idleP(t), { hip: [0.0, 0.86], lean: 0.04, tilt: -0.3, feet: [[-0.06, 0], [0.12, 0]], hands: [[ex - x0, 1.78], [ex - x0 - 0.04, 1.72]] }, w); }
    else { const pu = eIO(rm(0.42, 0.95, u)), xs = eIO(rm(0.72, 1, u)); y0 = lerp(4.2, ey, pu); x0 = lerp(32.1, 33.1, xs); const kick = Math.sin((u - 0.2) * 22) * (1 - rm(0.45, 0.6, u)), hl = [ex - x0, ey - y0], sd = eIO(rm(0.82, 1, u)), stand = eIO(rm(0.78, 1, u));
      const hang = { hip: [0.0, 0.84], lean: 0.02 + 0.3 * Math.sin(Math.PI * pu), tilt: -0.25, feet: [[0.34 + 0.08 * kick, 0.34 + 0.1 * kick], [0.22 - 0.06 * kick, 0.2 - 0.06 * kick]], hands: [[hl[0], hl[1]], [hl[0] - 0.04, hl[1] - 0.04]] };
      P = blendP(hang, { hip: [0, 0.86], lean: 0.03, tilt: 0, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.02, 0.72], [0.07, 0.74]] }, stand); if (sd < 1) P.hands = mixa(hang.hands, [[0.02, 0.72], [0.07, 0.74]], sd).map((h, i) => sd > 0 ? h : hang.hands[i]); }
    x = x0; y = y0; }
  return { x, y, P, ang };
}
const VCAM = [[21, 240, 1.7, 1.6], [23.6, 230, 1.3, 1.6], [24.4, 150, 0.2, 1.6], [25.4, 105, 0, 2.2], [26.4, 200, 1.0, 1.8], [28.2, 200, 1.5, 1.8], [28.8, 430, 0.8, 0.9], [29.8, 430, 0.8, 0.9], [30.4, 225, 2.2, 1.7], [34.2, 215, 1.6, 1.9], [35.4, 195, 0.9, 2.1], [36.9, 190, 1.2, 2.4]];
let _vc = null;
function voidScene(t) {
  const h = vHero(t), [s, lead, yo] = keys(VCAM, t); CAM.s = s; CAM.x = h.x + lead; CAM.y = h.y + yo; shakeCam(t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050508'; g.fillRect(0, 0, W, H);
  // faint far grid (parallax)
  setLayer(0.3, 0); g.strokeStyle = 'rgba(120,130,190,.07)'; g.lineWidth = 0.02 / 0.3; for (let i = -40; i < 120; i++) { lin(i * 2, -80, i * 2, 80, 0.03, 'rgba(120,130,190,.06)'); } for (let j = -30; j < 40; j++) lin(-80, j * 2, 260, j * 2, 0.03, 'rgba(120,130,190,.05)');
  setLayer(1, 0);
  // portal + shafts
  const pa = clamp(1 - rm(21, 27, t) * 0.7); { glow(-1.4, 1.2, 4.2 * pa, [220, 235, 255], 0.5 * pa); rrect(-1.55, 0, 1.2, 2.3, 0.04, '#0a0a0e'); R(-1.45, 0.05, 1.0, 2.15, rgb([255, 255, 255], 1)); hazard(-1.62, 0, 0.1, 2.4); hazard(-0.4, 0, 0.1, 2.4); hazard(-1.62, 2.3, 1.32, 0.1);
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { const gs = g.createLinearGradient(0, 1, 0, -12); gs.addColorStop(0, `rgba(210,225,255,${0.06 * pa})`); gs.addColorStop(1, 'rgba(210,225,255,0)'); g.fillStyle = gs; g.beginPath(); g.moveTo(-1.0 + i * 0.35, 1.0); g.lineTo(1.4 + i * 0.35, 1.0); g.lineTo(12 + i * 3, -12); g.lineTo(6 + i * 3, -12); g.closePath(); g.fill(); } g.restore(); }
  // platforms
  for (const p of PL) { g.save(); if (p.fall && t > p.fall) { const dt = t - p.fall; const pc = p.c !== undefined ? p.c : (p.x0 + p.x1) / 2, big = p.k !== 'disc'; g.translate(pc, p.y); g.rotate((big ? 0.06 : 0.45) * dt * (pc > 6 ? -1 : 1)); g.translate(-pc, -p.y - 7 * dt * dt * (big ? 1.4 : 1)); g.globalAlpha = 1 - rm(0.8, 2.2, dt); } if (p.k === 'box') { const gr = g.createLinearGradient(0, p.y, 0, p.y - 14); gr.addColorStop(0, '#303551'); gr.addColorStop(1, '#07070b'); g.fillStyle = gr; g.fillRect(p.x0, p.y - 30, p.x1 - p.x0, 30); R(p.x0, p.y - 0.04, p.x1 - p.x0, 0.05, '#7d86b0'); R(p.x0, p.y - 0.01, p.x1 - p.x0, 0.01, '#aab2d8'); }
    else if (p.k === 'col') { const gr = g.createLinearGradient(0, p.y, 0, p.y - 12); gr.addColorStop(0, '#2d3250'); gr.addColorStop(1, '#07070b'); g.fillStyle = gr; g.fillRect(p.c - p.r, p.y - 30, 2 * p.r, 30); g.fillStyle = '#7d86b0'; g.beginPath(); g.ellipse(p.c, p.y, p.r, 0.1, 0, 0, 7); g.fill(); g.fillStyle = '#4a5070'; g.beginPath(); g.ellipse(p.c, p.y + 0.01, p.r * 0.9, 0.07, 0, 0, 7); g.fill(); }
    else { glow(p.c, p.y - 0.35, p.r * 2.2, [150, 175, 255], 0.2); g.fillStyle = '#272b44'; g.beginPath(); g.roundRect(p.c - p.r, p.y - 0.4, 2 * p.r, 0.4, 0.1); g.fill(); g.fillStyle = '#7d86b0'; g.beginPath(); g.ellipse(p.c, p.y, p.r, 0.1, 0, 0, 7); g.fill(); g.fillStyle = '#4a5070'; g.beginPath(); g.ellipse(p.c, p.y + 0.01, p.r * 0.9, 0.07, 0, 0, 7); g.fill(); if (p.ring) { g.strokeStyle = 'rgba(190,210,255,.55)'; g.lineWidth = 0.03; g.beginPath(); g.ellipse(p.c, p.y - 0.25, p.r * 1.35, 0.2, 0, 0, 7); g.stroke(); } } g.restore(); }
  // debris + falling specks
  for (const sg of VSEG) if (sg.k === 'jump' && t > sg.a && t < sg.a + 1.4) { const dt = t - sg.a; for (let j = 0; j < 7; j++) { const px = sg.x0 + (rnd(j * 3 + sg.a) - 0.3) * 0.9 + (rnd(j + 5) - 0.2) * 0.9 * dt, py = sg.y0 - 0.05 - 0.5 * 12 * dt * dt + 0.6 * rnd(j + 9) * dt; g.save(); g.globalAlpha = 1 - rm(0.7, 1.4, dt); g.translate(px, py); g.rotate(dt * (rnd(j) * 8 - 4)); R(-0.05, -0.04, 0.1 * (0.6 + rnd(j + 2)), 0.08, '#6e7699'); g.restore(); } }
  for (let i = 0; i < 45; i++) { const sx = CAM.x + (rnd(i) * 14 - 7), sy = CAM.y + 5 - ((t * (1.3 + 2 * rnd(i + 4)) + rnd(i + 8) * 12) % 12); glow(sx, sy, 0.05, [170, 185, 230], 0.45); lin(sx, sy, sx, sy + 0.25 + 0.3 * rnd(i), 0.012, 'rgba(150,165,215,.18)'); }
  // candle
  { const fl = 0.85 + 0.15 * Math.sin(t * 17) + 0.07 * Math.sin(t * 29); R(16.05, 2.8, 0.1, 0.34, '#e8e2d0'); glow(16.1, 3.3, 2.4 * fl, GOLD, 0.55); g.fillStyle = '#ffd36a'; g.beginPath(); g.ellipse(16.1, 3.25, 0.045, 0.1 * fl, 0, 0, 7); g.fill(); glow(16.1, 3.25, 0.3, [255, 240, 200], 0.9); }
  // hero
  glow(h.x, h.y + 1.0, 1.3, [255, 255, 255], 0.09); if (h.ang) { g.save(); g.translate(h.x, h.y + 0.9); g.rotate(-h.ang); g.translate(-h.x, -(h.y + 0.9)); } drawFig(h.P, { x: h.x, y: h.y, k: 1, face: 1, sty: STY.white, thin: 0.72 }); if (h.ang) g.restore();
  cracks(11.3, 1.6, 23.95, t, 6); cracks(30.2, 4.2, 33.2, t, 6); boulders(t, 'v'); for (const l of [23.95, 33.2]) { const px = l < 30 ? 10.9 : 29.6, py = l < 30 ? 1.6 : 4.2; impactFX(t, l, px, py, 1.6); }
  // dust
  for (let i = 0; i < 70; i++) { const px = CAM.x + (((rnd(i) * 24 + t * (0.15 + 0.2 * rnd(i + 3))) % 24) - 12), py = CAM.y + (rnd(i + 50) * 14 - 7) + 0.3 * Math.sin(t + i); glow(px, py, 0.05 + 0.04 * rnd(i + 9), [200, 215, 255], 0.5); }
  actionOverlay(t); g.setTransform(1, 0, 0, 1, 0, 0);
}
// ------------------------------------------------------------------ FINAL
const stH = x => x < 3.4 ? 0 : x >= 14.6 ? 2.8 : Math.min(2.8, Math.ceil((x - 3.4) / 0.8) * 0.2);
const stS = x => { let s = 0, n = 0; for (let d = -0.35; d <= 0.36; d += 0.175) { s += stH(x + d); n++; } return s / n; };
const FIN_CAM = [[37, -0.8, 1.2, 330], [38.6, 0.9, 1.3, 330], [39.1, 0.9, 1.3, 330], [39.9, 6.0, 2.8, 135], [40.4, 6.0, 2.8, 135], [41.6, 8.5, 3.6, 170], [43.6, 14.0, 4.6, 215], [45, 15.2, 4.9, 170]];
function finScene(t) {
  let [cx, cy, s] = keys(FIN_CAM, t); const runX = 1.5 + 14.2 * clamp((t - 40.3) / 3.8); if (t >= 40.3) { const ry = stS(runX); const [,, s2] = keys([[40.3, 0, 0, 135], [41.6, 0, 0, 200], [43.6, 0, 0, 235], [45, 0, 0, 190]], t); const w = eIO(rm(40.3, 41.2, t)); cx = lerp(cx, runX + 1.7 - 0.5 * rm(41, 43.6, t), w); cy = lerp(cy, ry + 2.7, w); s = lerp(s, s2, w); } CAM.x = cx; CAM.y = cy; CAM.s = s; shakeCam(t);
  const touch = eIO(rm(38.95, 39.5, t)), doorA = eIO(rm(38.95, 40.0, t)), XD = 15.9, ydoor = 2.8;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050508'; g.fillRect(0, 0, W, H); setLayer(1, 0);
  glow(XD, ydoor + 1.4, 9 * doorA, [255, 220, 150], 0.5 * doorA);
  const plat = (x0, x1, y) => { const gr = g.createLinearGradient(0, y, 0, y - 14); gr.addColorStop(0, '#303551'); gr.addColorStop(1, '#07070b'); g.fillStyle = gr; g.fillRect(x0, y - 40, x1 - x0, 40); R(x0, y - 0.04, x1 - x0, 0.05, '#7d86b0'); };
  plat(-14, 3.4, 0);
  for (let i = 0; i < 14; i++) { const xl = 3.4 + 0.8 * i, y = 0.2 * (i + 1), lit = eIO(rm(39.25 + 0.12 * i, 39.65 + 0.12 * i, t)), ti = 40.3 + (xl + 0.9 - 1.5) / 14.2 * 3.8, dt = Math.max(0, t - ti); g.save(); g.globalAlpha = 1 - rm(0.5, 1.6, dt);
    if (dt > 0) { g.translate(xl + 0.4, y - 0.1); g.rotate((i % 2 ? 1 : -1) * 0.7 * dt); g.translate(-(xl + 0.4), -(y - 0.1) - 7 * dt * dt); }
    rrect(xl, y - 0.2, 0.8, 0.2, 0.03, '#2d3250'); R(xl, y - 0.05, 0.8, 0.05, rgb(mixa([125, 134, 176], [255, 200, 100], lit))); if (lit > 0) glow(xl + 0.4, y + 0.1, 0.9, GOLD, 0.5 * lit); g.restore(); }
  plat(14.6, 18.5, 2.8); R(14.6, 2.74, 3.9, 0.07, rgb([255, 200, 100], doorA));
  // pedestal
  { const px = 2.4, gc = mixa([22, 22, 30], [255, 190, 70], touch); rrect(px - 0.23, 0, 0.46, 1.25, 0.04, rgb(gc)); rrect(px - 0.25, 1.2, 0.5, 0.08, 0.03, rgb(mixa([70, 74, 96], [255, 215, 120], touch))); g.strokeStyle = rgb(mixa([210, 215, 235], [255, 255, 230], touch)); g.lineWidth = 0.03; g.beginPath(); g.arc(px, 0.75, 0.12, 0, 7); g.stroke(); lin(px, 0.8, px, 0.88, 0.03, rgb(mixa([210, 215, 235], [255, 255, 230], touch))); glow(px, 0.8, 2.2 * touch, GOLD, 0.7 * touch); }
  // door arch
  { const dx = XD, w = 0.8, bh = 2.0; g.fillStyle = rgb([255, 252, 240], 0.2 + 0.8 * doorA); g.beginPath(); g.moveTo(dx - w, ydoor); g.lineTo(dx - w, ydoor + bh); g.arc(dx, ydoor + bh, w, Math.PI, 0, true); g.lineTo(dx + w, ydoor); g.closePath(); g.fill(); g.strokeStyle = '#1a1a22'; g.lineWidth = 0.06; g.stroke(); glow(dx, ydoor + 1.7, 3.2, [255, 235, 190], 0.6 * doorA); }
  // hero
  let x, y, P; const face = 1;
  if (t < 38.5) { const w = eOut(rm(37, 38.5, t)); x = lerp(-3.0, 1.5, w); P = walkP2(x); P = blendP(P, idleP(t), eIO(rm(37.9, 38.5, t))); y = 0; }
  else if (t < 40.3) { x = 1.5; y = 0; const r = eIO(rm(38.6, 39.1, t)) * (1 - eIO(rm(39.3, 39.7, t))); P = blendP(idleP(t), { ...idleP(t), lean: 0.1, hands: [[0.66, 1.2], [0.2, 0.8]] }, r); P.tilt = 0.05 + 0.2 * eIO(rm(39.6, 40.1, t)); }
  else { const r = eIO(rm(40.3, 40.9, t)); x = lerp(1.5, 15.7, (t - 40.3) / 3.8 * 0.2 + 0.8 * clamp((t - 40.3) / 3.8)); x = 1.5 + (15.7 - 1.5) * clamp((t - 40.3) / 3.8); y = stS(x); P = walkP2(x, true); P.feet = P.feet.map(f => [f[0], f[1] + stS(x + f[0]) - y]); P = blendP(blendP(idleP(t), P, r), P, r); }
  const fade = 1 - rm(44.0, 44.6, t) * 0.6; g.globalAlpha = fade; glow(x, y + 1.0, 1.2, [255, 255, 255], 0.09); drawFig(P, { x, y, k: 1, face, sty: STY.white, thin: 0.72 }); g.globalAlpha = 1;
  boulders(t, 'f'); impactFX(t, 38.95, 2.4, 0.8, 1.2);
  const rise = rm(42.8, 44.5, t); if (rise > 0) glow(XD, ydoor + 1.7, 14 * rise, [255, 255, 255], 0.9 * rise);
  actionOverlay(t); g.setTransform(1, 0, 0, 1, 0, 0);
}
// ------------------------------------------------------------------ GARDEN (sunset field, car, villa)
function villa(x, y) {
  g.save(); g.translate(x, y);
  circ(1.0, 3.55, 0.95, '#5a7a3a'); circ(0.45, 3.35, 0.7, '#6a8a44'); circ(1.55, 3.3, 0.65, '#4f6e32'); R(0.92, 2.5, 0.1, 0.9, '#3a2a1a');
  R(0, 0, 5.4, 1.85, '#efe9de'); R(-0.05, 1.82, 5.5, 0.1, '#2a2a30');
  R(1.7, 1.9, 3.7, 1.75, '#f4efe6'); R(1.6, 3.62, 3.9, 0.12, '#25252c');
  R(0.25, 0, 2.05, 1.5, '#7a4a28'); for (let i = 1; i < 6; i++) R(0.25, i * 0.25, 2.05, 0.025, '#5a3418');
  R(2.75, 0, 0.5, 1.5, '#4a3a30'); R(3.3, 0.35, 1.8, 1.1, '#ffcf6a'); R(3.3, 0.35, 1.8, 0.05, '#7a5a30'); R(4.18, 0.35, 0.04, 1.1, '#7a5a30');
  const gw = g.createLinearGradient(0, 3.4, 0, 2.0); gw.addColorStop(0, '#ffe08a'); gw.addColorStop(1, '#ffb040'); g.fillStyle = gw; g.fillRect(2.5, 2.05, 2.7, 1.3); R(3.85, 2.05, 0.04, 1.3, '#7a5a30');
  g.fillStyle = 'rgba(120,190,190,.45)'; g.fillRect(0.2, 1.95, 1.4, 0.7); R(0.2, 2.62, 1.4, 0.04, '#cfd8d8');
  g.fillStyle = 'rgba(255,150,70,.22)'; g.fillRect(0, 0, 5.5, 3.8);
  g.restore();
}
function car(x, y) {
  g.save(); g.translate(x, y); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(1.6, 0, 1.8, 0.1, 0, 0, 7); g.fill();
  g.fillStyle = '#f0f1f5'; g.beginPath(); g.moveTo(0.05, 0.34); g.quadraticCurveTo(0.0, 0.62, 0.45, 0.66); g.lineTo(1.0, 0.7); g.quadraticCurveTo(1.35, 1.1, 1.95, 1.1); g.quadraticCurveTo(2.5, 1.06, 2.8, 0.72); g.lineTo(3.2, 0.62); g.quadraticCurveTo(3.4, 0.5, 3.3, 0.32); g.lineTo(3.2, 0.22); g.lineTo(0.15, 0.22); g.closePath(); g.fill();
  g.fillStyle = '#3a4560'; g.beginPath(); g.moveTo(1.12, 0.72); g.quadraticCurveTo(1.4, 1.02, 1.9, 1.03); g.lineTo(2.4, 1.0); g.quadraticCurveTo(2.65, 0.9, 2.7, 0.72); g.closePath(); g.fill(); R(1.9, 0.72, 0.04, 0.3, '#e0e2ea');
  g.strokeStyle = '#b9bccb'; g.lineWidth = 0.02; g.beginPath(); g.moveTo(0.3, 0.45); g.lineTo(3.1, 0.45); g.stroke();
  for (const wx of [0.75, 2.6]) { circ(wx, 0.3, 0.29, '#0b0b10'); circ(wx, 0.3, 0.17, '#8b8fa3'); circ(wx, 0.3, 0.06, '#d0d3df'); }
  glow(3.3, 0.45, 0.3, [255, 220, 150], 0.6); g.restore();
}
function grassRow(y, sz, t, seed, x0, x1) { const sp = 0.16 * sz; for (let xi = Math.floor(x0 / sp); xi * sp < x1; xi++) { const r1 = rnd(xi * 7 + seed), r2 = rnd(xi * 13 + seed * 3), bx = xi * sp + r1 * sp, len = (0.34 + 0.5 * r2) * sz, sw = Math.sin(t * 1.6 + bx * 0.8 + seed) * 0.05 * sz, lean = (r1 - 0.5) * 0.12 * sz + sw; g.strokeStyle = r2 > 0.55 ? 'rgba(58,38,10,.9)' : 'rgba(30,20,6,.9)'; g.lineWidth = 0.022 * sz; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx, y); g.quadraticCurveTo(bx + lean * 0.3, y + len * 0.6, bx + lean, y + len); g.stroke(); } }
function gardenScene(t) {
  const u = t - SC.garden[0]; const hx = lerp(0, 4.7, eIO(rm(0.3, 3.1, u)));
  const zoom = eIO(rm(3.5, 5.2, u)); CAM.s = lerp(300, 108, zoom); CAM.x = lerp(hx + 1.35, hx + 4.6, zoom); CAM.y = lerp(0.32, 0.8, zoom);
  g.setTransform(1, 0, 0, 1, 0, 0); const sky = g.createLinearGradient(0, 0, 0, 900); sky.addColorStop(0, '#2c2470'); sky.addColorStop(0.45, '#b04a9a'); sky.addColorStop(0.75, '#ff7f88'); sky.addColorStop(1, '#ffc65a'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const hy = 960 - CAM.s * (0.7 - CAM.y); // horizon (screen px)
  glow(0, 0, 0, [0, 0, 0], 0); g.save(); g.globalCompositeOperation = 'lighter'; const sg = g.createRadialGradient(560, hy - 10, 10, 560, hy - 10, 520); sg.addColorStop(0, 'rgba(255,240,190,.95)'); sg.addColorStop(0.25, 'rgba(255,190,90,.45)'); sg.addColorStop(1, 'rgba(255,140,70,0)'); g.fillStyle = sg; g.fillRect(0, hy - 560, W, 700); g.restore();
  g.fillStyle = '#6b3d7e'; g.beginPath(); g.moveTo(0, hy); const mo = -CAM.x * CAM.s * 0.06; for (let i = 0; i <= 12; i++) g.lineTo(i * 100, hy - 36 - 30 * Math.sin(i * 1.3 + mo * 0.01) - 18 * Math.sin(i * 2.7)); g.lineTo(W, hy); g.closePath(); g.fill();
  setLayer(1, 0); const fx0 = CAM.x - 540 / CAM.s - 1, fx1 = CAM.x + 540 / CAM.s + 1;
  const fg = g.createLinearGradient(0, 0.7, 0, -3.2); fg.addColorStop(0, '#f6c24a'); fg.addColorStop(0.35, '#c98a26'); fg.addColorStop(1, '#3a2406'); g.fillStyle = fg; g.fillRect(fx0, -12, fx1 - fx0, 12.7);
  for (let r = 0; r < 14; r++) { const y = 0.62 - r * 0.145 * 1.0 - (r > 6 ? (r - 6) * 0.05 : 0); if (y > 0.03) grassRow(y, 0.35 + (0.62 - y) * 0.45, t, r + 1, fx0, fx1); }
  villa(9.0, 0.5); car(6.6, 0.12);
  // hero (between grass rows)
  let P, face = 1; const walkU = rm(0.3, 3.1, u);
  if (u < 3.1) { P = walkP2(hx, false); P = blendP(P, idleP(t), eIO(rm(2.7, 3.1, u))); }
  else if (u < 4.0) { const w = eIO(rm(3.1, 3.5, u)); P = blendP(idleP(t), { ...idleP(t), tilt: 0.1, hands: [[0.28, 1.5], [0.05, 0.72]] }, w); }
  else { const w = eIO(rm(4.0, 4.4, u)); P = blendP({ ...idleP(t), tilt: 0.1, hands: [[0.28, 1.5], [0.05, 0.72]] }, { hip: [0, 0.9 + 0.03 * Math.abs(Math.sin(t * 5))], lean: -0.04, tilt: -0.12, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.12, 1.78], [-0.12, 1.74]] }, w); }
  glow(hx, 1.0, 1.1, [255, 240, 210], 0.1); drawFig(P, { x: hx, y: 0, k: 1, face, sty: STY.white, thin: 0.72 });
  for (let r = 0; r < 10; r++) { const y = -0.02 - r * 0.26; grassRow(y, 0.62 + r * 0.14, t, r + 40, fx0, fx1); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// ------------------------------------------------------------------ ACTION FX (earthquake, falling fire-rocks, impacts, lightning, speed lines)
const BOULD = [
  { w: 'v', ts: 21.40, T: 0.55, x0: -3.5, y0: 10, x1: 0.5, y1: 0.05, r: 0.62 }, { w: 'v', ts: 22.00, T: 0.55, x0: -1.0, y0: 10, x1: 4.2, y1: 0.55, r: 0.72 },
  { w: 'v', ts: 22.80, T: 0.60, x0: 3.0, y0: 11, x1: 7.8, y1: 1.15, r: 0.74 }, { w: 'v', ts: 23.25, T: 0.70, x0: 15.0, y0: 9, x1: 9.2, y1: -5, r: 0.8 },
  { w: 'v', ts: 30.35, T: 0.65, x0: 16, y0: 11, x1: 20.2, y1: 2.25, r: 0.75 }, { w: 'v', ts: 31.05, T: 0.60, x0: 19, y0: 11, x1: 23.4, y1: 3.45, r: 0.75 },
  { w: 'v', ts: 32.05, T: 0.65, x0: 22, y0: 12, x1: 26.4, y1: 2.95, r: 0.85 }, { w: 'v', ts: 34.25, T: 0.60, x0: 26, y0: 11, x1: 31.2, y1: 4.25, r: 0.7 },
  { w: 'v', ts: 35.45, T: 0.90, x0: 31.5, y0: 12, x1: 31.0, y1: -4, r: 0.65 },
  { w: 'f', ts: 41.2, T: 0.50, x0: 0.2, y0: 9, x1: 4.2, y1: 0.45, r: 0.7 }, { w: 'f', ts: 42.1, T: 0.50, x0: 3.6, y0: 10, x1: 7.6, y1: 1.25, r: 0.7 }, { w: 'f', ts: 42.9, T: 0.50, x0: 6.6, y0: 10, x1: 10.6, y1: 2.05, r: 0.7 }];
const LAND = [23.95, 33.2, 38.95];
const QK = [[21.0, 23.2, 0.05], [23.8, 25.4, 0.12], [25.4, 29.7, 0.022], [29.7, 33.8, 0.05], [33.8, 34.4, 0.1], [34.4, 37.0, 0.05], [37.0, 37.6, 0.035], [38.9, 39.8, 0.03], [40.3, 44.8, 0.03]];
function quakeAmp(t) { let a = 0; for (const [s, e, amp] of QK) if (t >= s && t < e) a = Math.max(a, amp * Math.min(1, (t - s) / 0.2) * Math.min(1, (e - t) / 0.4)); for (const b of BOULD) { const d = t - (b.ts + b.T); if (d > 0 && d < 1.2) a += 0.17 * Math.exp(-d * 7); } for (const l of LAND) { const d = t - l; if (d > 0 && d < 1.2) a += 0.12 * Math.exp(-d * 6); } return a; }
function shakeCam(t) { const q = quakeAmp(t); CAM.x += q * (Math.sin(t * 21) + 0.6 * Math.sin(t * 33 + 1)); CAM.y += q * 0.8 * (Math.sin(t * 25 + 2) + 0.6 * Math.sin(t * 37)); let p = 1; for (const l of LAND) { const d = t - l; if (d > 0 && d < 1) p += 0.11 * Math.exp(-d * 5); } CAM.s *= p; }
function impactFX(t, ts, x, y, sc) {
  const dt = t - ts; if (dt < 0 || dt > 2.2) return;
  if (dt < 0.22) glow(x, y + 0.3, 3.8 * sc * (1 - dt / 0.22) + 0.5, [255, 250, 230], 0.95 * (1 - dt / 0.22));
  g.save(); g.strokeStyle = `rgba(255,225,170,${0.8 * Math.max(0, 1 - dt / 0.7)})`; g.lineWidth = 0.09 * sc; g.beginPath(); g.ellipse(x, y, dt * 7 * sc + 0.1, dt * 1.3 * sc + 0.03, 0, 0, 7); g.stroke(); g.restore();
  for (let j = 0; j < 6; j++) { const a = 0.35 + rnd(j + ts) * 0.4, rr = 0.15 + dt * (0.35 + rnd(j * 3 + ts) * 0.4) * sc; g.fillStyle = `rgba(150,155,178,${0.2 * Math.max(0, 1 - dt / 1.5)})`; g.beginPath(); g.arc(x + (rnd(j * 5 + ts) - 0.5) * 2.0 * sc * Math.min(1, dt * 2), y + 0.12 + dt * (0.35 + rnd(j) * 0.5), rr * a * 1.6, 0, 7); g.fill(); }
  for (let j = 0; j < 16; j++) { const vx = (rnd(j * 7 + ts) - 0.5) * 9 * sc, vy = 3 + rnd(j * 11 + ts) * 6 * sc, px = x + vx * dt, py = y + vy * dt - 7 * dt * dt; g.save(); g.globalAlpha = Math.max(0, 1 - dt / 1.6); g.translate(px, py); g.rotate(dt * (rnd(j) * 12 - 6)); R(-0.06, -0.05, 0.12 * (0.6 + rnd(j + 3)), 0.1, j % 3 ? '#7a82a6' : '#434866'); g.restore(); }
  for (let j = 0; j < 12; j++) { const vx = (rnd(j * 13 + ts) - 0.5) * 12 * sc, vy = 2 + rnd(j * 17 + ts) * 8 * sc, px = x + vx * dt, py = y + vy * dt - 9 * dt * dt; glow(px, py, 0.14, [255, 170, 70], Math.max(0, 1 - dt / 1.1)); }
}
function boulders(t, world) {
  for (const b of BOULD) { if (b.w !== world) continue; const tt = (t - b.ts) / b.T;
    if (tt > 0 && tt < 1) { const X = lerp(b.x0, b.x1, tt), Y = lerp(b.y0, b.y1, Math.pow(tt, 1.5));
      for (let k = 10; k >= 1; k--) { const t2 = tt - k * 0.03; if (t2 < 0) continue; glow(lerp(b.x0, b.x1, t2), lerp(b.y0, b.y1, Math.pow(t2, 1.5)), b.r * (1.9 - k * 0.12), [255, 130 + k * 5, 40], (1 - k / 11) * 0.55); }
      glow(X, Y, b.r * 2.6, [255, 150, 60], 0.75); g.save(); g.translate(X, Y); g.rotate(t * 5 + b.ts); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = b.r * (0.8 + 0.3 * rnd(i + b.ts * 3)); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); const gr = g.createRadialGradient(-b.r * 0.3, b.r * 0.3, 0.02, 0, 0, b.r); gr.addColorStop(0, '#6a7094'); gr.addColorStop(1, '#14151f'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,150,60,.85)'; g.lineWidth = 0.06; g.stroke(); g.restore(); }
    impactFX(t, b.ts + b.T, b.x1, b.y1, b.r * 1.4); } }
function cracks(x, y, t0, t, n) { const dt = t - t0; if (dt < 0) return; const gr = Math.min(1, dt * 4); g.save(); g.strokeStyle = 'rgba(8,8,14,.95)'; g.lineWidth = 0.03; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = Math.PI * (0.1 + 0.8 * i / (n - 1)) * (i % 2 ? 1 : 1), L = (0.5 + rnd(i + t0) * 0.9) * gr; g.beginPath(); g.moveTo(x, y); let px = x, py = y; for (let k = 1; k <= 4; k++) { px += Math.cos(a + (rnd(k + i * 5) - 0.5) * 0.9) * L / 4 * (i % 2 ? 1 : -1) * 0.0 + (i % 2 ? 1 : -1) * Math.abs(Math.cos(a)) * L / 4; py -= Math.abs(Math.sin(a)) * L / 4 * 0.35 * rnd(k + i); g.lineTo(px, py); } g.stroke(); } g.restore(); glow(x, y, 0.8 * gr, [255, 160, 70], 0.3 * Math.max(0, 1 - dt / 1.5)); }
const FLASH = [22.0, 25.6, 29.9, 33.0, 38.9, 43.0];
function actionOverlay(t) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 70; i++) { const px = ((rnd(i) * 1300 + t * (60 + 80 * rnd(i + 5)) * -1) % 1300 + 1300) % 1300 - 110, py = 1920 - ((rnd(i + 20) * 2200 + t * (90 + 140 * rnd(i + 9))) % 2200); glow2(px, py, 3 + 4 * rnd(i + 2), 0.75); }
  const sp = (t >= 21 && t < 24.0) || (t >= 29.8 && t < 33.4) || (t >= 34.4 && t < 35.3) || (t >= 40.3 && t < 44.5); if (sp) { g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const y = rnd(i * 3 + 1) * 1700 + 100, len = 250 + rnd(i) * 450, x = ((rnd(i + 8) * 1500 - t * (2600 + 800 * rnd(i))) % 1500 + 1500) % 1500 - 200; g.fillStyle = `rgba(210,225,255,${0.07 + 0.08 * rnd(i + 4)})`; g.fillRect(x, y, len, 2 + 3 * rnd(i + 6)); } g.restore(); }
  for (const f of FLASH) { const d = t - f; if (d >= 0 && d < 0.7) { const a = Math.exp(-d * 9); g.fillStyle = `rgba(215,225,255,${0.4 * a})`; g.fillRect(0, 0, W, H); if (d < 0.25) { g.save(); g.strokeStyle = `rgba(240,245,255,${a})`; g.shadowColor = 'rgba(160,190,255,1)'; g.shadowBlur = 30; g.lineWidth = 6; g.beginPath(); let x = 200 + 600 * rnd(f * 3), y = 0; g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (rnd(f * 9 + k) - 0.5) * 140; y += 100 + rnd(k + f) * 60; g.lineTo(x, y); } g.stroke(); g.restore(); } } }
}
function glow2(x, y, r, a) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite([255, 150, 60]), x - r, y - r, 2 * r, 2 * r); g.restore(); }
// ------------------------------------------------------------------ frame / overlay
const els = { fl: document.getElementById('fl'), blk: document.getElementById('blk'), lab: document.getElementById('lab'), labt: document.getElementById('labt') };
function draw(t) { if (t < SC.tower[1]) tower(t); else if (t < SC.door[1] && typeof doorScene === 'function') doorScene(t); else if (t < SC.void[1] && typeof voidScene === 'function') voidScene(t); else if (t < SC.fin[1]) finScene(t); else gardenScene(t); }
function overlay(t) {
  let a = 0, tx = '', col = '#fff'; for (const [s, e, w, c] of LABELS) if (t >= s && t < e) { a = clamp((t - s) / 0.25) * clamp((e - t) / 0.3); tx = w; col = c; }
  els.lab.style.opacity = a; if (tx) { els.labt.textContent = tx; els.labt.style.color = col; }
  let b = 0; for (const k in SC) { const t0 = SC[k][0]; if (t0 === 0 || k === 'garden') continue; const d = t - t0; if (d > -0.1 && d < 0.14) b = Math.max(b, clamp(1 - Math.abs(d - 0.02) / 0.12)); } els.blk.style.opacity = clamp(b * 0.95);
  els.fl.style.opacity = clamp(t < 44.8 ? rm(43.7, 44.6, t) : 1 - rm(44.85, 46.1, t));
}
window.EVENTS = { scenes: Object.entries(SC).map(([id, [a, b]]) => ({ id, t0: a, t1: b })) };
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const K = (n / FPS >= 21 && n / FPS < 44.8) ? 5 : 3; ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let k = 0; k < K; k++) { draw(Math.min(DUR - 0.001, Math.max(0, (n + (k - (K - 1) / 2) * (K === 5 ? 0.22 : 0.25)) / FPS))); g.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 / (k + 1); ctx.drawImage(off, 0, 0); }
  ctx.globalAlpha = 1; overlay(n / FPS);
};
window.setFrame(0); window.READY = true;
