// THE LOCKED CHARACTER BODY (matches the reference video). Never change the geometry here for a single video:
// big glossy sphere head, thick tubular limbs w/ gradient + bold outline, capsule torso, pill shoes, no hands, profile view.
// Variation comes ONLY from `look` (palette + accessories), `scale` and `thin`.
import * as C from './core.js';
const { clamp, lerp, rgb, mixa, eIO, rm } = C;
const LV = [-0.5, 0.85];
export function ik2(rx, ry, tx, ty, l1, l2, bend) { const dx = tx - rx, dy = ty - ry, dd = Math.hypot(dx, dy) || 1e-6, ux = dx / dd, uy = dy / dd, dc = clamp(dd, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); return { mid: [rx + ux * a - uy * h * bend, ry + uy * a + ux * h * bend], end: [rx + ux * dc, ry + uy * dc] }; }
function tubeG(a, b, w, pal, dm, c) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L; let px = -uy, py = ux; if (px * LV[0] + py * LV[1] < 0) { px = -px; py = -py; }
  C.lin(a[0], a[1], b[0], b[1], w * 1.06, pal.o); C.lin(a[0], a[1], b[0], b[1], w, c(pal.base));
  const o1 = w * 0.14; C.lin(a[0] + px * o1, a[1] + py * o1, b[0] + px * o1, b[1] + py * o1, w * 0.7, c(pal.mid));
  const sh = Math.min(0.14 * L, 0.035), a2 = [a[0] + ux * sh, a[1] + uy * sh], b2 = [b[0] - ux * sh, b[1] - uy * sh]; { const g0 = C.g; g0.save(); g0.globalAlpha = pal.hiA ?? 1; C.lin(a2[0] + px * w * 0.25, a2[1] + py * w * 0.25, b2[0] + px * w * 0.25, b2[1] + py * w * 0.25, w * 0.11, c(pal.hi)); g0.restore(); }
  
}
function tube(a, b, w, pal, ex, dm) {
  const c = v => rgb(v.map(q => q * dm)); if (pal.gloss) return tubeG(a, b, w, pal, dm, c);
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L; let px = -uy, py = ux; if (px * LV[0] + py * LV[1] < 0) { px = -px; py = -py; }
  C.lin(a[0], a[1], b[0], b[1], w + ex, pal.o); C.lin(a[0], a[1], b[0], b[1], w, c(pal.base));
  const o1 = w * 0.18; C.lin(a[0] + px * o1 * 0.8, a[1] + py * o1 * 0.8, b[0] + px * o1 * 0.8, b[1] + py * o1 * 0.8, w * 0.62, c(pal.mid));
  const sh = Math.min(0.18 * L, 0.04), a2 = [a[0] + ux * sh, a[1] + uy * sh], b2 = [b[0] - ux * sh, b[1] - uy * sh]; C.lin(a2[0] + px * w * 0.27, a2[1] + py * w * 0.27, b2[0] + px * w * 0.27, b2[1] + py * w * 0.27, w * 0.2, c(pal.hi));
}
function ball(x, y, r, pal, ex, dm) { const g = C.g; if (pal.gloss) { C.circ(x, y, r * 1.03, pal.o); const gr = g.createRadialGradient(x - r * 0.35, y + r * 0.38, r * 0.05, x, y, r); gr.addColorStop(0, rgb(pal.head[0].map(q => q * Math.min(1, dm + 0.1)))); gr.addColorStop(1, rgb(pal.head[1].map(q => q * dm))); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.save(); g.globalAlpha = 0.85 * Math.min(1, dm); g.fillStyle = pal.hi ? rgb(pal.hi) : '#fff'; g.beginPath(); g.ellipse(x - r * 0.38, y + r * 0.42, r * 0.2, r * 0.12, 0.7, 0, 7); g.fill(); g.restore(); return; } C.circ(x, y, r + ex / 2, pal.o); const gr = g.createRadialGradient(x - r * 0.35, y + r * 0.38, r * 0.05, x, y, r); gr.addColorStop(0, rgb(pal.head[0].map(q => q * Math.min(1, dm + 0.15)))); gr.addColorStop(1, rgb(pal.head[1].map(q => q * dm))); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
const SHOE = { base: [150, 156, 176], mid: [226, 229, 238], hi: [255, 255, 255], o: '#04040a' };

// full-face racing helmet; hd/fw = up / forward unit vectors, r = shell radius
export function raceHelmet(x, y, r, hd, fw, o = {}) {
  const g = C.g, q = (u, v) => [x + hd[0] * u * r + fw[0] * v * r, y + hd[1] * u * r + fw[1] * v * r], c = o.color || [244, 246, 252], dm = o.dm ?? 1, k = v => rgb(v.map(n => n * dm)), O = '#07070f';
  const shell = () => { g.beginPath(); g.arc(x, y, r, 0, 7); }, chin = [q(-0.05, 0.9), q(-0.15, 1.12), q(-0.62, 1.1), q(-0.98, 0.62), q(-1.0, -0.35), q(-0.6, -0.8)];
  g.lineJoin = 'round'; g.strokeStyle = O; g.lineWidth = r * 0.2; shell(); g.stroke(); g.beginPath(); chin.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); C.poly(chin, k(c.map(v => v * 0.8)));
  const a = q(0.45, -0.35), gr = g.createRadialGradient(a[0], a[1], r * 0.1, x, y, r * 1.25); gr.addColorStop(0, k(c.map(v => Math.min(255, v * 1.1)))); gr.addColorStop(1, k(c.map(v => v * 0.66))); g.fillStyle = gr; shell(); g.fill();
  C.poly([q(0.42, 0.28), q(0.36, 0.98), q(-0.18, 1.06), q(-0.3, 0.3), q(0.05, 0.1)], O); C.poly([q(0.33, 0.36), q(0.28, 0.9), q(0.12, 0.97), q(0.14, 0.32)], k(o.visor || [96, 150, 210])); C.poly([q(-0.62, 0.55), q(-0.6, 0.95), q(-0.7, 0.9), q(-0.74, 0.55)], O);
  if (o.emblem) { const e = q(0.02, -0.38); C.circ(e[0], e[1], r * 0.46, k([255, 255, 255])); g.strokeStyle = k([224, 40, 52]); g.lineWidth = r * 0.09; g.beginPath(); g.arc(e[0], e[1], r * 0.42, 0, 7); g.stroke(); C.txt(o.emblem, e[0], e[1] - r * 0.02, r * 0.62, k([224, 40, 52])); }
}
// o: {x,y (feet world pos), k scale, face ±1, look, thin, fog, speed, t}
const lerpP = (a, b, t) => a + (b - a) * t;
export function drawFig(P, o) {
  const g = C.g, look = o.look, pal = look.pal, k = (o.k || 1) * (look.scale || 1), fc = o.face || 1, th = (o.thin || 1) * (look.thin || 1), ex = (look.pal && look.pal.gloss ? 0.012 : 0.05) * k, fg = o.fog || 1, acc = look.acc || [];
  const X = lx => o.x + fc * lx * k, Y = ly => o.y + ly * k;
  const hip = [X(P.hip[0]), Y(P.hip[1])], a = P.lean || 0, sd = [Math.sin(a) * fc, Math.cos(a)], b = a + (P.tilt || 0), hd = [Math.sin(b) * fc, Math.cos(b)], fw = [Math.cos(b) * fc * (o.hf ?? 1), -Math.sin(b)];
  const chest = [hip[0] + sd[0] * 0.47 * k, hip[1] + sd[1] * 0.47 * k], neck = [chest[0] + hd[0] * 0.06 * k, chest[1] + hd[1] * 0.06 * k], head = [neck[0] + hd[0] * (0.17 + 0.155 * ((look.headK || 1) - 1)) * k, neck[1] + hd[1] * (0.17 + 0.155 * ((look.headK || 1) - 1)) * k], sh = [chest[0] - sd[0] * 0.04 * k, chest[1] - sd[1] * 0.05 * k];
  const arms = P.hands.map(h => ik2(sh[0], sh[1], X(h[0]), Y(h[1]), 0.32 * k, 0.31 * k, -fc)), legs = P.feet.map((f, i) => ik2(hip[0] + fc * (i ? 0.02 : -0.02) * k, hip[1], X(f[0]), Y(f[1]), 0.43 * k, 0.43 * k, fc));
  const shoe = look.shoe ? { ...SHOE, ...look.shoe } : (pal.gloss ? { base: pal.base, mid: pal.mid, hi: pal.hi, o: pal.o, gloss: true, rimc: pal.rimc } : SHOE);
  const glv = look.gloves ? { ...pal, head: [look.gloves.map(v => v * 1.7), look.gloves.map(v => v * 0.6)], hi: look.gloves.map(v => v * 2.4) } : pal;
  const lp = look.legs ? { ...pal, ...look.legs } : pal, sk = look.skin ? { ...pal, ...look.skin } : pal;   // trousers / bare forearms: colours only
  const foot = (e, dm) => { const ax = e.end[0] - fc * 0.02 * k, ay = e.end[1] + 0.005 * k; tube([ax, ay], [ax + fc * 0.17 * k, ay - 0.012 * k], 0.085 * k * Math.max(th, 0.8), { ...shoe }, ex, dm); if (look.crampons) { for (const u of [-0.02, 0.06, 0.14]) C.poly([[ax + fc * (u - 0.022) * k, ay - 0.045 * k], [ax + fc * (u + 0.022) * k, ay - 0.045 * k], [ax + fc * u * k, ay - 0.105 * k]], '#dfe6f4'); C.poly([[ax + fc * 0.19 * k, ay + 0.02 * k], [ax + fc * 0.19 * k, ay - 0.035 * k], [ax + fc * 0.28 * k, ay - 0.03 * k]], '#dfe6f4'); } };
  if (o.rim) { const rc = o.rim.color || [255, 255, 255], ra = o.rim.a ?? 0.5; C.glow(chest[0], chest[1] - 0.2 * k, 1.5 * k, rc, ra * 0.55); C.glow(head[0], head[1], 0.6 * k, rc, ra * 0.8); }
  if (acc.includes('cape')) { const st = clamp((o.speed || 0) / 3.2), L = (0.32 + 0.55 * st) * k, w = Math.sin((o.t || 0) * 9) * 0.05 * k * (0.4 + st), cc = look.capeColor || [200, 30, 45]; C.poly([[sh[0], sh[1] + 0.04 * k], [sh[0] - fc * L, sh[1] - 0.25 * k + w], [hip[0] - fc * (L * 0.8), hip[1] - 0.2 * k - w], [hip[0], hip[1] + 0.1 * k]], rgb(cc.map(q => q * 0.9))); g.strokeStyle = pal.o; g.lineWidth = ex; g.lineJoin = 'round'; g.stroke(); }
  tube(hip, legs[1].mid, 0.115 * k * th, lp, ex, 0.78 * fg); tube(legs[1].mid, legs[1].end, 0.1 * k * th, lp, ex, 0.78 * fg); foot(legs[1], 0.78 * fg);
  tube(sh, arms[1].mid, 0.095 * k * th, pal, ex, 0.78 * fg); tube(arms[1].mid, arms[1].end, 0.085 * k * th, sk, ex, 0.78 * fg); if (look.gloves) ball(arms[1].end[0], arms[1].end[1], 0.068 * k * Math.max(th, 0.95), glv, ex, 0.78 * fg); else if (pal.gloss) ball(arms[1].end[0], arms[1].end[1], 0.075 * k * Math.max(th, 0.95), pal, ex, 0.78 * fg);
  tube(hip, chest, 0.155 * k * Math.max(th, 0.78), pal, ex, fg); tube(chest, neck, 0.07 * k * th, sk, ex, fg);
  if (look.belly) { const bc = [hip[0] + sd[0] * 0.24 * k, hip[1] + sd[1] * 0.24 * k]; ball(bc[0], bc[1], 0.27 * k * look.belly, pal, ex, fg); }
  if (look.shirt) { g.fillStyle = '#e9ebf2'; g.beginPath(); g.moveTo(chest[0] + fc * 0.02 * k, chest[1] + 0.03 * k); g.lineTo(chest[0] + fc * 0.075 * k, chest[1]); g.lineTo(chest[0] + fc * 0.05 * k, chest[1] - 0.24 * k); g.closePath(); g.fill(); }
  if (look.tie) { g.fillStyle = rgb(look.tie); g.beginPath(); g.moveTo(chest[0] + fc * 0.05 * k, chest[1] - 0.02 * k); g.lineTo(chest[0] + fc * 0.085 * k, chest[1] - 0.2 * k); g.lineTo(chest[0] + fc * 0.035 * k, chest[1] - 0.2 * k); g.closePath(); g.fill(); }
  tube(hip, legs[0].mid, 0.115 * k * th, lp, ex, fg); tube(legs[0].mid, legs[0].end, 0.1 * k * th, lp, ex, fg); foot(legs[0], fg);
  if (acc.includes('apron')) { const ac = rgb((look.apronColor || [224, 138, 46]).map(v => v * fg)), q = (u, v) => [hip[0] + sd[0] * u * k + fw[0] * v * k, hip[1] + sd[1] * u * k + fw[1] * v * k], kn = legs[0].mid, kf = [lerpP(hip[0], kn[0], 0.85), lerpP(hip[1], kn[1], 0.85)]; C.poly([q(0.4, 0.03), q(0.4, 0.095), q(0.16, 0.115), q(0.02, 0.12), [kf[0] + fc * 0.12 * k, kf[1]], [kf[0] - fc * 0.09 * k, kf[1]], q(0.02, -0.06), q(0.16, -0.05)], ac); g.strokeStyle = pal.o; g.lineWidth = ex * 0.45; g.lineJoin = 'round'; g.stroke(); const b0 = q(0.13, -0.085), b1 = q(0.13, 0.11); C.lin(b0[0], b0[1], b1[0], b1[1], 0.025 * k, 'rgba(255,244,220,.9)'); }
  if (look.chest) { const e = [hip[0] + sd[0] * 0.33 * k + fw[0] * 0.012 * k, hip[1] + sd[1] * 0.33 * k + fw[1] * 0.012 * k]; g.save(); g.translate(e[0], e[1]); g.rotate(-a * fc); C.circ(0, 0, 0.066 * k, '#fff'); g.strokeStyle = 'rgb(224,40,52)'; g.lineWidth = 0.013 * k; g.beginPath(); g.arc(0, 0, 0.06 * k, 0, 7); g.stroke(); C.txt(look.chest, 0, -0.002 * k, 0.088 * k, 'rgb(224,40,52)'); g.restore(); }
  if (look.belt) { const q = (u, v) => [hip[0] + sd[0] * u * k + fw[0] * v * k, hip[1] + sd[1] * u * k + fw[1] * v * k]; C.lin(...q(0.05, -0.075), ...q(0.05, 0.075), 0.055 * k, pal.o); C.lin(...q(0.05, -0.07), ...q(0.05, 0.07), 0.034 * k, rgb(look.belt)); C.circ(...q(0.04, 0.09), 0.034 * k, pal.o); C.circ(...q(0.04, 0.09), 0.018 * k, '#e6ebf6'); }
  if (o.mid) o.mid();   // held object goes between the body and the near arm, so the hand really grips it
  tube(sh, arms[0].mid, 0.095 * k * th, pal, ex, fg); tube(arms[0].mid, arms[0].end, 0.085 * k * th, sk, ex, fg); if (look.gloves) ball(arms[0].end[0], arms[0].end[1], 0.068 * k * Math.max(th, 0.95), glv, ex, fg); else if (pal.gloss) ball(arms[0].end[0], arms[0].end[1], 0.075 * k * Math.max(th, 0.95), pal, ex, fg);
  if (acc.includes('bag')) { const pe = arms[0].end, sw = Math.sin((o.t || 0) * 7) * Math.min(1, (o.speed || 0) / 1.5) * 0.06 * k, bc = look.bagColor || [196, 87, 42]; g.save(); g.translate(pe[0], pe[1]); g.rotate(sw * 4); C.lin(0, 0.01 * k, 0, -0.13 * k, 0.018 * k, '#2a1a10'); C.rrect(-0.15 * k, -0.43 * k, 0.3 * k, 0.32 * k, 0.045 * k, rgb(bc)); C.rrect(-0.11 * k, -0.33 * k, 0.22 * k, 0.1 * k, 0.02 * k, rgb(bc.map(v => v * 0.68))); g.restore(); }
  if (acc.includes('drawing')) { const pe = arms[0].end; g.save(); g.translate(pe[0], pe[1] + 0.12 * k); g.rotate(-fc * 0.18); C.rrect(-0.15 * k, -0.11 * k, 0.3 * k, 0.24 * k, 0.012 * k, '#f7f3e4'); g.fillStyle = '#f0a020'; g.beginPath(); g.arc(-0.06 * k, 0.05 * k, 0.04 * k, 0, 7); g.fill(); g.fillStyle = '#3a7ad6'; g.fillRect(0.01 * k, -0.06 * k, 0.09 * k, 0.07 * k); g.fillStyle = '#d14d4d'; g.beginPath(); g.moveTo(0.01 * k, 0.01 * k); g.lineTo(0.055 * k, 0.06 * k); g.lineTo(0.1 * k, 0.01 * k); g.fill(); g.restore(); }
  if (acc.includes('trophy')) { const pe = arms[0].end; g.save(); g.translate(pe[0], pe[1]); g.fillStyle = '#e6b02a'; g.fillRect(-0.02 * k, 0.0, 0.04 * k, 0.07 * k); g.fillRect(-0.07 * k, 0.0, 0.14 * k, 0.03 * k); g.beginPath(); g.moveTo(-0.09 * k, 0.2 * k); g.lineTo(0.09 * k, 0.2 * k); g.lineTo(0.05 * k, 0.07 * k); g.lineTo(-0.05 * k, 0.07 * k); g.fill(); g.strokeStyle = '#e6b02a'; g.lineWidth = 0.02 * k; g.beginPath(); g.arc(-0.095 * k, 0.15 * k, 0.04 * k, 0, 7); g.stroke(); g.beginPath(); g.arc(0.095 * k, 0.15 * k, 0.04 * k, 0, 7); g.stroke(); g.restore(); }
  if (acc.includes('phone')) { const pe = arms[0].end, pc = look.phoneColor || [90, 200, 255]; C.glow(pe[0], pe[1] + 0.05 * k, 0.55 * k, pc, 0.75); C.glow(head[0] + fc * 0.1 * k, head[1] - 0.02 * k, 0.45 * k, pc, 0.35); g.save(); g.translate(pe[0], pe[1] + 0.04 * k); g.rotate(-fc * 0.35); C.rrect(-0.045 * k, -0.01 * k, 0.09 * k, 0.17 * k, 0.015 * k, '#0b1018'); C.rrect(-0.036 * k, 0.0, 0.072 * k, 0.15 * k, 0.01 * k, rgb(pc)); g.restore(); }
  if (acc.includes('scarf')) { const cc = look.scarfColor || [220, 60, 50]; tube(chest, neck, 0.1 * k, { ...pal, base: cc, mid: cc.map(q => Math.min(255, q * 1.25)), hi: cc.map(q => Math.min(255, q * 1.6)) }, ex, fg); C.poly([[neck[0], neck[1] - 0.03 * k], [neck[0] - fc * (0.3 + 0.25 * clamp((o.speed || 0) / 3)) * k, neck[1] - 0.1 * k + Math.sin((o.t || 0) * 8) * 0.04 * k], [neck[0] - fc * 0.05 * k, neck[1] - 0.1 * k]], rgb(cc)); }
  const hk = look.headK || 1; ball(head[0], head[1], 0.155 * k * hk, pal, ex, fg);
  const at = (u, v) => [head[0] + hd[0] * u * k + fw[0] * v * k, head[1] + hd[1] * u * k + fw[1] * v * k];
  if (acc.includes('demon')) { const q = (u, v) => at(u * hk, v * hk), hc = [235, 235, 245]; C.poly([q(0.1, -0.11), q(0.12, -0.03), q(0.17, -0.07), q(0.26, -0.03), q(0.2, 0.0)], 'rgb(235,235,245)'); C.poly([q(0.1, 0.04), q(0.12, 0.12), q(0.17, 0.1), q(0.26, 0.13), q(0.19, 0.15)], 'rgb(235,235,245)');
    for (const [u, v] of [[0.045, 0.1], [0.04, 0.025]]) { const e = q(u, v); C.glow(e[0], e[1], 0.11 * k * hk, [255, 40, 40], 0.7); C.circ(e[0], e[1], 0.034 * k * hk, 'rgb(255,48,40)'); C.circ(e[0] + fw[0] * 0.006 * k + hd[0] * 0.01 * k, e[1] + 0.008 * k, 0.01 * k, 'rgb(255,200,190)'); }
    C.poly([q(-0.01, 0.06), q(-0.01, 0.2), q(-0.13, 0.19), q(-0.14, 0.05)], 'rgb(8,6,10)'); const z = []; for (let i = 0; i < 8; i++) z.push(q(-0.01 + (i % 2 ? -0.035 : 0), 0.06 + i * 0.02)); z.push(q(-0.01, 0.2), q(-0.01, 0.06)); C.poly(z, rgb(hc)); const z2 = []; for (let i = 0; i < 8; i++) z2.push(q(-0.14 + (i % 2 ? 0.035 : 0), 0.05 + i * 0.02)); z2.push(q(-0.14, 0.19), q(-0.14, 0.05)); C.poly(z2, rgb(hc)); }
  if (acc.includes('glasses')) { const p = at(0.02, 0.11); C.circ(p[0], p[1], 0.05 * k, '#0a0a10'); C.lin(p[0], p[1], at(0.03, -0.12)[0], at(0.03, -0.12)[1], 0.018 * k, '#0a0a10'); C.circ(p[0] - fw[0] * 0.012 * k + hd[0] * 0.015 * k, p[1] + 0.015 * k, 0.018 * k, 'rgba(255,255,255,.6)'); }
  if (acc.includes('tophat')) { const hc = look.hatColor || [20, 20, 28], c0 = at(0.135, 0), q = (u, v) => at(0.135 + u, v); C.poly([q(0, -0.2), q(0, 0.2), q(0.03, 0.2), q(0.03, -0.2)], rgb(hc)); C.poly([q(0.03, -0.12), q(0.03, 0.12), q(0.27, 0.11), q(0.27, -0.11)], rgb(hc)); C.poly([q(0.04, -0.12), q(0.04, 0.12), q(0.075, 0.12), q(0.075, -0.12)], rgb(look.hatBand || [200, 40, 50])); void c0; }
  if (acc.includes('crown')) { const q = (u, v) => at(0.13 + u, v); C.poly([q(0, -0.1), q(0, 0.1), q(0.1, 0.11), q(0.06, 0.05), q(0.12, 0.0), q(0.06, -0.05), q(0.1, -0.11)], 'rgb(255,205,80)'); g.strokeStyle = '#6a4a10'; g.lineWidth = ex * 0.6; g.stroke(); }
  if (acc.includes('headband')) { const hc = look.hatColor || [210, 30, 40], q = (u, v) => at(0.03 + u, v), w = Math.sin((o.t || 0) * 9 + (o.x || 0)) * 0.03 * k * (0.5 + clamp((o.speed || 0) / 3)); C.poly([q(0, -0.158), q(0, 0.158), q(0.05, 0.158), q(0.05, -0.158)], rgb(hc)); C.poly([q(0.0, -0.15), q(-0.05, -0.3 - w / k), q(0.05, -0.27 - w / k), q(0.05, -0.15)], rgb(hc)); }
  if (acc.includes('hair')) { const hc = look.hairColor || [92, 54, 30], q = (u, v) => at(0.06 + u, v); C.poly([q(0, -0.2), q(0.07, -0.2), q(0.13, -0.08), q(0.12, 0.06), q(0.14, 0.18), q(0.06, 0.2), q(-0.02, 0.15), q(-0.04, 0)], rgb(hc)); C.poly([q(0.1, 0.14), q(0.16, 0.12), q(0.13, 0.22)], rgb(hc.map(v => v * 0.75))); }
  if (acc.includes('firehelmet')) { const hc = look.hatColor || [236, 238, 244], tr = look.trim || [232, 182, 62], q = (u, v) => at(0.1 + u, v), dk = rgb(hc.map(v => v * 0.74)), P = (u, v) => q(u, v);
    C.poly([q(-0.01, -0.2), q(-0.1, -0.22), q(-0.22, -0.24), q(-0.26, -0.17), q(-0.13, -0.09), q(-0.02, -0.08)], dk);
    g.fillStyle = rgb(hc); g.beginPath(); let s0 = P(-0.02, -0.21); g.moveTo(s0[0], s0[1]); const c1 = P(0.2, -0.2), c2 = P(0.25, 0.12), e1 = P(0.0, 0.21); g.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e1[0], e1[1]); g.closePath(); g.fill();
    C.poly([q(-0.02, 0.2), q(-0.005, 0.33), q(-0.05, 0.32), q(-0.07, 0.19)], dk);
    C.poly([q(0.13, -0.12), q(0.175, -0.1), q(0.18, 0.08), q(0.13, 0.11)], rgb(hc.map(v => v * 0.86)));
    C.poly([q(-0.02, -0.215), q(0.02, -0.205), q(0.025, 0.205), q(-0.02, 0.205)], rgb(tr));
    C.poly([q(0.08, 0.15), q(0.14, 0.16), q(0.15, 0.1), q(0.11, 0.06), q(0.07, 0.1)], rgb(tr.map(v => v * 0.88)));
    if (look.lamp) { const lp = q(0.09, 0.21); C.glow(lp[0], lp[1], 0.2 * k, [255, 240, 190], 0.6); C.circ(lp[0], lp[1], 0.02 * k, '#fff6d0'); } }
  if (acc.includes('climbhelmet')) { const hc = look.hatColor || [226, 60, 52], q = (u, v) => at(u, v), sh2 = () => { g.beginPath(); g.moveTo(...q(-0.015, -0.185)); g.bezierCurveTo(...q(0.2, -0.22), ...q(0.255, 0.1), ...q(0.035, 0.2)); g.lineTo(...q(0.0, 0.2)); g.closePath(); };
    C.lin(...q(0.0, 0.03), ...q(-0.13, 0.075), 0.02 * k, pal.o); C.lin(...q(0.0, -0.09), ...q(-0.13, 0.075), 0.02 * k, pal.o); g.lineJoin = 'round'; g.strokeStyle = pal.o; g.lineWidth = 0.045 * k; sh2(); g.stroke(); const l = q(0.14, -0.08), G = g.createRadialGradient(l[0], l[1], 0.01 * k, l[0], l[1], 0.3 * k); G.addColorStop(0, rgb(hc.map(v => Math.min(255, v * 1.35 + 25) * fg))); G.addColorStop(0.5, rgb(hc.map(v => v * fg))); G.addColorStop(1, rgb(hc.map(v => v * 0.62 * fg))); g.fillStyle = G; sh2(); g.fill();
    for (const v of [-0.07, -0.005, 0.06]) C.lin(...q(0.095, v), ...q(0.125, v + 0.02), 0.022 * k, rgb(hc.map(z => z * 0.35))); C.lin(...q(0.012, -0.17), ...q(0.02, 0.18), 0.02 * k, rgb(hc.map(z => z * 0.5))); const e = q(0.055, 0.2); C.circ(e[0], e[1], 0.042 * k, pal.o); C.circ(e[0], e[1], 0.027 * k, '#fff3c4'); C.glow(e[0], e[1], 0.2 * k, [255, 236, 180], 0.6); }
  if (acc.includes('racehelmet')) raceHelmet(head[0], head[1], 0.195 * k, hd, fw, { color: look.hatColor, emblem: look.emblem, dm: fg });
  if (acc.includes('cap') && look.lamp) { const lp = at(0.15, 0.19); C.glow(lp[0], lp[1], 0.2 * k, [255, 240, 190], 0.6); C.circ(lp[0], lp[1], 0.02 * k, '#fff6d0'); }
  if (acc.includes('cap')) { const hc = look.hatColor || [200, 40, 50], q = (u, v) => at(0.1 + u, v); C.poly([q(0, -0.16), q(0.07, -0.16), q(0.12, 0), q(0.1, 0.15), q(0.0, 0.2)], rgb(hc)); C.poly([q(0.02, 0.1), q(0.03, 0.27), q(0.0, 0.27)], rgb(hc.map(q2 => q2 * 0.7))); }
  return { head, chest, hip, sh, arms, legs };
}

