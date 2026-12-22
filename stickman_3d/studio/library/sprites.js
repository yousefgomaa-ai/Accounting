// SPRITES: AI-generated (or any) PNG/JPG plates placed in the world. scene.sprites = [{src,x,y,h,alpha,rot,flash,shake,bob,blend,flip,layer:'back'|'front',t0,t1,ay}]
// Numeric fields may be [[t,v],..] keyframes (content time). (x,y) is the bottom-centre anchor unless ay (0 bottom .. 0.5 centre) is given.
import { g, IMG, keys, clamp, rnd } from '../engine/core.js';
const val = (v, t, d = 0) => v == null ? d : Array.isArray(v) ? keys(v, t)[0] : v;
export function drawSprites(list, t, layer) {
  for (const s of list || []) {
    if ((s.layer || 'back') !== layer) continue; if (s.t0 != null && t < s.t0) continue; if (s.t1 != null && t >= s.t1) continue;
    const img = IMG[s.src]; if (!img) continue; const a = clamp(val(s.alpha, t, 1)); if (a <= 0.003) continue;
    const h = val(s.h, t, 3), w = h * img.width / img.height * (s.stretch || 1), sk = val(s.shake, t, 0), bob = (s.bob || 0) * Math.sin(t * 2.2 + (s.x0 || 0));
    const x = val(s.x, t) + sk * (rnd(Math.floor(t * 40)) - 0.5), y = val(s.y, t) + bob + sk * (rnd(Math.floor(t * 40) + 9) - 0.5), ay = s.ay ?? 0, fl = clamp(val(s.flash, t, 0));
    g.save(); g.globalAlpha = a; g.globalCompositeOperation = s.blend || 'source-over'; g.translate(x, y); g.rotate(val(s.rot, t, 0)); g.scale(s.flip ? -1 : 1, -1);
    g.drawImage(img, -w / 2, -h * (1 - ay), w, h);
    if (fl > 0.01) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * fl * 0.55; g.drawImage(img, -w / 2, -h * (1 - ay), w, h); }
    g.restore();
  }
}
export function spriteSrcs(sc) { const o = []; for (const s of sc.sprites || []) o.push(s.src); const P = sc.decorParams || {}; if (P.src) o.push(P.src); return o; }
