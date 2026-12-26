// Story runtime: turns a story JSON into frames. Deterministic: frame(n) depends only on n (random access, parallel-render safe).
import * as C from './core.js';
import { drawFig, idleP, walkP, blendP, POSE } from './figure.js';
import { resolveLook } from '../library/characters.js';
import { DECORS } from '../library/decors.js';
import { PROPS } from '../library/props.js';
import { drawCrowd, drawEdge, drawBeacon } from '../library/crowd.js';
import { worldFx, screenFx, quakeAmp } from '../library/fx.js';
import { drawSprites, spriteSrcs } from '../library/sprites.js';
import { setTheme } from '../library/decors2.js';
import '../library/life.js';
import '../library/race.js';
import '../library/climb.js';
import '../library/mom.js';
import '../library/chains.js';
import '../library/rescue.js';
import '../library/squad.js';
import '../library/winter1.js';
import '../library/winter2.js';
import '../library/reaper.js';
import '../library/thumbs.js';
import '../library/rocket.js';
import { MG, drawMG, theme } from '../library/mg.js';
import { review } from './check.js';
import { WORDS, applyPaint, applyFilter } from './custom.js';
import { buildWorld } from './world.js';
import { camera2, drawObject, bubbles } from './stage.js';
export const TRANSITIONS = { dip: 'سواد', cut: 'قطع', flash: 'فلاش أبيض', fade: 'ذوبان', slide: 'زقّة جانبية', push_up: 'زقّة لفوق', wipe: 'مسحة', iris: 'دايرة', zoom: 'زووم', whip: 'لفّة سريعة' };
const TDUR = { fade: 0.5, slide: 0.5, push_up: 0.5, wipe: 0.55, iris: 0.6, zoom: 0.45, whip: 0.36 };
let { W, H } = C; const sizeTo = st => { const [w, h] = st.size || [1080, 1920]; C.setSize(w, h); W = w; H = h; };
const { CAM, clamp, lerp, rm, eIO, bump, keys } = C;
const DEF_DUR = { idle: 1, kneel: 1, crouch: 1, sit: 1, slip: 0.6, celebrate: 2, wave: 1.5, point: 1, think: 1.5, hold: 1, jump: 0.6, land: 0.6, punch: 0.5, shove: 0.5, kick: 0.5, guard: 0.5, cast: 0.5, lie: 1, brawl: 2, hang: 2, pull: 1.5 };

