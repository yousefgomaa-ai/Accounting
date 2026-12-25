// Story-wide customisation that works on every decor, also on the hand-drawn story worlds:
//   story.words = { "TRY TO STOP.": "new text" }     replace a built-in sentence ("|" = line break, "" = hide it)
//   story.paint = { weak_link: "#2a9df4" }           recolour a look used by a decor (clothes only, the body stays locked)
//   story.filter = "warm" | { type, k }              colour grade over the finished picture (k = strength 0..1)
import { LOOKS } from '../library/characters.js';
export const WORDS = { map: null, seen: null };
const isAr = s => /[\u0600-\u06FF]/.test(s);
export function word(s) { if (WORDS.seen) WORDS.seen(s); const r = WORDS.map ? WORDS.map[s] : null; return r == null ? s : isAr(r) ? r.replace(/\*/g, '') : r; }
// font size for a replaced sentence: shrinks only when it was replaced, so untouched stories stay pixel-identical
export function wordPx(g, src, str, px, max) { if (src === str) return px; const old = g.font; g.font = `${px}px Anton, Lalezar, sans-serif`; const w = Math.max(1, ...str.replace(/\*/g, '').split('|').map(l => g.measureText(l).width)); g.font = old; return Math.min(px, px * max / w); }
export const spaced = s => !isAr(s);

export const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
export const toHex = c => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const paletteFrom = c => ({ base: c.map(v => v * 0.58), mid: c, hi: c.map(v => Math.min(255, v * 1.35 + 40)) });
const orig = {}; let last = null;
export function applyPaint(p) {
  const key = p && Object.keys(p).length ? JSON.stringify(p) : ''; if (key === last) return; last = key;
  for (const k in orig) Object.assign(LOOKS[k].pal, orig[k]);
  if (key) for (const [k, v] of Object.entries(p)) { const L = LOOKS[k]; if (!L || !/^#[0-9a-f]{6}$/i.test(v)) continue; orig[k] ||= { base: L.pal.base, mid: L.pal.mid, hi: L.pal.hi }; Object.assign(L.pal, paletteFrom(hex(v))); }
}

// [composite mode, colour, strength] layers, drawn once per finished frame
export const FILTERS = {
  none: { ar: 'من غير فلتر', L: [] },
  warm: { ar: 'دافي', L: [['soft-light', '#ff9a3c', 0.5], ['multiply', '#fff0d8', 0.5]] },
  cold: { ar: 'بارد', L: [['soft-light', '#3c8cff', 0.5], ['multiply', '#dcecff', 0.5]] },
  vivid: { ar: 'ألوان قوية', L: [['saturation', '#ff0000', 0.28], ['soft-light', '#808080', 0.2], ['overlay', '#8a8a8a', 0.25]] },
  soft: { ar: 'هادي', L: [['saturation', '#808080', 0.35], ['screen', '#2a2630', 0.6]] },
  gold: { ar: 'دهبي', L: [['color', '#d9962e', 0.32], ['soft-light', '#ffcf70', 0.35]] },
  bw: { ar: 'أبيض وأسود', L: [['saturation', '#808080', 1], ['overlay', '#808080', 0.35]] },
  old: { ar: 'فيلم قديم', L: [['saturation', '#808080', 1], ['color', '#a8763e', 0.75]], grain: 1 },
  dark: { ar: 'غامق درامي', L: [['saturation', '#808080', 0.3], ['multiply', '#8a90a8', 0.7]] },
  pink: { ar: 'وردي حالم', L: [['soft-light', '#ff5fa8', 0.55], ['screen', '#2a1030', 0.6]] },
};
let noise = null;
export function applyFilter(ctx, f, n) {
  if (!f) return; const F = FILTERS[f.type || f]; if (!F || !F.L.length) return; const k = f.k ?? 1, { width: w, height: h } = ctx.canvas;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (const [m, c, a] of F.L) { ctx.globalCompositeOperation = m; ctx.globalAlpha = a * k; ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); }
  if (F.grain) {
    if (!noise) { noise = document.createElement('canvas'); noise.width = noise.height = 256; const q = noise.getContext('2d'), d = q.createImageData(256, 256); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 256; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); }
    const q = Math.floor(n / 3), ox = (q * 97) % 256, oy = (q * 59) % 256; ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.22 * k; ctx.imageSmoothingEnabled = false; for (let y = -oy * 2; y < h; y += 512) for (let x = -ox * 2; x < w; x += 512) ctx.drawImage(noise, x, y, 512, 512);
  }
  ctx.restore();
}
