// Core helpers: math, easing, camera, canvas drawing. Pure 2D canvas, world units = metres, y up.
export let W = 1080, H = 1920;   // picture size; story.size = [1920, 1080] makes a landscape video
export const setSize = (w = 1080, h = 1920) => { W = w; H = h; VIEW.cx = w / 2; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rm = (a, b, x) => clamp((x - a) / (b - a));
export const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
export const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
export const eIn = t => { t = clamp(t); return t * t * t; };
export const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const bump = (a, b, x) => Math.sin(Math.PI * rm(a, b, x));
export const mixa = (a, b, w) => (typeof a === 'number') ? lerp(a, b, w) : a.map((v, i) => mixa(v, b[i], w));
export const rgb = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
export const dim = (c, f) => c.map(v => v * f);
// keyframes [[t, v1, v2...], ...] -> eased interpolation of the values at time t
export function keys(ks, t) { if (t <= ks[0][0]) return ks[0].slice(1); for (let i = 0; i < ks.length - 1; i++) { const a = ks[i], b = ks[i + 1]; if (t < b[0]) { const w = eIO((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], w)); } } return ks[ks.length - 1].slice(1); }

export let g = null;            // active 2D context (offscreen); set by runtime
export const bindG = c => { g = c; };
export const IMG = {};
export async function loadImages(urls) { await Promise.all([...new Set(urls)].map(u => new Promise((res, rej) => { if (IMG[u]) return res(); const i = new Image(); i.onload = () => { IMG[u] = i; res(); }; i.onerror = () => rej(new Error('image not found: ' + u)); i.src = u; }))); }
export const CAM = { x: 0, y: 1.2, s: 260, hor: 3, roll: 0 };
export const VIEW = { cx: 540 };   // horizontal screen centre of the current render target (270 inside a split-screen panel)   // s = pixels per metre
export const screen = () => g.setTransform(1, 0, 0, 1, 0, 0);
// world transform with one-point-perspective depth factor f (1 = action plane, <1 = far) around horizon height hor
export function setLayer(f = 1, hor = 3.4) { g.setTransform(CAM.s * f, 0, 0, -CAM.s * f, VIEW.cx - CAM.s * f * CAM.x, H / 2 - CAM.s * (hor * (1 - f) - CAM.y)); }
export const visX = f => [CAM.x - VIEW.cx / (CAM.s * f) - 1, CAM.x + VIEW.cx / (CAM.s * f) + 1];
export function R(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
export function circ(x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
export function rrect(x, y, w, h, r, col) { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
export function lin(ax, ay, bx, by, w, col) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
export function poly(pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); }
const sprites = {};
export function glowSprite(c) { const key = c.join(','); if (sprites[key]) return sprites[key]; const k = document.createElement('canvas'); k.width = k.height = 128; const q = k.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},1)`); gr.addColorStop(0.3, `rgba(${c[0]},${c[1]},${c[2]},.38)`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return sprites[key] = k; }
export function glow(x, y, r, c, a = 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite(c), x - r, y - r, 2 * r, 2 * r); g.restore(); }
// text drawn in world space (y up) – used for in-world signs
export function txt(str, x, y, size, col, gl) { g.save(); g.translate(x, y); g.scale(size / 100, -size / 100); g.font = '100px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (gl) { g.shadowColor = gl; g.shadowBlur = 40; } g.fillStyle = col; g.fillText(str, 0, 0); g.restore(); }
// text drawn in screen pixels
export function stxt(str, x, y, size, col, alpha = 1, stroke = '#000') { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.font = `${size}px Anton`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.08; g.strokeStyle = stroke; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 24; g.strokeText(str, x, y); g.shadowBlur = 0; g.fillStyle = col; g.fillText(str, x, y); g.restore(); }
export const GOLD = [255, 190, 70], RED = [255, 40, 50];