function expandCrowd(actors) {
  const out = []; for (const a of actors) {
    if (!a.crowd) { out.push(a); continue; }
    const first = (a.steps || []).find(s => s.to != null), dir = a.face ?? (first ? Math.sign(first.to - (a.x ?? 0)) || 1 : 1), sp = a.spacing ?? 0.9;
    for (let i = 0; i < a.crowd; i++) { const off = -dir * i * sp * (0.75 + 0.5 * ((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1 + 1) % 1), c = JSON.parse(JSON.stringify(a)); delete c.crowd; delete c.tag; c.id = a.id + '#' + i; c.x = (a.x ?? 0) + off; c.z = (a.z ?? 0) - 1 - (i % 3); c.scale = (a.scale || 1) * (0.94 + 0.1 * (((Math.sin(i * 7.7) * 999) % 1 + 1) % 1)); c.fog = a.fog ?? (0.7 + 0.12 * (i % 3)); c.crowdMember = true; for (const s of c.steps || []) if (s.to != null) s.to += off; out.push(c); }
  } return out;
}
function compileActor(a, chars, scene) {
  const segs = []; let x = a.x ?? 0, face = a.face ?? 1, tc = 0;
  for (const st of a.steps || []) {
    if (st.at != null && st.at > tc) { segs.push({ a: tc, b: st.at, act: 'idle', x0: x, x1: x, face, st: {} }); tc = st.at; }
    const act = st.act || 'idle'; if (!ACTS.has(act)) throw new Error(`scene "${scene.id}" actor "${a.id}": unknown act "${act}" (known: ${[...ACTS].join(', ')})`);
    const to = st.to ?? x, dx = to - x;
    if (st.face) face = st.face; else if (dx !== 0 && ['walk', 'run', 'jump', 'land', 'scrollwalk'].includes(act)) face = Math.sign(dx);
    let dur = st.dur; if (dur == null) dur = (act === 'walk' || act === 'run' || act === 'scrollwalk') ? Math.abs(dx) / (st.speed || (act === 'run' ? 3.4 : 1.4)) : (DEF_DUR[act] ?? 1);
    segs.push({ a: tc, b: tc + Math.max(dur, 0.001), act, x0: x, x1: to, face, st }); tc += Math.max(dur, 0.001); x = to;
  }
  const spec = chars[a.char] || a.char || a.look; if (!spec) throw new Error(`actor "${a.id}" has no char`);
  return { swaps: (a.swap || []).map(s => ({ t: s.t, look: resolveLook(chars[s.look] || { look: s.look }) })), id: a.id, tag: a.tag, say: a.say, lift: a.lift, rim: a.rim, crowdMember: a.crowdMember, aura: a.aura, fade: a.fade, look: resolveLook(typeof spec === 'string' && !chars[spec] ? { look: spec } : spec), x0: a.x ?? 0, face0: a.face ?? 1, segs, k: a.scale || 1, thin: a.thin, z: a.z ?? 0, fog: a.fog, visibleFrom: a.from, visibleTo: a.until };
}
const ACTS = new Set(['scrollwalk', 'idle', 'walk', 'run', 'jump', 'land', 'kneel', 'crouch', 'sit', 'slip', 'celebrate', 'wave', 'point', 'think', 'hold', 'punch', 'shove', 'brawl', 'hang', 'pull', 'kick', 'guard', 'cast', 'lie']);

let FA = null, FB = null;
function litFig(gm, P, o, light, sc) {
  if (!FA || FA.width !== W) { FA = document.createElement('canvas'); FB = document.createElement('canvas'); FA.width = FB.width = W; FB.height = FA.height = H; }
  const M = gm.getTransform(), ga = FA.getContext('2d'), gb = FB.getContext('2d'), s = Math.abs(M.a), k = o.k || 1;
  const sx = M.a * o.x + M.e, sy = M.d * o.y + M.f, bw = 1.7 * s * k, bh = 2.5 * s * k, bx = Math.max(0, Math.floor(sx - bw)), by = Math.max(0, Math.floor(sy - bh)), bx2 = Math.min(W, Math.ceil(sx + bw)), by2 = Math.min(H, Math.ceil(sy + 0.5 * s * k)), w = bx2 - bx, h = by2 - by;
  if (w <= 2 || h <= 2) return drawFig(P, o);
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.clearRect(bx, by, w, h); ga.setTransform(M); C.bindG(ga); drawFig(P, o); C.bindG(gm);
  gm.save(); gm.setTransform(1, 0, 0, 1, 0, 0);
  gm.drawImage(FA, bx, by, w, h, bx, by, w, h);
  const sil = col => { gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalCompositeOperation = 'source-over'; gb.clearRect(bx, by, w, h); gb.drawImage(FA, bx, by, w, h, bx, by, w, h); gb.globalCompositeOperation = 'source-in'; gb.fillStyle = col; gb.fillRect(bx, by, w, h); };
  if (light.fog) { sil(C.rgb(light.fogColor || [10, 12, 24])); gm.globalAlpha = light.fog; gm.drawImage(FB, bx, by, w, h, bx, by, w, h); gm.globalAlpha = 1; }
  if (light.a) {
    sil(C.rgb(light.color || [170, 195, 255])); gb.globalCompositeOperation = 'destination-out'; const px = (light.px ?? 4) * (s / 250 + 0.3), dx = px * (light.dir ?? 1), dy = px * 0.55; gb.drawImage(FA, bx, by, w, h, bx + dx, by + dy, w, h); gb.globalCompositeOperation = 'source-over';
    gm.globalCompositeOperation = 'lighter'; gm.globalAlpha = light.a; gm.drawImage(FB, bx, by, w, h, bx, by, w, h);
    gm.filter = 'blur(5px)'; gm.globalAlpha = light.a * 0.7; gm.drawImage(FB, bx, by, w, h, bx, by, w, h); gm.filter = 'none';
  }
  gm.restore();
}
export function createRenderer(story, canvas) {
  sizeTo(story); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const FPS = story.fps || 60, chars = story.characters || {}, ctx = canvas.getContext('2d'), off = document.createElement('canvas'); off.width = W; off.height = H; const g = off.getContext('2d');
  const TT = theme(story.theme || 'gold');
  function prep(sc) {
    const o = { ...sc }; o.v2 = (sc.engine ?? story.engine ?? 1) >= 2; if (o.v2) o.decor = sc.decor ||= 'mg_soft';
    if (!DECORS[sc.decor]) throw new Error(`scene "${sc.id}": unknown decor "${sc.decor}" (known: ${Object.keys(DECORS).join(', ')})`);
    for (const p of sc.props || []) if (!PROPS[p.type]) throw new Error(`scene "${sc.id}": unknown prop "${p.type}" (known: ${Object.keys(PROPS).join(', ')})`);
    o.props = sc.props || []; o.fxl = sc.fx || []; o.slow = o.fxl.filter(f => f.type === 'slowmo'); o.solids = o.props.filter(p => PROPS[p.type].solid).map(p => ({ ...PROPS[p.type].solid(p), p }));
    if (sc.transition && !TRANSITIONS[sc.transition]) throw new Error(`scene "${sc.id}": unknown transition "${sc.transition}" (known: ${Object.keys(TRANSITIONS).join(', ')})`);
    for (const m of sc.mg || []) if (!MG[m.type]) throw new Error(`scene "${sc.id}": unknown motion-graphics item "${m.type}" (known: ${Object.keys(MG).join(', ')})`);
    if (!o.v2) { o.actors = expandCrowd(sc.actors || []).map(a => compileActor(a, chars, sc)); return o; }
    const list = expandCrowd((sc.actors || []).map(a => typeof a === 'string' ? { id: a } : a)); const ids = new Set(); for (const a of list) { if (ids.has(a.id)) throw new Error(`scene "${sc.id}": two actors have the same id "${a.id}"`); ids.add(a.id); }
    const lookOf = a => { const spec = chars[a.char] || chars[a.id] || a.char || a.look; if (!spec) throw new Error(`scene "${sc.id}": actor "${a.id}" has no character`); return resolveLook(typeof spec === 'string' ? { look: spec } : spec); };
    o.world = buildWorld({ ...sc, actors: list }, { look: lookOf, solids: o.solids, floor0: sc.groundH ?? (sc.decor === 'void_night' && o.solids.length ? -999 : 0) });
    o.actors = o.world.A.map(a => ({ ...a, crowdMember: !!a.crowdMember, visibleFrom: a.from, visibleTo: a.until, swaps: (a.swap || []).map(s => ({ t: s.t, look: resolveLook(chars[s.look] || { look: s.look }) })) })); o.cam2 = !sc.camera || !(sc.camera.keys || sc.camera.follow || Array.isArray(sc.camera.zoom) || Array.isArray(sc.camera.x) || Array.isArray(sc.camera.y)) ? camera2(o.world, sc) : null;
    const cue = { ...o.world.cue }; if (sc.mg) o.mg = sc.mg.map(m => { const q = { ...m }; if (m.after) { if (cue[m.after] == null) throw new Error(`scene "${sc.id}": motion item waits for unknown "${m.after}"`); q.t = cue[m.after] + (m.t || 0); } if (m.id) cue[m.id] = (q.t || 0) + (q.dur ?? MG[q.type].dur); return q; });
    const mgEnd = Math.max(0, ...(o.mg || []).map(m => (m.t || 0) + (m.dur ?? MG[m.type].dur))); o.autoDur = Math.round((Math.max(o.world.end + (o.world.A.length ? 0.6 : 0), mgEnd) || 2) * 20) / 20; return o;
  }
  let acc = 0; const scenes = story.scenes.map(sc => {
    let o; if (sc.panels) { if (sc.panels.length !== 2) throw new Error(`scene "${sc.id}": split-screen needs exactly 2 panels`); o = { ...sc, slow: (sc.fx || []).filter(f => f.type === 'slowmo'), fxl: sc.fx || [], props: [], actors: [], panels: sc.panels.map(p => prep({ id: sc.id, ...p })) }; } else o = prep(sc);
    o.start = acc; o.dur = sc.duration ?? o.autoDur; if (!(o.dur > 0)) throw new Error(`scene "${sc.id}": missing duration`); acc += o.dur; return o;
  });
  const PC = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 540; c.height = H; return c; }), PG = PC.map(c => c.getContext('2d'));
  const TC = document.createElement('canvas'); TC.width = W; TC.height = H; const TG = TC.getContext('2d');
  const PHC = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }), PH = PHC.map(c => c.getContext('2d'));
  const raw = acc, SP = story.speed || (story.fit && raw > story.fit ? raw / story.fit : 1), total = raw / SP, NFRAMES = Math.round(total * FPS);
  const content = (sc, lt) => { let c = lt; for (const s of sc.slow) c -= clamp(lt - s.t, 0, s.dur) * (1 - (s.speed ?? 0.3)); return c; };
  const heightAt = (sc, x, t) => { let h = sc.groundH ?? (DECORS[sc.decor].ground ? 0 : -999); for (const s of sc.solids) { if (s.p.fall != null && t >= s.p.fall + 0.05) continue; if ((s.p.t0 != null && t < s.p.t0) || (s.p.t1 != null && t >= s.p.t1)) continue; if (x < s.x0 || x > s.x1) continue; let y = s.y1; if (s.steps) { const i = Math.min(s.steps, Math.floor((x - s.x0) / (s.x1 - s.x0) * s.steps) + 1); y = s.y0 + (s.y1 - s.y0) * i / s.steps; } if (y > h) h = y; } return h; };
  function poseOf(sc, A, seg, tl, t) {
    const dur = seg.b - seg.a, u = clamp(tl / dur), st = seg.st || {}, x = lerp(seg.x0, seg.x1, u), fc = seg.face; let y = heightAt(sc, x, t), P, ang = 0, speed = 0;
    switch (seg.act) {
      case 'walk': case 'run': P = walkP(x * fc, seg.act === 'run'); speed = Math.abs(seg.x1 - seg.x0) / dur; break;
      case 'jump': { const y0 = heightAt(sc, seg.x0, seg.a), y1 = heightAt(sc, seg.x1, seg.b - 0.001); y = lerp(y0, y1, u) + (st.h ?? 0.6) * 4 * u * (1 - u); P = blendP(walkP(x * fc, true), POSE.jump, eIO(rm(0, 0.25, u)) * (1 - eIO(rm(0.8, 1, u)))); if (st.flip) { P = blendP(P, POSE.tuck, bump(0.12, 0.88, u)); ang = 2 * Math.PI * eIO(rm(0.12, 0.88, u)) * (st.flip < 0 ? -1 : 1); } speed = Math.abs(seg.x1 - seg.x0) / dur; break; }
      case 'land': P = blendP(POSE.super, POSE.kneel, eIO(rm(0.45, 1, u))); break;
      case 'scrollwalk': P = walkP(x * fc, false); P.tilt = 0.38; P.lean = 0.1; P.hands = [[0.34, 1.12], [0.27, 1.07]]; speed = Math.abs(seg.x1 - seg.x0) / dur; break;
      case 'idle': P = idleP(t); break;
      default: { P = blendP(idleP(t), POSE[seg.act], eIO(rm(0, 0.2, tl))); if (seg.act === 'wave') P.hands = [[0.3 + 0.07 * Math.sin(t * 11), 1.62 + 0.05 * Math.cos(t * 11)], P.hands[1]]; if (seg.act === 'brawl') { const w = t * 13 + seg.x0 * 3; P.lean = 0.2 + 0.1 * Math.sin(w); P.hands = [[0.5 + 0.3 * Math.sin(w), 1.2 + 0.1 * Math.cos(w)], [0.5 + 0.3 * Math.sin(w + 3.1), 1.15 + 0.1 * Math.cos(w + 3.1)]]; P.hip = [0.04 * Math.sin(w * 0.5), 0.84]; } if (seg.act === 'hang') { P.feet = [[-0.1 + 0.08 * Math.sin(t * 3), -1.46], [0.12 + 0.08 * Math.sin(t * 3 + 1), -1.5]]; } if (seg.act === 'celebrate') y += 0.09 * Math.abs(Math.sin(t * 7)) * eIO(rm(0, 0.3, tl)); }
    }
    return { P, x, y, ang, speed, face: fc, nosh: seg.act === 'hang' };
  }
  function actorAt(sc, A, t) {
    const segs = A.segs; if (!segs.length || t < segs[0].a) return { P: idleP(t), x: A.x0, y: heightAt(sc, A.x0, t), ang: 0, speed: 0, face: A.face0 };
    let i = segs.findIndex(s => t >= s.a && t < s.b); if (i < 0) i = segs.length - 1; const seg = segs[i], tl = Math.min(t - seg.a, seg.b - seg.a), r = poseOf(sc, A, seg, tl, t);
    if (i > 0 && tl < 0.14) { const pv = segs[i - 1], pr = poseOf(sc, A, pv, pv.b - pv.a, t); r.P = blendP(pr.P, r.P, eIO(tl / 0.14)); }
    if (t >= seg.b && i === segs.length - 1 && ['walk', 'run', 'jump', 'land', 'scrollwalk'].includes(seg.act)) { r.P = blendP(r.P, idleP(t), eIO(rm(seg.b, seg.b + 0.2, t))); r.speed = 0; }
    return r;
  }
  function camSet(sc, ct, st) {
    camBase(sc, ct, st); const c = sc.camera || {}; CAM.roll = Array.isArray(c.roll) ? C.keys(c.roll, ct)[0] : (c.roll || 0);
    for (const f of sc.fxl || []) if (f.type === 'hit') { const d = ct - f.t; if (d > 0 && d < 0.4) { const e = Math.exp(-d * 11), sg = (Math.floor(f.t * 10) % 2) ? 1 : -1, k = (f.scale || 1) * (c.kick ?? 1); CAM.s *= 1 + 0.045 * k * e; CAM.roll += sg * 0.022 * k * e; CAM.x += sg * 0.05 * k * e; } }
  }
  function camBase(sc, ct, st) {
    const c = sc.camera || {}; if (sc.cam2) { const q = sc.cam2(ct); CAM.x = q.x; CAM.y = q.y; CAM.s = q.s; return; }
    if (c.keys) { const [x, y, s] = keys(c.keys, ct); CAM.x = x; CAM.y = y; CAM.s = s; return; }
    CAM.s = Array.isArray(c.zoom) ? keys(c.zoom, ct)[0] : (c.zoom || 260); const tg = c.follow && st[c.follow];
    if (tg) { CAM.x = tg.x + (Array.isArray(c.lead) ? keys(c.lead, ct)[0] : (c.lead || 0)) * tg.face; CAM.y = (Array.isArray(c.y) ? keys(c.y, ct)[0] : (c.y ?? 1.3)) + (c.yFollow ?? 0.35) * Math.max(0, tg.y - (c.floor ?? 0)); } else { CAM.x = Array.isArray(c.x) ? C.keys(c.x, ct)[0] : (c.x || 0); CAM.y = Array.isArray(c.y) ? keys(c.y, ct)[0] : (c.y ?? 1.3); }
  }
  function paint(sc, ct) {
    const g = C.g, D = DECORS[sc.decor]; let st = {}, ws = null; if (sc.v2) { ws = sc.world.state(ct); st = ws.st; } else for (const A of sc.actors) { const q = st[A.id] = actorAt(sc, A, ct); if (sc.crowd && sc.crowd.edge != null && q.x < sc.crowd.edge) { const dt = (sc.crowd.edge - q.x) / Math.max(1.3, q.speed || 1.3); q.y = -9 * dt * dt; q.P = POSE.jump; q.ang = dt * 1.6; } }
    camSet(sc, ct, st);
    const q = quakeAmp(sc.fxl, ct); CAM.x += q * (Math.sin(ct * 21) + 0.6 * Math.sin(ct * 33 + 1)); CAM.y += q * 0.8 * (Math.sin(ct * 25 + 2) + 0.6 * Math.sin(ct * 37));
    if (sc.handheld) { const hh = sc.handheld; CAM.x += hh * 0.02 * (Math.sin(ct * 1.3) + 0.5 * Math.sin(ct * 2.9 + 1)); CAM.y += hh * 0.015 * (Math.sin(ct * 1.7 + 2) + 0.5 * Math.sin(ct * 3.3)); }
    CAM.hor = sc.crowd ? (Array.isArray(sc.crowd.hor) ? keys(sc.crowd.hor, ct)[0] : (sc.crowd.hor ?? 3)) : 3;
    setTheme(sc.theme || TT); D.bg(ct, sc.decorParams || {});
    if (sc.beacon) drawBeacon(sc.beacon, ct);
    if (sc.crowd && sc.crowd.edge != null) drawEdge(sc.crowd);
    if (D.ground) { C.setLayer(1, 1); let [a, b] = C.visX(1); if (sc.crowd && sc.crowd.edge != null) a = Math.max(a, sc.crowd.edge); const gr = g.createLinearGradient(0, 0, 0, -6); gr.addColorStop(0, C.rgb(D.ground.fill.map(v => Math.min(255, v * 1.5)))); gr.addColorStop(1, C.rgb(D.ground.fill.map(v => v * 0.5))); g.fillStyle = gr; g.fillRect(a, -30, b - a, 30); C.R(a, -0.012, b - a, 0.024, D.ground.line); }
    C.setLayer(1, 1);
    for (const p of sc.props) {
      g.save(); const dt = p.fall != null ? ct - p.fall : -1;
      if (dt > 0) { const cx = p.x ?? p.c ?? ((p.x0 + p.x1) / 2), cy = p.y ?? p.y1 ?? 0, big = p.type !== 'disc'; g.translate(cx, cy); g.rotate(0.06 * dt * (cx > 6 ? -1 : 1)); g.translate(-cx, -cy - 7 * dt * dt * (big ? 1.4 : 1)); if (dt > 1.8) { g.restore(); continue; } g.globalAlpha = clamp(1 - dt / 1.6); }
      PROPS[p.type].draw(p, ct, D.pal); g.restore();
    }
    if (sc.crowd) drawCrowd(sc.crowd, ct);
    C.setLayer(1, 1); drawSprites(sc.sprites, ct, 'back'); C.setLayer(1, 1);
    if (ws) for (const o of Object.values(ws.obj)) if (!o.holder) { if (o.y > -5 && !o.flat) { const fy = sc.world.floor(o.x, ct, o.y + 0.1), sh = clamp(1 - (o.y - fy) / 2.5); g.save(); g.translate(o.x, fy); g.scale(1, 0.18); const q = g.createRadialGradient(0, 0, 0, 0, 0, 0.32); q.addColorStop(0, `rgba(0,0,0,${0.45 * sh})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 0.32, 0, 7); g.fill(); g.restore(); } drawObject(o, ct); }
    const order = [...sc.actors].sort((a, b) => a.z - b.z); if (ws) order.sort((a, b) => (st[a.id].carried ? 1 : 0) - (st[b.id].carried ? 1 : 0));
    for (const A of order) {
      if (Math.abs(st[A.id].x - CAM.x) > C.VIEW.cx / CAM.s + 2.2) continue;
      if ((A.visibleFrom != null && ct < A.visibleFrom) || (A.visibleTo != null && ct >= A.visibleTo)) continue; const r = st[A.id]; if (r.y < -20) continue; C.glow(r.x, r.y + 1.0, 1.3, [255, 255, 255], 0.07);
      g.save(); if (r.ang) { g.translate(r.x, r.y + 0.9 * A.k); g.rotate(-r.ang * r.face); g.translate(-r.x, -(r.y + 0.9 * A.k)); }
      let fa = 1; if (A.fade && ct >= A.fade.t) { const u = clamp((ct - A.fade.t) / (A.fade.dur ?? 1)); if (u >= 1) { g.restore(); continue; } fa = 1 - u * u; g.globalAlpha = fa; g.translate(0, u * u * (A.fade.rise ?? 3)); }
      if (A.aura) { const q = A.aura; C.glow(r.x, r.y + 1.0, (q.r ?? 2.2) * (1 + 0.1 * Math.sin(ct * 7)), q.color || [255, 255, 255], (q.a ?? 0.4) * fa); }
      const hg = ws ? sc.world.floor(r.x, ct, r.y + 0.05) : heightAt(sc, r.x, ct), lk = (A.swaps || []).reduce((q, s) => ct >= s.t ? s.look : q, A.look);
      if (!A.crowdMember && !r.nosh && !r.carried && sc.shadow !== false) { g.save(); g.translate(r.x, hg); g.scale(1, 0.16); const sg = g.createRadialGradient(0, 0, 0, 0, 0, 0.6 * A.k); sg.addColorStop(0, 'rgba(0,0,0,.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.beginPath(); g.arc(0, 0, 0.6 * A.k, 0, 7); g.fill(); g.restore(); }
      if (sc.reflect && !A.crowdMember && !r.nosh) { g.save(); g.translate(0, 2 * hg); g.scale(1, -1); g.globalAlpha = sc.reflect === true ? 0.14 : sc.reflect; drawFig(r.P, { x: r.x, y: r.y, k: A.k, face: r.face, look: lk, thin: A.thin, fog: A.fog, speed: r.speed, t: ct }); g.restore(); }
      const mine = ws && [...Object.entries(ws.obj).filter(([id]) => ct < (sc.objects?.[id]?.until ?? 1e9)).map(e => e[1]), ...ws.extra].filter(o => o.holder === A.id);
      const fo = { mid: mine && mine.length ? () => mine.forEach(o => drawObject(o, ct)) : null, hf: ws ? Math.cos(r.turn || 0) : 1, x: r.x, y: r.y, k: A.k, face: ws ? r.fc : r.face, look: lk, thin: A.thin, fog: A.fog, speed: r.speed, t: ct, rim: A.rim };
      if (sc.light && !A.crowdMember) litFig(g, r.P, fo, sc.light, sc); else drawFig(r.P, fo); g.restore();
      if (!ws && A.lift) r.y += C.keys(A.lift, ct)[0];
      if (!ws && A.say) for (const S of A.say) { const d = ct - S.t; if (d >= 0 && d < S.dur) { const al = clamp(d / 0.12) * clamp((S.dur - d) / 0.2), px = S.size ?? 40, u = 1 / C.CAM.s, ls = String(S.text).split('|'); g.save(); g.globalAlpha = al; g.translate(r.x + (S.dx || 0), r.y + 1.95 * A.k * (A.look.scale || 1) + 0.28); g.scale(u, -u); g.font = px + 'px Anton'; const w = Math.max(...ls.map(s => g.measureText(s).width)) + 40, h = ls.length * px * 1.2 + 24; g.fillStyle = 'rgba(8,8,12,.93)'; g.beginPath(); g.roundRect(-w / 2, -h - 16, w, h, 18); g.fill(); g.beginPath(); g.moveTo(-10, -17); g.lineTo(10, -17); g.lineTo(0, 0); g.closePath(); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = S.color || '#fff'; ls.forEach((s, i) => { g.save(); g.translate(0, -h - 16 + 12 + px * 0.62 + i * px * 1.2); g.scale(1, -1); g.scale(1, -1); g.restore(); g.fillText(s, 0, -h - 16 + 12 + px * 0.62 + i * px * 1.2); }); g.restore(); } }
      if (A.tag) { const T = typeof A.tag === 'string' ? { text: A.tag } : A.tag, a0 = clamp((ct - (T.from ?? 0)) / 0.3); if (a0 > 0 && !(T.until != null && ct > T.until)) { const sz = T.size ?? 0.3, ty = r.y + 1.95 * A.k * (A.look.scale || 1) + 0.12 + (r.y - heightAt(sc, r.x, ct)) * 0; g.save(); g.globalAlpha = a0; g.translate(r.x, ty); g.scale(sz / 100, -sz / 100); g.font = '100px Anton, Lalezar'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#000'; g.shadowColor = T.glow || 'rgba(0,0,0,.8)'; g.shadowBlur = 40; g.strokeText(T.text, 0, 0); g.shadowBlur = 0; g.fillStyle = T.color || '#F5F6FA'; g.fillText(T.text, 0, 0); g.restore(); } }
    }
    C.setLayer(1, 1); drawSprites(sc.sprites, ct, 'front'); C.setLayer(1, 1);
    worldFx(sc.fxl, ct); if (D.fg) D.fg(ct, sc.decorParams || {});
    screenFx(sc.fxl, ct);
    if (sc.mg) drawMG(sc.mg, ct, sc.theme ? theme(sc.theme) : TT, sc.dur ?? sc.duration ?? 99);
    if (ws) { const cx = C.VIEW.cx; bubbles(sc.world, ws, ct, (x, y) => [cx + (x - CAM.x) * CAM.s, H / 2 - (y - CAM.y) * CAM.s], { style: story.bubbles || 'dark', accent: TT.accent }); }
    // labels (screen space)
    for (const L of sc.labels || []) { const d = ct - L.t; if (d >= 0 && d < L.dur) { const a = clamp(d / 0.25) * clamp((L.dur - d) / 0.3); if (L.bubble) { const g = C.g, sz = L.size ?? 44, lines = String(L.text).split('|'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = sz + 'px Anton'; const w = Math.max(...lines.map(s => g.measureText(s).width)) + 56, h = lines.length * sz * 1.18 + 34, x = L.x ?? C.VIEW.cx, y = L.y ?? 330; g.globalAlpha = a; g.fillStyle = 'rgba(8,8,12,.92)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 20); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = L.color ?? '#fff'; lines.forEach((s, i) => g.fillText(s, x, y - h / 2 + 17 + sz * 0.62 + i * sz * 1.18)); g.restore(); } else C.stxt(L.text, C.VIEW.cx, L.y ?? 330, L.size ?? (C.VIEW.cx < 540 ? 64 : 96), L.color ?? '#F5F6FA', a); } }
  }
  const VC = document.createElement('canvas'); VC.width = W; VC.height = H; const VG = VC.getContext('2d');
  function drawScene(t) {
    const sc = scenes.find(s => t >= s.start && t < s.start + s.dur) || scenes[scenes.length - 1], i = scenes.indexOf(sc), k = sc.transition, td = TDUR[k], lt = t - sc.start;
    if (!i || !td || lt >= td) return drawOne(t);
    drawOne(sc.start - 0.001); VG.setTransform(1, 0, 0, 1, 0, 0); VG.globalAlpha = 1; VG.drawImage(off, 0, 0); drawOne(t); TG.setTransform(1, 0, 0, 1, 0, 0); TG.globalAlpha = 1; TG.drawImage(off, 0, 0);
    const u = clamp(lt / td), e = eIO(u), A = VC, B = TC; C.bindG(g); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (k === 'fade') { g.drawImage(A, 0, 0); g.globalAlpha = e; g.drawImage(B, 0, 0); g.globalAlpha = 1; }
    else if (k === 'slide' || k === 'whip') { const x = Math.round(-W * e); if (k === 'whip') g.filter = `blur(${Math.round(26 * Math.sin(Math.PI * u))}px)`; g.drawImage(A, x, 0); g.drawImage(B, x + W, 0); g.filter = 'none'; }
    else if (k === 'push_up') { const y = Math.round(-H * e); g.drawImage(A, 0, y); g.drawImage(B, 0, y + H); }
    else if (k === 'zoom') { const z = 1 + 1.6 * e; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.scale(0.8 + 0.2 * e, 0.8 + 0.2 * e); g.drawImage(B, -W / 2, -H / 2); g.restore(); g.save(); g.globalAlpha = 1 - e; g.translate(W / 2, H / 2); g.scale(z, z); g.drawImage(A, -W / 2, -H / 2); g.restore(); }
    else { g.drawImage(A, 0, 0); g.save(); g.beginPath(); if (k === 'iris') g.arc(W / 2, H / 2, 1110 * e, 0, 7); else { const x = (W + 420) * e; g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - 420, H); g.lineTo(0, H); } g.clip(); g.drawImage(B, 0, 0); g.restore(); if (k === 'wipe' && u < 1) { const x = (W + 420) * e; g.fillStyle = TT.accent; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 46, 0); g.lineTo(x - 374, H); g.lineTo(x - 420, H); g.fill(); } }
    return sc;
  }
  function drawOne(t) {
    C.bindG(g); let sc = scenes.find(s => t >= s.start && t < s.start + s.dur) || scenes[scenes.length - 1]; const lt = clamp(t - sc.start, 0, sc.dur), ct = content(sc, lt);
    if (sc.panels) {
      const horiz = sc.split !== 'v';
      sc.panels.forEach((p, i) => { C.bindG(horiz ? PH[i] : PG[i]); C.VIEW.cx = horiz ? 540 : 270; (horiz ? PH[i] : PG[i]).setTransform(1, 0, 0, 1, 0, 0); paint(p, ct); });
      C.VIEW.cx = 540; C.bindG(g); C.screen(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      if (horiz) {
        sc.panels.forEach((p, i) => { const cy = p.cropY ?? 1040; g.drawImage(PHC[i], 0, cy - 480, 1080, 960, 0, i * 960, 1080, 960); });
        const dv = g.createLinearGradient(0, 0, W, 0); dv.addColorStop(0, 'rgba(255,200,90,0)'); dv.addColorStop(0.5, 'rgba(255,200,90,.95)'); dv.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = dv; g.fillRect(0, 957, W, 6);
      } else {
        g.drawImage(PC[0], 0, 0); g.drawImage(PC[1], 540, 0);
        const dv = g.createLinearGradient(0, 0, 0, H); dv.addColorStop(0, 'rgba(255,200,90,0)'); dv.addColorStop(0.5, 'rgba(255,200,90,.95)'); dv.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = dv; g.fillRect(537, 0, 6, H);
      }
      for (const L of sc.labels || []) { const d = ct - L.t; if (d >= 0 && d < L.dur) C.stxt(L.text, L.x ?? 540, L.y ?? 330, L.size ?? 80, L.color ?? '#F5F6FA', clamp(d / 0.25) * clamp((L.dur - d) / 0.3)); }
    } else { C.bindG(TG); TG.setTransform(1, 0, 0, 1, 0, 0); paint(sc, ct); const rl = CAM.roll || 0; C.bindG(g); g.setTransform(1, 0, 0, 1, 0, 0); if (Math.abs(rl) > 0.0005) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(rl); const kz = 1 + Math.abs(rl) * 2.1; g.scale(kz, kz); g.translate(-W / 2, -H / 2); g.drawImage(TC, 0, 0); g.restore(); } else g.drawImage(TC, 0, 0); }
    // vignette
    C.screen(); const vg = W > H ? g.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1240) : g.createRadialGradient(540, 920, 560, 540, 920, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, sc.v2 && DECORS[sc.decor].mg ? 'rgba(0,0,0,.22)' : DECORS[sc.decor]?.vig ? `rgba(${DECORS[sc.decor].vig})` : 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // transitions
    const nx = scenes[scenes.indexOf(sc) + 1], tin = sc.transition || 'dip', first = sc === scenes[0], last = sc === scenes[scenes.length - 1];
    let black = 0, white = 0; if (!first && tin === 'dip') black = Math.max(black, 1 - lt / 0.3); if (!first && tin === 'flash') white = Math.max(white, 1 - lt / 0.35); if (first && story.fadeIn !== false) black = Math.max(black, 1 - lt / 0.4);
    if (nx && (nx.transition || 'dip') === 'dip') black = Math.max(black, rm(sc.dur - 0.25, sc.dur, lt)); if (nx && nx.transition === 'flash') white = Math.max(white, rm(sc.dur - 0.15, sc.dur, lt)); if (last && story.fadeOut !== false) black = Math.max(black, rm(sc.dur - 0.5, sc.dur, lt));
    if (black > 0) { g.fillStyle = `rgba(0,0,0,${clamp(black)})`; g.fillRect(0, 0, W, H); } if (white > 0) { g.fillStyle = `rgba(255,255,255,${clamp(white)})`; g.fillRect(0, 0, W, H); }
    return sc;
  }
  function frame(n) {
    sizeTo(story);
    const sc0 = scenes.find(s => n / FPS * SP >= s.start && n / FPS * SP < s.start + s.dur) || scenes[scenes.length - 1], K = sc0.blur ?? story.motionBlur ?? 3, step = K >= 5 ? 0.22 : 0.25; WORDS.map = story.words || null; applyPaint(story.paint); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const tc = n / FPS * SP + 1e-4, cc = story.cleanCuts && (scenes.find(s => tc >= s.start && tc < s.start + s.dur) || scenes[scenes.length - 1]);   // cleanCuts: motion blur never mixes two shots
    for (let k = 0; k < K; k++) { let q = (n + (k - (K - 1) / 2) * step) / FPS * SP; if (cc) q = Math.min(cc.start + cc.dur - 1e-4, Math.max(cc.start + 1e-6, q)); drawScene(Math.min(raw - 0.001, Math.max(0, q))); g.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 / (k + 1); ctx.drawImage(off, 0, 0); } ctx.globalAlpha = 1; applyFilter(ctx, story.filter, n); WORDS.map = null;
  }
  return { frame, NFRAMES, FPS, total, compiled: scenes, speed: SP, scenes: scenes.map(s => ({ id: s.id, t0: s.start / SP, t1: (s.start + s.dur) / SP })) };
}

// channel handle, baked into the picture (browser export); the player page shows the same pill as HTML
export function drawHandle(c, text) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.font = "700 30px 'Barlow Condensed'"; if ('letterSpacing' in c) c.letterSpacing = '4px'; const w = c.measureText(text).width + 48; c.beginPath(); c.roundRect(W / 2 - w / 2, 22, w, 42, 21); c.fillStyle = 'rgba(14,12,36,.7)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,200,110,.5)'; c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(text, W / 2 + 2, 44); c.restore(); }
export const loadFonts = () => Promise.all([document.fonts.load('40px Anton'), document.fonts.load('40px Lalezar', 'ع'), document.fonts.load("700 30px 'Barlow Condensed'")]);
export async function boot() {
  const q = new URLSearchParams(location.search), url = q.get('story'); if (!url) throw new Error('missing ?story=');
  const story = await (await fetch(url)).json();
  await C.loadImages(story.scenes.flatMap(spriteSrcs));
  await loadFonts();
  const wm = document.getElementById('wm'); if (wm) wm.querySelector('span').textContent = story.handle || '@Two_PathsStories'; if (wm && story.thumbnail) wm.style.display = 'none';   // thumbnails only: YouTube shows the channel name beside them
  const R = createRenderer(story, document.getElementById('c')); const sg = document.getElementById('stage'); if (sg && story.size) { sg.style.width = W + 'px'; sg.style.height = H + 'px'; if (wm) wm.style.width = W + 'px'; }
  window.review = () => review(window.STUDIO.story, window.STUDIO.R); window.STUDIO = { R, story }; window.loadStory = async st => { await C.loadImages(st.scenes.flatMap(spriteSrcs)); const r = createRenderer(st, document.getElementById('c')); window.STUDIO = { R: r, story: st }; window.setFrame = r.frame; return { n: r.NFRAMES, total: r.total }; }; window.NFRAMES = R.NFRAMES; window.EVENTS = { scenes: R.scenes, total: R.total }; window.setFrame = R.frame; R.frame(0); window.READY = true;
}
