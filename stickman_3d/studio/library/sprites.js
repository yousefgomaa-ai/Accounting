// SPRITES: AI-generated (or any) PNG/JPG plates placed in the world. scene.sprites = [{src,x,y,h,alpha,rot,flash,shake,bob,blend,flip,layer:'back'|'front',t0,t1,ay}]
// Numeric fields may be [[t,v],..] keyframes (content time). (x,y) is the bottom-centre anchor unless ay (0 bottom .. 0.5 centre) is given.
import { g, IMG, keys, clamp, rnd } from '../engine/core.js';
const TC = new Map();
function tinted(img, src, tint) { const k = src + '|' + tint.join(','); let c = TC.get(k); if (c) return c; c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(' + tint[0] + ',' + tint[1] + ',' + tint[2] + ',' + tint[3] + ')'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const y = o.getContext('2d'); y.drawImage(img, 0, 0); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'destination-in'; y.drawImage(img, 0, 0); TC.set(k, o); return o; }
const val = (v, t, d = 0) => v == null ? d : Array.isArray(v) ? keys(v, t)[0] : v;
export function drawSprites(list, t, layer) {
  for (const s of list || []) {
    if ((s.layer || 'back') !== layer) continue; if (s.t0 != null && t < s.t0) continue; if (s.t1 != null && t >= s.t1) continue;
    const img = IMG[s.src]; if (!img) continue; const a = clamp(val(s.alpha, t, 1)); if (a <= 0.003) continue;
    const h = val(s.h, t, 3), w = h * img.width / img.height * (s.stretch || 1), sk = val(s.shake, t, 0), bob = (s.bob || 0) * Math.sin(t * (s.bobf || 2.2) + (s.x0 || 0));
    const x = val(s.x, t) + sk * (rnd(Math.floor(t * 40)) - 0.5), y = val(s.y, t) + bob + sk * (rnd(Math.floor(t * 40) + 9) - 0.5), ay = s.ay ?? 0, fl = clamp(val(s.flash, t, 0));
    if (s.shadow != null) { const fy = val(s.shadow, t), hh = Math.max(0, y - fy), sa = clamp(val(s.sa, t, 0.45) * (1 - hh / 3.5)) * a; if (sa > 0.01) { const rx = w * (s.srx || 0.42); g.save(); g.translate(x, fy); g.scale(1, 0.16); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(0,0,0,' + sa + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); } }
    const im2 = s.tint ? tinted(img, s.src, s.tint) : img;
    g.save(); g.globalAlpha = a; g.globalCompositeOperation = s.blend || 'source-over'; g.translate(x, y); g.rotate(val(s.rot, t, 0)); g.scale(s.flip ? -1 : 1, -1);
    g.drawImage(im2, -w / 2, -h * (1 - ay), w, h);
    if (fl > 0.01) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * fl * 0.55; g.drawImage(img, -w / 2, -h * (1 - ay), w, h); }
    g.restore();
  }
}
export function spriteSrcs(sc) { const o = []; for (const s of sc.sprites || []) o.push(s.src); const P = sc.decorParams || {}; if (P.src) o.push(P.src); if (P.room) o.push(P.room); return o; }
