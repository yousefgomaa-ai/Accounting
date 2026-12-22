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
function drawRows(cf, t, k0, k1) {
  const g = C.g, rows = cf.rows ?? 36, dz = cf.dz ?? 1, pz = cf.pz ?? 0.11, hor = C.CAM.hor, sp = cf.sp ?? 0.85, dir = cf.dir ?? -1, speed = cf.speed ?? 1.5, span = cf.x1 - cf.x0, fogc = cf.fog || [10, 10, 18], base = cf.col || [66, 72, 104];
  for (let k = k1 - 1; k >= k0; k--) {
    const zk = (cf.z0 ?? 1) + k * dz, f = 1 / (1 + zk * pz), fw = 1 - Math.exp(-zk * (cf.fogK ?? 0.1));
    C.setLayer(f, hor);
    const [va, vb] = C.visX(f), n = Math.ceil(span / sp), body = mix(base.map(v => v * (0.88 + 0.24 * rnd(k + 5))), fogc, fw), white = mix([245, 246, 252], fogc, fw * 0.8), band = mix([214, 32, 44], fogc, fw * 0.75);
    const lw = 0.075, groups = { b: [], w: [] };
    for (let j = 0; j < n; j++) {
      const id = k * 997 + j, thr = rnd(id + 0.31), spd = speed * (0.9 + 0.2 * rnd(id + 3)), b0 = j * sp + (rnd(id) - 0.5) * sp * 0.7, pos = te => cf.x0 + ((((b0 + dir * spd * te) % span) + span) % span);
      let tf = freeTime(cf, thr); if (cf.wave) tf = Math.min(tf, waveTime(cf, id, zk, pos));
      const te = Math.min(t, tf), free = t >= tf; let x = pos(te), dy = 0, ph = free ? 0.95 : x * 6.9 + id;
      if (cf.edge != null && !free) { const dt = (cf.edge - x) / spd; if (dt > 0) { if (dt > 2.4) continue; dy = -9 * dt * dt; ph = x * 6.9 + dt * 26 + id; } }
      if (x < va - 1 || x > vb + 1) continue;
      groups[free ? 'w' : 'b'].push([x, ph, id, dy]);
    }
    for (const key of ['b', 'w']) {
      const L = groups[key]; if (!L.length) continue; const col = key === 'w' ? white : body;
      g.strokeStyle = C.rgb(col); g.lineWidth = lw * (key === 'w' ? 1.3 : 1); g.lineCap = 'round'; g.beginPath();
      for (const [x, ph, id, dy] of L) { const s = Math.sin(ph), s2 = Math.sin(ph + Math.PI), h = 1.0 + dy + 0.1 * (rnd(id + 7) - 0.5), f0 = dy; g.moveTo(x, h); g.lineTo(x + 0.25 * s * 0.5, f0); g.moveTo(x, h); g.lineTo(x + 0.25 * s2 * 0.5, f0); g.moveTo(x, h); g.lineTo(x, h + 0.52); g.moveTo(x, h + 0.46); g.lineTo(x + 0.22 * s2 * 0.6, h + 0.12); g.moveTo(x, h + 0.46); g.lineTo(x + 0.22 * s * 0.6, h + 0.12); }
      g.stroke(); g.fillStyle = C.rgb(col); g.beginPath();
      for (const [x, , id, dy] of L) { const h = 1.0 + dy + 0.1 * (rnd(id + 7) - 0.5); g.moveTo(x + 0.16, h + 0.72); g.arc(x, h + 0.72, 0.16, 0, 7); } g.fill();
      if (key === 'b' && cf.phone) { const pc = mix(cf.phoneColor || [90, 200, 255], fogc, fw * 0.5); g.fillStyle = C.rgb(pc); g.beginPath(); for (const [x, , id, dy] of L) { const h = 1.0 + dy + 0.1 * (rnd(id + 7) - 0.5); g.rect(x + 0.14, h + 0.3, 0.1, 0.17); } g.fill(); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = C.rgb(pc, 0.08 * (1 - fw * 0.5)); g.beginPath(); for (const [x, , id, dy] of L) { const h = 1.0 + dy + 0.1 * (rnd(id + 7) - 0.5); g.moveTo(x + 0.19 + 0.45, h + 0.38); g.arc(x + 0.19, h + 0.38, 0.45, 0, 7); } g.fill(); g.restore(); }
      if (key === 'b' && cf.band !== false && !cf.phone) { g.fillStyle = C.rgb(band); g.beginPath(); for (const [x, , id, dy] of L) { const h = 1.0 + dy + 0.1 * (rnd(id + 7) - 0.5); g.rect(x - 0.17, h + 0.74, 0.34, 0.075); } g.fill(); }
    }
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

export function drawEdge(cf) {
  const g = C.g, s = C.CAM.s, hy = 960 + s * (C.CAM.y - C.CAM.hor), yg = 960 + s * C.CAM.y, xe = C.VIEW.cx - s * (C.CAM.x - cf.edge), vx = C.VIEW.cx;
  if (yg <= hy + 1) return; const k = (C.H - hy) / (yg - hy), p2 = [vx + (xe - vx) * k, C.H];
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createLinearGradient(0, hy, 0, C.H); gr.addColorStop(0, '#05060e'); gr.addColorStop(1, '#010104'); g.fillStyle = gr; g.beginPath(); g.moveTo(-6000, hy); g.lineTo(vx, hy); g.lineTo(p2[0], p2[1]); g.lineTo(-6000, C.H); g.fill();
  const gl = g.createLinearGradient(xe - 400, 0, xe, 0); g.strokeStyle = 'rgba(190,210,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(vx, hy); g.lineTo(p2[0], p2[1]); g.stroke(); g.strokeStyle = 'rgba(190,210,255,.10)'; g.lineWidth = 14; g.stroke(); g.restore();
}
