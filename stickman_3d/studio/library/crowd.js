// Depth crowd field: hundreds/thousands of lightweight marching figures in perspective rows (fog + depth-of-field).
// scene.crowd = { x0, x1, rows, dz, pz, hor, z0, sp, speed, dir, col, band, fog:[r,g,b], freed:[[t,frac]..], blurFrom, density }
import * as C from '../engine/core.js';
const { rnd, lerp, clamp } = C;
let OC = null;
const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
function freeTime(cf, thr) { const ks = cf.freed || []; if (!ks.length) return 1e9; if (thr <= ks[0][1]) return ks[0][0]; for (let i = 1; i < ks.length; i++) if (thr <= ks[i][1]) { const [t0, f0] = ks[i - 1], [t1, f1] = ks[i]; return f1 === f0 ? t1 : lerp(t0, t1, (thr - f0) / (f1 - f0)); } return 1e9; }
function drawRows(cf, t, k0, k1) {
  const g = C.g, rows = cf.rows ?? 36, dz = cf.dz ?? 1, pz = cf.pz ?? 0.11, hor = C.CAM.hor, sp = cf.sp ?? 0.85, dir = cf.dir ?? -1, speed = cf.speed ?? 1.5, span = cf.x1 - cf.x0, fogc = cf.fog || [10, 10, 18], base = cf.col || [66, 72, 104];
  for (let k = k1 - 1; k >= k0; k--) {
    const zk = (cf.z0 ?? 1) + k * dz, f = 1 / (1 + zk * pz), fw = 1 - Math.exp(-zk * (cf.fogK ?? 0.1));
    C.setLayer(f, hor);
    const [va, vb] = C.visX(f), n = Math.ceil(span / sp), body = mix(base.map(v => v * (0.88 + 0.24 * rnd(k + 5))), fogc, fw), white = mix([245, 246, 252], fogc, fw * 0.8), band = mix([214, 32, 44], fogc, fw * 0.75);
    const lw = 0.075, groups = { b: [], w: [] };
    for (let j = 0; j < n; j++) {
      const id = k * 997 + j, thr = rnd(id + 0.31), tf = freeTime(cf, thr), te = Math.min(t, tf), free = t >= tf;
      let x = cf.x0 + ((((j * sp + (rnd(id) - 0.5) * sp * 0.7 + dir * speed * te * (0.9 + 0.2 * rnd(id + 3))) % span) + span) % span);
      if (x < va - 1 || x > vb + 1) continue;
      groups[free ? 'w' : 'b'].push([x, free ? 0.95 : x * 6.9 + id, id]);
    }
    for (const key of ['b', 'w']) {
      const L = groups[key]; if (!L.length) continue; const col = key === 'w' ? white : body;
      g.strokeStyle = C.rgb(col); g.lineWidth = lw * (key === 'w' ? 1.3 : 1); g.lineCap = 'round'; g.beginPath();
      for (const [x, ph, id] of L) { const s = Math.sin(ph), s2 = Math.sin(ph + Math.PI), h = 1.0 + 0.1 * (rnd(id + 7) - 0.5); g.moveTo(x, h); g.lineTo(x + 0.25 * s * 0.5, 0.0); g.moveTo(x, h); g.lineTo(x + 0.25 * s2 * 0.5, 0.0); g.moveTo(x, h); g.lineTo(x, h + 0.52); g.moveTo(x, h + 0.46); g.lineTo(x + 0.22 * s2 * 0.6, h + 0.12); g.moveTo(x, h + 0.46); g.lineTo(x + 0.22 * s * 0.6, h + 0.12); }
      g.stroke(); g.fillStyle = C.rgb(col); g.beginPath();
      for (const [x, , id] of L) { const h = 1.0 + 0.1 * (rnd(id + 7) - 0.5); g.moveTo(x + 0.16, h + 0.72); g.arc(x, h + 0.72, 0.16, 0, 7); } g.fill();
      if (key === 'b' && cf.phone) { const pc = mix(cf.phoneColor || [90, 200, 255], fogc, fw * 0.5); g.fillStyle = C.rgb(pc); g.beginPath(); for (const [x, , id] of L) { const h = 1.0 + 0.1 * (rnd(id + 7) - 0.5); g.rect(x + 0.14, h + 0.3, 0.1, 0.17); } g.fill(); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = C.rgb(pc, 0.08 * (1 - fw * 0.5)); g.beginPath(); for (const [x, , id] of L) { const h = 1.0 + 0.1 * (rnd(id + 7) - 0.5); g.moveTo(x + 0.19 + 0.45, h + 0.38); g.arc(x + 0.19, h + 0.38, 0.45, 0, 7); } g.fill(); g.restore(); }
      if (key === 'b' && cf.band !== false && !cf.phone) { g.fillStyle = C.rgb(band); g.beginPath(); for (const [x, , id] of L) { const h = 1.0 + 0.1 * (rnd(id + 7) - 0.5); g.rect(x - 0.17, h + 0.74, 0.34, 0.075); } g.fill(); }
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
