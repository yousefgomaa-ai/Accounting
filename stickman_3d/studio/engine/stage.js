// ENGINE 2 – cinematography + staging: automatic camera, held objects, speech bubbles.
import * as C from './core.js';
import { OBJECTS } from '../library/objects.js';
import { layout, drawText, backOut } from './text.js';
const { clamp, lerp, eIO } = C;
export const SHOTS = { wide: { s: 185, feet: 1450, ar: 'لقطة واسعة' }, full: { s: 300, feet: 1500, ar: 'الجسم كامل' }, medium: { s: 395, feet: 1570, ar: 'متوسطة' }, close: { s: 560, head: 900, ar: 'قريبة' }, extreme: { s: 760, head: 930, ar: 'قريبة جدًا' } };

export function camera2(world, sc) {
  const c = sc.camera || {}, list = (c.shots || [{ t: 0, ...c }]).map(s => ({ t: 0, ...s })).sort((a, b) => a.t - b.t);
  for (const s of list) if (s.shot && !SHOTS[s.shot]) throw new Error(`scene "${sc.id}": unknown shot "${s.shot}" (known: ${Object.keys(SHOTS).join(', ')})`);
  const actors = world.A.filter(a => !a.extra);
  // where an actor "belongs" at time t – people walking in/out do not drag the camera with them
  const spot = (a, t) => { const S = world.segs[a.id], s = S.find(q => t < q.b) || S[S.length - 1], act = s.st.act, last = s === S[S.length - 1]; if (s.off) { const n = S.find(q => q.st.act === 'enter'); return { x: n ? n.x1 : s.x1, y: s.y0 }; } if (act === 'enter') return { x: s.x1, y: s.y1 }; if (act === 'exit') return last && t > s.a + 0.25 && actors.length > 1 ? null : { x: s.x0, y: s.y0 }; const x = world.xOf(a.id, t), u = clamp((t - s.a) / (s.b - s.a)); return { x, y: lerp(s.y0, s.y1, u) }; };
  const raw = (S, t) => {
    const def = SHOTS[S.shot || 'full'], ids = S.on && S.on !== 'all' ? [].concat(S.on) : null, pts = [];
    if (ids) for (const id of ids) { const a = world.by[id]; if (a) pts.push({ ...(spot(a, t) || { x: (S => S[S.length - 1].x0)(world.segs[id]), y: 0 }), K: a.K }); else { const x = world.xOf(id, t); if (x == null) throw new Error(`scene "${sc.id}": camera target "${id}" not found`); pts.push({ x, y: 0, K: 0.9 }); } }
    else for (const a of actors) { if ((a.from != null && t < a.from - 0.3) || (a.until != null && t > a.until)) continue; const p = spot(a, t); if (p) pts.push({ ...p, K: a.K }); }
    if (!pts.length) pts.push({ x: S.x ?? 0, y: 0, K: 1 });
    const x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)), top = Math.max(...pts.map(p => p.y + 1.72 * p.K)), km = Math.max(...pts.map(p => p.K));
    let s = (S.zoom && !Array.isArray(S.zoom) ? S.zoom : def.s / (def.head ? clamp(km, 0.6, 1.15) : clamp(km, 0.82, 1.2))); if (!S.zoom) { s = Math.min(s, 1080 * 0.86 / (x1 - x0 + 1.25), 1050 / Math.max(0.5, top - y0)); } s = Math.max(s, 70);
    const y = S.y ?? (def.head ? top - 0.17 * km + (def.head - 960) / s : y0 + (def.feet - 960) / s); return [S.x ?? (x0 + x1) / 2 + (S.dx || 0), y + (S.dy || 0), Math.log(s)];
  };
  const smooth = (S, t) => { if (S.x != null && S.y != null && S.zoom) return raw(S, t); const o = [0, 0, 0]; let n = 0; for (let i = -4; i <= 4; i++) { const w = 5 - Math.abs(i), q = raw(S, Math.max(0, t + i * 0.14)); for (let k = 0; k < 3; k++) o[k] += q[k] * w; n += w; } return o.map(v => v / n); };
  return t => {
    let i = 0; while (i < list.length - 1 && t >= list[i + 1].t) i++; const S = list[i]; let v = smooth(S, t); v[2] += (S.push ?? 0.012) * Math.min(8, t - S.t);
    if (i > 0 && S.move !== 'cut') { const d = S.dur ?? 0.9, u = (t - S.t) / d; if (u < 1) { const P = list[i - 1], w = eIO(u), p = smooth(P, t); p[2] += (P.push ?? 0.012) * Math.min(8, t - P.t); v = v.map((q, k) => lerp(p[k], q, w)); } }
    return { x: v[0], y: v[1], s: Math.exp(v[2]) };
  };
}

