// Procedural fire (pure canvas, deterministic in t). Base at (x,y) world metres, y up.
import { g, glow, rnd } from '../engine/core.js';
export function flame(x, y, s, t, seed = 0) {
  const fl = (a, b) => 1 + 0.18 * Math.sin(t * a + seed * 3.1) + 0.12 * Math.sin(t * b + seed * 1.7);
  glow(x, y + 0.5 * s, 1.9 * s, [255, 120, 30], 0.35 * fl(9, 13));
  for (const [sc, col] of [[1, 'rgb(214,50,18)'], [0.78, 'rgb(255,126,24)'], [0.5, 'rgb(255,214,84)'], [0.26, 'rgb(255,250,200)']]) {
    const w = 0.5 * s * sc, h = 1.25 * s * sc * fl(11, 17); g.fillStyle = col; g.beginPath(); g.moveTo(x - w, y);
    const n = 4; for (let i = 0; i <= n; i++) { const u = i / n, px = x - w + 2 * w * u, tip = (i % 2 ? 0.55 : 1) * h * (1 - Math.abs(u - 0.5) * 1.3) * (0.8 + 0.25 * Math.sin(t * (7 + i * 2.3) + seed + i)); g.quadraticCurveTo(px - w * 0.2, y + tip * 0.5, px + Math.sin(t * 6 + i + seed) * w * 0.18, y + tip); }
    g.lineTo(x + w, y); g.closePath(); g.fill();
  }
  for (let i = 0; i < 4; i++) { const k = ((t * 0.9 + rnd(i + seed * 7)) % 1), ex = x + (rnd(i * 3 + seed) - 0.5) * 0.7 * s + Math.sin(t * 3 + i) * 0.1, ey = y + (0.4 + k * 2.2) * s; g.fillStyle = `rgba(255,${150 + (rnd(i) * 80) | 0},50,${1 - k})`; g.beginPath(); g.arc(ex, ey, 0.025 * s + 0.01, 0, 7); g.fill(); }
}
