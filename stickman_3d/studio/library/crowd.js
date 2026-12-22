// Depth crowd field: hundreds/thousands of lightweight marching figures in perspective rows (fog + depth-of-field).
// scene.crowd = { x0, x1, rows, dz, pz, hor, z0, sp, speed, dir, col, band, fog:[r,g,b], freed:[[t,frac]..], blurFrom, density }
import * as C from '../engine/core.js';
const { rnd, lerp, clamp } = C;
let OC = null;
const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
function freeTime(cf, thr) { const ks = cf.freed || []; if (!ks.length) return 1e9; if (thr <= ks[0][1]) return ks[0][0]; for (let i = 1; i < ks.length; i++) if (thr <= ks[i][1]) { const [t0, f0] = ks[i - 1], [t1, f1] = ks[i]; return f1 === f0 ? t1 : lerp(t0, t1, (thr - f0) / (f1 - f0)); } return 1e9; }
const WC = new WeakMap();
function hx(path, t) { if (t <= path[0][0]) return path[0][1]; for (let i = 1; i < path.length; i++) if (t < path[i][0]) return lerp(path[i - 1][1], path[i][1], (t - path[i - 1][0]) / (path[i][0] - path[i - 1][0])); return path[path.length - 1][1]; }
function waveTime(cf, id, zk, pos) {
  let m = WC.get(cf); if (!m) { m = new Map(); WC.set(cf, m); } if (m.has(id)) return m.get(id);
  const w = cf.wave, path = w.path || [[0, w.x ?? 0]]; let res = 1e9;
  for (let t = w.t0; t < w.t0 + 45; t += 0.2) { if (Math.hypot(pos(t) - hx(path, t), zk * (w.zs ?? 1)) <= (w.r0 ?? 1.5) + w.v * (t - w.t0)) { res = t + rnd(id + 11) * 0.3; break; } }
  m.set(id, res); return res;
}
import { drawFig, walkP, idleP, POSE } from '../engine/figure.js';
import { resolveLook } from './characters.js';
const SS = 200, SW = Math.round(1.7 * SS), SH = Math.round(2.15 * SS), OX = SW / 2, OY = Math.round(2.05 * SS), NF = 10, NFOG = 5, SP = new WeakMap();
function sprites(cf) {
  let r = SP.get(cf); if (r) return r; const prev = C.g, fogc = cf.fog || [10, 10, 18];
  const lookB = resolveLook({ look: cf.look || (cf.phone ? 'crowd_phone' : 'crowd_shadow') }), lookW = resolveLook({ look: cf.freeLook || 'hero_white' });
  const make = (look, P, fl) => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; const q = c.getContext('2d'); q.setTransform(SS, 0, 0, -SS, OX, OY); C.bindG(q); drawFig(P, { x: 0, y: 0, k: 1, face: 1, look, t: 0, speed: 1 }); if (fl > 0) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = C.rgb(fogc, 0.92 * fl / (NFOG - 1)); q.fillRect(0, 0, SW, SH); } return c; };
  r = { b: [], w: [], f: [], wb: [], r: [] }; const lookR = resolveLook({ look: cf.redLook || 'rival_red' });
  for (let fl = 0; fl < NFOG; fl++) { if (cf.camps) { r.wb[fl] = []; r.r[fl] = []; for (let i = 0; i < NF; i++) { r.wb[fl].push(make(lookW, walkP(i / NF * 1.08, true), fl)); r.r[fl].push(make(lookR, walkP(i / NF * 1.08, true), fl)); } } r.b[fl] = []; for (let i = 0; i < NF; i++) r.b[fl].push(make(lookB, walkP(i / NF * 1.08, false), fl)); r.w[fl] = make(lookW, idleP(0), fl); r.f[fl] = make(lookB, POSE.jump, fl); }
  C.bindG(prev); SP.set(cf, r); return r;
}
function drawRows(cf, t, k0, k1) {
  const g = C.g, dz = cf.dz ?? 1, pz = cf.pz ?? 0.11, hor = C.CAM.hor, sp = cf.sp ?? 0.85, dir = cf.dir ?? -1, speed = cf.speed ?? 1.5, span = cf.x1 - cf.x0, fogc = cf.fog || [10, 10, 18], spr = sprites(cf);
  for (let k = k1 - 1; k >= k0; k--) {
    const zk = (cf.z0 ?? 1) + k * dz, f = 1 / (1 + zk * pz), fw = 1 - Math.exp(-zk * (cf.fogK ?? 0.1));
    C.setLayer(f, hor); const M = g.getTransform(), [va, vb] = C.visX(f); g.setTransform(1, 0, 0, 1, 0, 0); const n = Math.ceil(span / sp), lv = Math.min(NFOG - 1, Math.round(fw / 0.92 * (NFOG - 1))), kk = M.a / SS, glowR = [], rings = [];
    for (let j = 0; j < n; j++) {
      const id = k * 997 + j, thr = rnd(id + 0.31), spd = speed * (0.9 + 0.2 * rnd(id + 3)), b0 = j * sp + (rnd(id) - 0.5) * sp * 0.7, pos = te => cf.x0 + ((((b0 + dir * spd * te) % span) + span) % span);
      let tf = freeTime(cf, thr), refusedAt = -1; if (cf.wave) { tf = Math.min(tf, waveTime(cf, id, zk, pos)); if (cf.refuse && tf < 1e8 && rnd(id + 21) < C.keys(cf.refuse, tf)[0]) { refusedAt = tf; tf = 1e9; } }
      if (cf.edge != null && tf < 1e8 && pos(tf) <= cf.edge) tf = 1e9;
      if (cf.camps && t >= cf.camps.t) {
        const K = cf.camps, xs = pos(Math.min(tf, K.t)); if (cf.edge != null && xs <= cf.edge + 0.3) continue;
        const w0 = xs >= K.x, dazed = w0 && xs > K.x + (K.w ?? 1e9), v = K.v ?? 4, tc = K.charge ?? K.t + 2, tz = K.freeze ?? 1e9, gap = dazed ? 0 : Math.max(0, Math.abs(xs - K.x) - 0.5 - rnd(id + 41) * (K.mill ?? 1.2)), mv = Math.min(gap, v * Math.max(0, Math.min(t, tz) - tc - rnd(id + 43) * 1.5)), x2 = xs + (w0 ? -mv : mv);
        if (x2 < va - 1 || x2 > vb + 1) continue;
        const turn = dazed ? 1e9 : K.t + rnd(id + 47) * 1.2, uni = K.unite != null && t >= K.unite + rnd(id + 49) * 2, active = t >= tc && t < tz && !dazed, fr = Math.floor((t * 7 + rnd(id + 5) * NF) % NF);
        const sc2 = (0.95 + 0.1 * rnd(id + 7)) * kk, bob = active ? 0.05 * Math.abs(Math.sin(t * 9 + id)) : 0; let img2;
        if (t < turn && !uni) img2 = spr.b[lv][Math.floor((((xs * dir / 1.08 + rnd(id + 5)) % 1) + 1) % 1 * NF) % NF]; else if (w0 || uni) img2 = active ? spr.wb[lv][fr] : spr.w[lv]; else img2 = spr.r[lv][active ? fr : 0];
        const sx2 = M.a * x2 + M.e, sy2 = M.d * bob + M.f, fl2 = (t < turn && !uni) ? dir < 0 : w0;
        if (fl2) g.drawImage(img2, sx2 + OX * sc2, sy2 - OY * sc2, -SW * sc2, SH * sc2); else g.drawImage(img2, sx2 - OX * sc2, sy2 - OY * sc2, SW * sc2, SH * sc2);
        continue;
      }
      const te = Math.min(t, tf), free = t >= tf, x = pos(te); let dy = 0, falling = false;
      if (cf.edge != null && !free) { const dt = (cf.edge - x) / spd; if (dt > 0) { if (dt > 2.4) continue; dy = -9 * dt * dt; falling = true; } }
      let alV = 1; if (cf.vanish) { const V = cf.vanish, uV = clamp((t - V.t - rnd(id + 61) * (V.delay ?? 0.5)) / (V.dur ?? 1)); if (uV >= 1) continue; alV = 1 - uV * uV; dy += uV * uV * (V.rise ?? 4) * (0.6 + rnd(id + 63)); }
      if (x < va - 1 || x > vb + 1) continue;
      if (refusedAt >= 0 && t >= refusedAt && t < refusedAt + 0.8) rings.push(M.a * x + M.e, M.d * dy + M.f - 1.75 * M.a * (0.95 + 0.1 * rnd(id + 7)), (t - refusedAt) / 0.8);
      g.globalAlpha = alV; const sx = M.a * x + M.e, sy = M.d * dy + M.f, sc = (0.95 + 0.1 * rnd(id + 7)) * kk; let img, flip = dir < 0;
      if (free) { img = spr.w[lv]; flip = rnd(id + 13) > 0.5; } else if (falling) img = spr.f[lv]; else { img = spr.b[lv][Math.floor((((x * dir / 1.08 + rnd(id + 5)) % 1) + 1) % 1 * NF) % NF]; if (cf.phone) glowR.push(sx, sy - 1.3 * M.a); }
      if (falling) { const dtf = (cf.edge - x) / spd; g.save(); g.translate(sx, sy - 1.0 * M.a); g.rotate(dir * dtf * 1.5 * (1 + rnd(id + 17))); g.translate(0, 1.0 * M.a); if (flip) g.drawImage(img, OX * sc, -OY * sc, -SW * sc, SH * sc); else g.drawImage(img, -OX * sc, -OY * sc, SW * sc, SH * sc); g.restore(); }
      else if (flip) g.drawImage(img, sx + OX * sc, sy - OY * sc, -SW * sc, SH * sc); else g.drawImage(img, sx - OX * sc, sy - OY * sc, SW * sc, SH * sc);
    }
    g.globalAlpha = 1;
    if (rings.length) { g.save(); g.lineWidth = Math.max(1.5, 0.05 * M.a); for (let q = 0; q < rings.length; q += 3) { g.strokeStyle = `rgba(255,70,70,${0.9 * (1 - rings[q + 2])})`; g.beginPath(); g.arc(rings[q], rings[q + 1], (0.25 + 0.6 * rings[q + 2]) * M.a, 0, 7); g.stroke(); } g.restore(); }
    if (cf.phone && glowR.length) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.fillStyle = C.rgb(cf.phoneColor || [90, 200, 255], 0.07 * (1 - fw * 0.6)); g.beginPath(); const R = 0.45 * M.a; for (let q = 0; q < glowR.length; q += 2) { g.moveTo(glowR[q] + R, glowR[q + 1]); g.arc(glowR[q], glowR[q + 1], R, 0, 7); } g.fill(); g.restore(); }
  }
}
export function drawCrowd(cf, t) {
  const rows = cf.rows ?? 36, bf = cf.blurFrom ?? Math.floor(rows * 0.55), gM = C.g;
  if (bf < rows) {
    if (!OC) { OC = document.createElement('canvas'); OC.width = C.W; OC.height = C.H; }
    const og = OC.getContext('2d'); og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, C.W, C.H); C.bindG(og); drawRows(cf, t, bf, rows); C.bindG(gM);
    gM.save(); gM.setTransform(1, 0, 0, 1, 0, 0); gM.filter = `blur(${cf.blur ?? 2.2}px)`; gM.drawImage(OC, 0, 0); gM.restore();
  }
  drawRows(cf, t, 0, bf);
}