// ---- poses (local metres: x forward, y up; origin = feet on ground) ----
export const idleP = (t = 0) => ({ hip: [0, 0.86 + 0.004 * Math.sin(t * 2.2)], lean: 0.02, tilt: 0, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.02, 0.72], [0.07, 0.74]] });
export function walkP(d, run = false) {
  const S_ = run ? 0.42 : 0.27, ph = d / (4 * S_), feet = [], hands = [], hy = (run ? 0.79 : 0.83) + 0.016 * Math.abs(Math.cos(2 * Math.PI * ph));
  for (let i = 0; i < 2; i++) { let u = (ph + i * 0.5) % 1; if (u < 0) u += 1; let x, y = 0; if (u < 0.5) x = S_ - 4 * S_ * u; else { const w = (u - 0.5) * 2; x = -S_ + 2 * S_ * eIO(w); y = (run ? 0.3 : 0.12) * Math.sin(Math.PI * w); } feet.push([x, y]); const s = Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI); hands.push(run ? [0.1 + 0.28 * s, 0.98 - 0.12 * Math.abs(s)] : [0.02 + 0.26 * s, 0.74]); }
  return { hip: [0, hy], lean: run ? 0.26 : 0.06, tilt: run ? -0.18 : -0.03, feet, hands };
}
export const blendP = (A, B, w) => ({ hip: mixa(A.hip, B.hip, w), lean: lerp(A.lean, B.lean, w), tilt: lerp(A.tilt || 0, B.tilt || 0, w), feet: mixa(A.feet, B.feet, w), hands: mixa(A.hands, B.hands, w) });
export const POSE = {
  slip: { hip: [-0.05, 0.8], lean: -0.12, tilt: 0.1, feet: [[0.25, 0.03], [-0.1, 0]], hands: [[-0.38, 1.18], [0.48, 1.32]] },
  super: { hip: [0.04, 0.4], lean: 0.55, tilt: -0.45, feet: [[0.32, 0], [-0.34, 0.04]], hands: [[0.52, 0.03], [-0.32, 0.6]] },
  tuck: { hip: [0, 0.9], lean: 0.5, tilt: 0.2, feet: [[0.22, 0.58], [0.05, 0.52]], hands: [[0.3, 0.72], [0.12, 0.66]] },
  kneel: { hip: [0.02, 0.46], lean: 0.38, tilt: -0.25, feet: [[0.3, 0], [-0.3, 0.05]], hands: [[0.3, 0.52], [0.18, 0.5]] },
  jump: { hip: [0, 0.95], lean: 0.24, tilt: -0.15, feet: [[0.3, 0.32], [-0.22, 0.26]], hands: [[-0.15, 1.02], [0.32, 1.16]] },
  sit: { hip: [0, 0.5], lean: 0.04, tilt: 0.02, feet: [[0.42, 0], [0.56, 0]], hands: [[0.34, 0.8], [0.46, 0.8]] },
  celebrate: { hip: [0, 0.88], lean: -0.1, tilt: -0.15, feet: [[-0.14, 0], [0.16, 0]], hands: [[0.1, 1.86], [-0.08, 1.9]] },
  wave: { hip: [0, 0.86], lean: 0.0, tilt: 0.0, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.3, 1.62], [0.07, 0.74]] },
  point: { hip: [0, 0.86], lean: 0.05, tilt: 0.0, feet: [[-0.1, 0], [0.14, 0]], hands: [[0.62, 1.32], [0.07, 0.74]] },
  think: { hip: [0, 0.86], lean: 0.03, tilt: 0.1, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.2, 1.42], [0.07, 0.74]] },
  crouch: { hip: [-0.02, 0.62], lean: 0.3, tilt: -0.2, feet: [[0.22, 0], [-0.16, 0]], hands: [[0.34, 0.7], [0.25, 0.64]] },
  scroll: { hip: [0, 0.86], lean: 0.1, tilt: 0.38, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.34, 1.12], [0.27, 1.07]] },
  punch: { hip: [0.05, 0.84], lean: 0.2, tilt: -0.05, feet: [[0.28, 0], [-0.3, 0]], hands: [[0.78, 1.3], [0.1, 1.0]] },
  shove: { hip: [0.06, 0.84], lean: 0.3, tilt: -0.1, feet: [[0.32, 0], [-0.28, 0]], hands: [[0.66, 1.2], [0.58, 1.12]] },
  hang: { hip: [0, -0.62], lean: 0.0, tilt: 0.0, feet: [[-0.1, -1.46], [0.12, -1.5]], hands: [[0.16, 0.1], [0.3, 0.07]] },
  pull: { hip: [-0.12, 0.78], lean: -0.3, tilt: 0.08, feet: [[0.3, 0], [-0.22, 0]], hands: [[0.58, 0.55], [0.46, 0.5]] },
  brawl: { hip: [0.05, 0.84], lean: 0.22, tilt: -0.05, feet: [[0.28, 0], [-0.3, 0]], hands: [[0.6, 1.25], [0.5, 1.15]] },
  kick: { hip: [-0.1, 0.9], lean: -0.25, tilt: 0.1, feet: [[0.95, 0.95], [-0.25, 0]], hands: [[-0.35, 1.35], [0.45, 1.25]] },
  guard: { hip: [0, 0.8], lean: 0.12, tilt: 0.0, feet: [[0.28, 0], [-0.3, 0]], hands: [[0.4, 1.38], [0.32, 1.28]] },
  cast: { hip: [0, 0.82], lean: 0.05, tilt: 0.0, feet: [[0.3, 0], [-0.32, 0]], hands: [[0.78, 1.32], [0.72, 1.22]] },
  lie: { hip: [-0.5, 0.17], lean: -1.5, tilt: 0.12, feet: [[0.55, 0.1], [0.62, 0.08]], hands: [[-0.2, 0.27], [-0.14, 0.28]] },
  hold: { hip: [0, 0.86], lean: 0.03, tilt: 0.0, feet: [[-0.1, 0], [0.12, 0]], hands: [[0.3, 1.0], [0.2, 0.98]] },
};
