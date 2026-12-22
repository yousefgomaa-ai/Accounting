// EFFECTS. Scene "fx" entries use scene-content time (seconds). Types: quake, boulder, impact, lightning, speed, embers, flash, confetti, shockwave, slowmo(handled in runtime)
import { g, W, H, CAM, setLayer, screen, R, glow, glowSprite, rnd, rgb, lerp, clamp, rm, eIO } from '../engine/core.js';
export const FX_INFO = {
  burst: 'blinding light burst with rays: {t,x,y,scale,dur}', quake: 'camera shake: {t,dur,amp(0.02-0.12)}', boulder: 'falling fire rock + impact: {t,T(fall time),x0,y0,x1,y1,r}', impact: 'ground hit flash/ring/dust/sparks: {t,x,y,scale}',
  lightning: 'sky bolt + screen flash: {t}', speed: 'horizontal speed lines: {t,dur}', embers: 'rising sparks overlay: {t,dur}', flash: 'full-screen flash: {t,color?}', confetti: 'celebration confetti: {t,dur}', shockwave: 'expanding ring: {t,x,y,scale}',
  slowmo: 'content slows: {t,dur,speed(0.1-0.9)} (t,dur in screen seconds)',
};
const glow2 = (x, y, r, a, c = [255, 150, 60]) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowSprite(c), x - r, y - r, 2 * r, 2 * r); g.restore(); };
export function impactDraw(t, ts, x, y, sc) {
  const dt = t - ts; if (dt < 0 || dt > 2.2) return;
  if (dt < 0.22) glow(x, y + 0.3, 3.8 * sc * (1 - dt / 0.22) + 0.5, [255, 250, 230], 0.95 * (1 - dt / 0.22));
  g.save(); g.strokeStyle = `rgba(255,225,170,${0.8 * Math.max(0, 1 - dt / 0.7)})`; g.lineWidth = 0.09 * sc; g.beginPath(); g.ellipse(x, y, dt * 7 * sc + 0.1, dt * 1.3 * sc + 0.03, 0, 0, 7); g.stroke(); g.restore();
  for (let j = 0; j < 6; j++) { const a = 0.35 + rnd(j + ts) * 0.4, rr = 0.15 + dt * (0.35 + rnd(j * 3 + ts) * 0.4) * sc; g.fillStyle = `rgba(150,155,178,${0.2 * Math.max(0, 1 - dt / 1.5)})`; g.beginPath(); g.arc(x + (rnd(j * 5 + ts) - 0.5) * 2.0 * sc * Math.min(1, dt * 2), y + 0.12 + dt * (0.35 + rnd(j) * 0.5), rr * a * 1.6, 0, 7); g.fill(); }
  for (let j = 0; j < 16; j++) { const vx = (rnd(j * 7 + ts) - 0.5) * 9 * sc, vy = 3 + rnd(j * 11 + ts) * 6 * sc; g.save(); g.globalAlpha = Math.max(0, 1 - dt / 1.6); g.translate(x + vx * dt, y + vy * dt - 7 * dt * dt); g.rotate(dt * (rnd(j) * 12 - 6)); R(-0.06, -0.05, 0.12 * (0.6 + rnd(j + 3)), 0.1, j % 3 ? '#7a82a6' : '#434866'); g.restore(); }
  for (let j = 0; j < 12; j++) { const vx = (rnd(j * 13 + ts) - 0.5) * 12 * sc, vy = 2 + rnd(j * 17 + ts) * 8 * sc; glow(x + vx * dt, y + vy * dt - 9 * dt * dt, 0.14, [255, 170, 70], Math.max(0, 1 - dt / 1.1)); }
}
export function boulderDraw(t, b) {
  const tt = (t - b.t) / b.T;
  if (tt > 0 && tt < 1) { const X = lerp(b.x0, b.x1, tt), Y = lerp(b.y0, b.y1, Math.pow(tt, 1.5)), r = b.r || 0.7;
    for (let k = 10; k >= 1; k--) { const t2 = tt - k * 0.03; if (t2 < 0) continue; glow(lerp(b.x0, b.x1, t2), lerp(b.y0, b.y1, Math.pow(t2, 1.5)), r * (1.9 - k * 0.12), [255, 130 + k * 5, 40], (1 - k / 11) * 0.55); }
    glow(X, Y, r * 2.6, [255, 150, 60], 0.75); g.save(); g.translate(X, Y); g.rotate(t * 5 + b.t); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (0.8 + 0.3 * rnd(i + b.t * 3)); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); const gr = g.createRadialGradient(-r * 0.3, r * 0.3, 0.02, 0, 0, r); gr.addColorStop(0, '#6a7094'); gr.addColorStop(1, '#14151f'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,150,60,.85)'; g.lineWidth = 0.06; g.stroke(); g.restore(); }
  impactDraw(t, b.t + b.T, b.x1, b.y1, (b.r || 0.7) * 1.4);
}
// world-space fx (drawn between actors and decor fg)
export function worldFx(list, t) {
  for (const f of list) {
    if (f.type === 'boulder') boulderDraw(t, f);
    else if (f.type === 'impact') impactDraw(t, f.t, f.x, f.y, f.scale || 1);
    else if (f.type === 'burst') { const D = f.dur || 1.1, dt = t - f.t; if (dt > -0.02 && dt < D) { const u = clamp(dt / D), sc = f.scale || 1, fade = 1 - u; glow(f.x, f.y, (3 + 9 * u) * sc, [255, 246, 222], 0.95 * fade); g.save(); g.globalCompositeOperation = 'lighter'; g.translate(f.x, f.y); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + rnd(i) * 0.25, r0 = (0.25 + 1.4 * u) * sc, r1 = r0 + (2 + 5 * rnd(i + 4)) * sc * Math.sqrt(u + 0.05); g.strokeStyle = `rgba(255,238,200,${0.75 * fade})`; g.lineWidth = (0.05 + 0.07 * rnd(i + 9)) * sc * fade; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); } g.strokeStyle = `rgba(255,250,235,${0.8 * fade})`; g.lineWidth = 0.1 * sc * fade; g.beginPath(); g.arc(0, 0, (0.5 + 5 * u) * sc, 0, 7); g.stroke(); g.restore(); } }
    else if (f.type === 'shockwave') { const dt = t - f.t; if (dt > 0 && dt < 1.2) { g.save(); g.strokeStyle = `rgba(255,235,190,${0.9 * (1 - dt / 1.2)})`; g.lineWidth = 0.1 * (f.scale || 1); g.beginPath(); g.ellipse(f.x, f.y, dt * 9 * (f.scale || 1), dt * 2.6 * (f.scale || 1), 0, 0, 7); g.stroke(); g.restore(); } }
  }
}
// camera shake amplitude at content time t
export function quakeAmp(list, t) {
  let a = 0; for (const f of list) {
    if (f.type === 'quake') { if (t >= f.t && t < f.t + f.dur) a = Math.max(a, (f.amp || 0.05) * Math.min(1, (t - f.t) / 0.2) * Math.min(1, (f.t + f.dur - t) / 0.4)); }
    else if (f.type === 'boulder') { const d = t - (f.t + f.T); if (d > 0 && d < 1.2) a += 0.14 * Math.exp(-d * 7); }
    else if (f.type === 'burst') { const d = t - f.t; if (d > 0 && d < 1.2) a += 0.09 * (f.scale || 1) * Math.exp(-d * 5); }
    else if (f.type === 'impact' || f.type === 'shockwave') { const d = t - f.t; if (d > 0 && d < 1.2) a += 0.1 * (f.scale || 1) * Math.exp(-d * 6); }
  } return a;
}
// screen-space fx
export function screenFx(list, t) {
  screen();
  for (const f of list) {
    const d = t - f.t;
    if (f.type === 'embers' && d >= 0 && d < f.dur) { const e = Math.min(1, d / 0.4) * Math.min(1, (f.dur - d) / 0.5); for (let i = 0; i < 70; i++) { const px = ((rnd(i) * 1300 - t * (60 + 80 * rnd(i + 5))) % 1300 + 1300) % 1300 - 110, py = 1920 - ((rnd(i + 20) * 2200 + t * (90 + 140 * rnd(i + 9))) % 2200); glow2(px, py, 3 + 4 * rnd(i + 2), 0.75 * e); } }
    else if (f.type === 'speed' && d >= 0 && d < f.dur) { const e = Math.min(1, d / 0.3) * Math.min(1, (f.dur - d) / 0.3); g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const y = rnd(i * 3 + 1) * 1700 + 100, len = 250 + rnd(i) * 450, x = ((rnd(i + 8) * 1500 - t * (2600 + 800 * rnd(i))) % 1500 + 1500) % 1500 - 200; g.fillStyle = `rgba(210,225,255,${e * (0.07 + 0.08 * rnd(i + 4))})`; g.fillRect(x, y, len, 2 + 3 * rnd(i + 6)); } g.restore(); }
    else if (f.type === 'lightning' && d >= 0 && d < 0.7) { const a = Math.exp(-d * 9); g.fillStyle = `rgba(215,225,255,${0.4 * a})`; g.fillRect(0, 0, W, H); if (d < 0.25) { g.save(); g.strokeStyle = `rgba(240,245,255,${a})`; g.shadowColor = 'rgba(160,190,255,1)'; g.shadowBlur = 30; g.lineWidth = 6; g.beginPath(); let x = 200 + 600 * rnd(f.t * 3), y = 0; g.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (rnd(f.t * 9 + k) - 0.5) * 140; y += 100 + rnd(k + f.t) * 60; g.lineTo(x, y); } g.stroke(); g.restore(); } }
    else if (f.type === 'flash' && d >= 0 && d < 0.6) { g.fillStyle = f.color || `rgba(255,255,255,${Math.exp(-d * 7)})`; if (!f.color) g.fillRect(0, 0, W, H); else { g.globalAlpha = Math.exp(-d * 7); g.fillRect(0, 0, W, H); g.globalAlpha = 1; } }
    else if (f.type === 'confetti' && d >= 0 && d < f.dur) { const cols = ['#ffd24a', '#ff4a5a', '#5ad2ff', '#ffffff', '#9a7aff']; for (let i = 0; i < 90; i++) { const x = rnd(i) * W + Math.sin(d * 3 + i) * 40, y = -40 + ((d * (260 + 260 * rnd(i + 4)) + rnd(i + 8) * 300) % 2100); g.save(); g.translate(x, y); g.rotate(d * 6 + i); g.globalAlpha = Math.min(1, d * 3) * Math.min(1, (f.dur - d)); g.fillStyle = cols[i % 5]; g.fillRect(-6, -3, 12, 6); g.restore(); } }
  }
}