export function drawBeacon(b, t) {
  const a = C.keys(b.a, t)[0]; if (a <= 0.003) return; const g = C.g, R = C.keys(b.r, t)[0] * (1 + 0.04 * Math.sin(t * 6)), w = clamp((t - (b.gold ?? 1e9)) / 1.2), col = mix(b.color || [90, 200, 255], b.color2 || [255, 200, 90], w);
  C.setLayer(b.f ?? 0.05, C.CAM.hor); const M = g.getTransform(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const sx = M.a * b.x + M.e, sy = M.f - (b.h ?? 0) * 100 * (b.f ?? 0.05) * M.a / (b.f ?? 0.05) * 0.01; g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, R); gr.addColorStop(0, C.rgb(col, a)); gr.addColorStop(0.3, C.rgb(col, a * 0.45)); gr.addColorStop(1, C.rgb(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, C.W, C.H);
  g.fillStyle = C.rgb([255, 255, 255], a * 0.8); g.beginPath(); g.arc(sx, sy, Math.max(3, R * 0.06), 0, 7); g.fill(); g.restore();
}
export function drawEdge(cf) {
  const g = C.g, s = C.CAM.s, hy = 960 + s * (C.CAM.y - C.CAM.hor), yg = 960 + s * C.CAM.y, xe = C.VIEW.cx - s * (C.CAM.x - cf.edge), vx = C.VIEW.cx;
  if (yg <= hy + 1) return; const k = (C.H - hy) / (yg - hy), p2 = [vx + (xe - vx) * k, C.H];
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createLinearGradient(0, hy, 0, C.H); gr.addColorStop(0, '#05060e'); gr.addColorStop(1, '#010104'); g.fillStyle = gr; g.beginPath(); g.moveTo(-6000, hy); g.lineTo(vx, hy); g.lineTo(p2[0], p2[1]); g.lineTo(-6000, C.H); g.fill();
  const gl = g.createLinearGradient(xe - 400, 0, xe, 0); g.strokeStyle = 'rgba(190,210,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(vx, hy); g.lineTo(p2[0], p2[1]); g.stroke(); g.strokeStyle = 'rgba(190,210,255,.10)'; g.lineWidth = 14; g.stroke(); g.restore();
}