export function drawObject(o, t) {
  const g = C.g, O = OBJECTS[o.item]; g.save(); g.globalAlpha *= o.a ?? 1; g.translate(o.x, o.y); if (o.rot) g.rotate(o.rot); const f = Math.abs(o.fc) < 0.1 ? 0.1 * Math.sign(o.fc || 1) : o.fc; g.scale(f * (o.s || 1), (o.s || 1)); if (o.flat) { g.transform(1, 0, 0.35, 0.22, 0, 0); } O.draw(g, t); g.restore();
}

// speech bubbles in screen pixels: wrapped, always inside the frame, never on top of the channel handle or each other
export function bubbles(world, ws, t, scr, o = {}) {
  const g = C.g, act = []; for (const a of world.A) for (const S of a.said || []) { const d = t - S.t; if (d < 0 || d >= S.dur) continue; act.push({ a, S, d }); } act.sort((p, q) => p.S.t - q.S.t); const used = [];
  for (const { a, S, d } of act) {
    const r = ws.st[a.id], j = world.J(r), hold = Object.values(ws.obj).find(q => q.holder === a.id && q.y > j.head[1] - 0.25 && Math.abs(q.x - j.head[0]) < 0.9), [hx, hy] = scr(j.head[0], Math.max(j.head[1] + 0.19 * a.K, hold ? hold.y + 0.42 : -99)), px = S.size || o.size || 50; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const L = layout(S.text, px, 660), w = L.w + 60, h = L.h + 38, vw = C.VIEW.cx * 2;
    const x = clamp(hx, w / 2 + 28, vw - w / 2 - 28); let top = clamp(hy - 44 - h, 104, 1500); for (let k = 0; k < 4; k++) for (const u of used) if (Math.abs(u.x - x) < (u.w + w) / 2 + 12 && top < u.y + u.h + 14 && top + h > u.y - 14) top = u.y - h - 18; if (top < 96) { top = Math.max(...used.map(u => u.y + u.h), 96) + 18; } used.push({ x, y: top, w, h });
    const inn = backOut(d / 0.24), out = clamp((S.dur - d) / 0.14), k = Math.min(inn, 0.6 + 0.4 * out), light = o.style === 'light', loud = S.loud, bg = loud ? '#c9202c' : light ? '#ffffff' : 'rgba(10,10,16,.95)', fg = loud ? '#fff' : light ? '#14141c' : '#fff', tx = clamp(hx, x - w / 2 + 44, x + w / 2 - 44), ax = clamp(hx, 14, vw - 14), ay = Math.max(top + h + 16, hy - 6); g.globalAlpha = out * clamp(d / 0.08);
    const sh = loud ? 3 * Math.sin(t * 60) * Math.exp(-d * 2.5) : 0; g.translate(ax + sh, ay); g.scale(k, k); g.translate(-ax, -ay); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 22; g.shadowOffsetY = 8; g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, top, w, h, 28); g.moveTo(tx - 20, top + h - 2); g.quadraticCurveTo(tx - 4, top + h + (ay - top - h) * 0.5, ax, ay); g.quadraticCurveTo(tx + 14, top + h + (ay - top - h) * 0.4, tx + 20, top + h - 2); g.closePath(); g.fill('nonzero'); g.shadowColor = 'transparent'; if (light && !loud) { g.lineWidth = 5; g.strokeStyle = '#14141c'; g.beginPath(); g.roundRect(x - w / 2, top, w, h, 28); g.stroke(); g.fillStyle = bg; g.fillRect(tx - 17, top + h - 8, 34, 8); }
    drawText(L, x, top + 19, S.color || fg, { accent: o.accent || '#ffc83d' }); g.restore();
  }
  return used;
}
