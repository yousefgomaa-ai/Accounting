// Text tools shared by bubbles, titles and motion graphics. Arabic + English, "|" = line break, *word* = accent colour.
import * as C from './core.js';
export const FONT = 'Anton, Lalezar, "Noto Color Emoji", sans-serif';
export const isAr = s => /[\u0600-\u06FF]/.test(s);
export const setFont = (px, f = FONT) => { C.g.font = `${px}px ${f}`; };
export function backOut(t, k = 1.7) { t = C.clamp(t) - 1; return 1 + (k + 1) * t * t * t + k * t * t; }
export function elastic(t) { t = C.clamp(t); return t === 0 || t === 1 ? t : 1 + Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * 2.094); }
// -> lines of words {s, hi, w}
export function layout(text, px, maxW) {
  const g = C.g; setFont(px); const sp = g.measureText(' ').width || px * 0.25, out = []; let hi = false;
  for (const raw of String(text).split('|')) { let line = { words: [], w: 0 }; out.push(line); for (let tok of raw.trim().split(/\s+/)) { if (!tok) continue; const a = tok.startsWith('*'), b = tok.length > 1 && /\*[^\w\u0600-\u06FF*]*$/.test(tok); if (a) hi = true; const s = tok.replace(/\*/g, ''), w = g.measureText(s).width; if (line.words.length && line.w + sp + w > maxW) { line = { words: [], w: 0 }; out.push(line); } if (line.words.length) line.w += sp; line.words.push({ s, hi, w }); line.w += w; if (b) hi = false; } }
  return { lines: out, w: Math.max(1, ...out.map(l => l.w)), h: out.length * px * 1.22, sp, px, rtl: isAr(text) };
}
// shrink until it fits in maxW × maxLines
export function fit(text, px, maxW, maxLines = 3) { let L = layout(text, px, maxW); while ((L.lines.length > Math.max(maxLines, String(text).split('|').length) || L.w > maxW) && px > 26) { px *= 0.92; L = layout(text, px, maxW); } return L; }
// draw a layout centred on (x, y=top). each(i, word) may return {a,dx,dy,s,rot} for per-word animation
export function drawText(L, x, y, col, o = {}) {
  const g = C.g; setFont(L.px); g.direction = L.rtl ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let n = 0; const total = L.lines.reduce((a, l) => a + l.words.length, 0);
  L.lines.forEach((l, li) => { let cx = o.align === 'left' ? x : o.align === 'right' ? x - l.w : x - l.w / 2; if (L.rtl) cx += l.w; for (const w of l.words) { const mx = L.rtl ? cx - w.w / 2 : cx + w.w / 2, my = y + (li + 0.5) * L.px * 1.22, e = o.each ? o.each(n, total, w) : null; g.save(); g.translate(mx + (e?.dx || 0), my + (e?.dy || 0)); if (e?.rot) g.rotate(e.rot); if (e?.s != null) g.scale(e.s, e.s); g.globalAlpha *= e?.a ?? 1; if (g.globalAlpha > 0.004) { if (o.box && w.hi) { g.fillStyle = o.box; g.beginPath(); g.roundRect(-w.w / 2 - L.px * 0.14, -L.px * 0.58, w.w + L.px * 0.28, L.px * 1.14, L.px * 0.12); g.fill(); } if (o.stroke && !(o.box && w.hi)) { g.lineWidth = L.px * 0.13; g.strokeStyle = o.stroke; if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = 26; g.shadowOffsetY = 6; } g.strokeText(w.s, 0, 0); g.shadowColor = 'transparent'; } g.fillStyle = w.hi ? (o.box ? o.boxText || '#111' : o.accent || '#ffc83d') : col; g.fillText(w.s, 0, 0); } g.restore(); cx += (L.rtl ? -1 : 1) * (w.w + L.sp); n++; } });
}
