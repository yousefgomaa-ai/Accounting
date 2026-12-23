// ENGINE 2 – turns "steps" into a living world: walking to people/things, sitting, giving, hugging, carrying…
// Everything is compiled once (fix-point over actors that depend on each other); state(t) is a pure function of t.
import { clamp, lerp, eIO, eOut } from './core.js';
import { ACTS2, ALIAS, POSTURES, MOODS, HIP, gait, restPose, clipPose, blend } from './acts.js';
import { OBJECTS } from '../library/objects.js';
import { PROPS } from '../library/props.js';

// lowest point of each object below its grip (so it rests ON the floor/table)
const BASE = { bag: 0.4, briefcase: 0.33, trophy: 0.07, ball: 0.04, gift: 0.07, crate: 0.07, cup: 0.05, laptop: 0.02, dumbbell: 0.1, barbell: 0.25, helmet: 0.03, toy_car: 0.05, heart: 0.01, balloon: 0 };
const GAP = { hug: 0.4, pat: 0.52, high_five: 0.86, shake_hands: 0.92, give: 0.86, take: 0.86, shove: 0.66, punch: 0.7, kick: 0.86, carry: 0.5, talk: 1.3 };
const WORDS = s => String(s).replace(/\|/g, ' ').trim().split(/\s+/).length;
export const readTime = s => Math.max(1.1, 0.55 + 0.3 * WORDS(s));
const SEATS = { sit: 1, lie: 1 };
const trap = (u, r) => { const v = 1 / (1 - r); return u < r ? 0.5 * v * u * u / r : u < 1 - r ? v * (u - r / 2) : 1 - 0.5 * v * (1 - u) * (1 - u) / r; };
const trapV = (u, r) => clamp(Math.min(u / r, (1 - u) / r));
export const actName = n => ALIAS[n] || n;

export function buildWorld(sc, { look, solids, floor0 = 0 }) {
  const warn = [], W = { seg: {}, cue: {}, carry: {}, obj: {}, warn };
  const solidTop = (s, x) => s.steps ? s.y0 + (s.y1 - s.y0) * Math.min(s.steps, Math.floor((x - s.x0) / (s.x1 - s.x0) * s.steps) + 1) / s.steps : s.y1;
  const floor = (x, t = 0, yr = 99) => { let h = floor0; for (const s of solids) { const p = s.p; if ((p.fall != null && t >= p.fall + 0.05) || (p.t0 != null && t < p.t0) || (p.t1 != null && t >= p.t1) || x < s.x0 || x > s.x1) continue; const y = solidTop(s, x); if (y > h && y <= yr + 0.55) h = y; } return h; };
  const props = {}; for (const p of sc.props || []) { const n = p.id || p.type; if (!props[n]) props[n] = p; }
  const pX = p => p.x ?? p.c ?? (p.x0 + p.x1) / 2, seatOf = p => PROPS[p.type]?.seat, topOf = p => PROPS[p.type]?.top ?? PROPS[p.type]?.seat;
  const A = (sc.actors || []).filter(a => !a.crowd).map((a, i) => { const L = look(a); return { ...a, look: L, k: a.scale || 1, K: (a.scale || 1) * (L.scale || 1), seed: i * 1.7 + 0.4, z: a.z ?? 0 }; });
  const by = Object.fromEntries(A.map(a => [a.id, a]));
  // declared objects + objects held from the start
  const decl = {}; for (const [id, o] of Object.entries(sc.objects || {})) decl[id] = { item: id, ...(typeof o === 'string' ? { item: o } : o) };
  for (const a of A) for (const h of [].concat(a.holds || [])) { const id = decl[h] ? h : `${h}@${a.id}`; decl[id] = { item: h, ...(decl[h] || {}), holder: a.id }; }
  for (const [id, o] of Object.entries(decl)) if (!OBJECTS[o.item]) throw new Error(`scene "${sc.id}": unknown object "${o.item}" (${id}). Known: ${Object.keys(OBJECTS).join(', ')}`);

  const segAt = (id, t) => { const S = W.seg[id]; if (!S || !S.length) return null; let lo = 0; while (lo < S.length - 1 && t >= S[lo].b) lo++; return S[lo]; };
  function xOf(id, t) {
    if (by[id]) { const c = (W.carry[id] || []).find(c => t >= c.a && t < c.b); if (c) return xOf(c.by, t); const s = segAt(id, t); if (!s) return by[id].x ?? 0; return s.x0 + (s.x1 - s.x0) * s.prog(clamp((t - s.a) / (s.b - s.a))); }
    if (props[id]) return pX(props[id]); if (W.obj[id]) return W.obj[id].pos ? W.obj[id].pos(t)[0] : (W.obj[id].x ?? 0); return null;
  }
  const holding = (id, t) => Object.entries(W.obj).filter(([, o]) => { let h = o.holder; for (const e of o.ev || []) if (e.t <= t) h = e.to ?? null; return h === id; }).map(e => e[0]);

  function compile(a) {
    const S = []; let x = a.x ?? 0, y = a.y ?? floor(x, 0, 99), face = a.face === 'left' ? -1 : a.face === 'right' ? 1 : a.face ?? 1, post = 'stand', arg = {}, mood = a.mood || 'normal', tc = 0; const K = a.K, notes = [];
    if (a.pose) { const ac = ACTS2[actName(a.pose)]; if (ac?.posture) { post = ac.posture; if (a.on && props[a.on]) { const p = props[a.on]; x = a.x ?? pX(p); y = floor(x, 0, p.y ?? 0); if (seatOf(p)) arg = { seat: seatOf(p) / K }; } } }
    if (a.face == null) { const f = (a.steps || []).find(s => typeof s.to === 'number'); if (!f && A.length > 1 && !(a.steps || []).some(s => s.to || s.with)) { const o = A.find(b => b !== a && b.x != null); if (o) face = Math.sign((o.x ?? 0) - x) || 1; } }
    const lin = u => u;
    const add = (act, dur, o = {}) => { const s = { a: tc, b: tc + Math.max(dur, 0.02), act, x0: x, x1: x, y0: y, y1: y, f0: S.length ? S[S.length - 1].face : face, face, p0: post, p1: post, a0: arg, a1: arg, mood, st: {}, prog: lin, ...o }; S.push(s); tc = s.b; x = s.x1; y = s.y1; post = s.p1; arg = s.a1; return s; };
    const wait = t => { if (t > tc + 0.01) add('idle', t - tc); };
    const up = () => { if (post === 'stand') return; const dn = post === 'lie' || post === 'down' || post === 'floor'; add(dn ? 'get_up' : 'stand', dn ? 1.0 : 0.5, { p1: 'stand', a1: {} }); };
    const go = (tx, act, st = {}) => {
      const ac = ACTS2[act]; up(); if (typeof tx === 'function') { let d = 1; for (let i = 0; i < 4; i++) { const q = tx(tc + d); d = Math.abs(q - x) / (st.speed || ac.speed) + 0.25; } tx = tx(tc + d); }
      const D = Math.abs(tx - x); if (D < 0.04) return; face = Math.sign(tx - x) * (st.back ? -1 : 1);
      const v = (st.speed || ac.speed * (MOODS[mood].speed || 1)) * Math.sqrt(K), ramp = ac.run ? 0.35 : 0.28, dur = st.dur ?? D / v + ramp, r = clamp(ramp / dur, 0.05, 0.45), n = 40, ys = [y];
      const prog = u => trap(u, r); for (let i = 1; i <= n; i++) ys.push(floor(lerp(x, tx, prog(i / n)), tc + dur * i / n, ys[i - 1]));
      add(act, dur, { x1: tx, y1: ys[n], ys, r, prog, st, v: D / (dur * (1 - r)) });
    };
    const near = (id, gap) => t => { const q = xOf(id, t) ?? x; return q + (Math.sign(x - q) || -1) * gap; };
    (a.steps || []).forEach((raw, idx) => {
      const st = typeof raw === 'string' ? { act: raw } : { ...raw }; let act = actName(st.act || (st.say ? 'talk' : 'idle')); const ac = ACTS2[act];
      if (!ac) throw new Error(`scene "${sc.id}" actor "${a.id}": unknown act "${st.act}" (known: ${Object.keys(ACTS2).join(', ')})`);
      for (const ref of [st.to, st.with, st.on]) if (typeof ref === 'string' && !by[ref] && !props[ref] && !decl[ref] && !W.obj[ref] && !['left', 'right'].includes(ref)) throw new Error(`scene "${sc.id}" actor "${a.id}" step ${idx + 1}: "${ref}" is not an actor, prop or object in this scene`);
      if (st.after) wait(W.cue[st.after] ?? 0); if (st.at != null) wait(st.at); if (st.delay) add('idle', st.delay); const only = !st.act && !st.say && st.dur == null;
      for (const c of W.carry[a.id] || []) if (tc > c.a - 0.6 && tc < c.b) { wait(c.b); x = c.x; y = c.y; }
      if (st.mood) { if (!MOODS[st.mood]) throw new Error(`scene "${sc.id}" actor "${a.id}": unknown mood "${st.mood}" (known: ${Object.keys(MOODS).join(', ')})`); mood = st.mood; }
      if (only) { W.next[`${a.id}:${idx + 1}`] = tc; if (st.id) W.next[st.id] = tc; if (st.face != null) face = st.face === 'left' ? -1 : st.face === 'right' ? 1 : typeof st.face === 'string' ? Math.sign((xOf(st.face, tc) ?? x) - x) || face : st.face; return; }
      const tgt = st.with ?? (typeof st.to === 'string' && by[st.to] ? st.to : null), t0 = tc;
      const face_ = () => { if (st.face != null) face = st.face === 'left' ? -1 : st.face === 'right' ? 1 : typeof st.face === 'string' ? Math.sign((xOf(st.face, tc) ?? x) - x) || face : st.face; else if (tgt && by[tgt]) face = Math.sign(xOf(tgt, tc) - x) || face; };
      if (ac.move) {
        if (act === 'enter') { const d = st.from === 'right' || (typeof st.to === 'number' && st.from == null && st.to > 0) ? 1 : -1; if (!S.length || S.every(s => s.act === 'idle')) { const tx = typeof st.to === 'number' ? st.to : typeof st.to === 'string' ? near(st.to, 0.9)(tc) : a.x ?? 0; x = tx + d * (st.dist ?? 3); y = floor(x, tc, 99); if (S.length) S.forEach(s => { s.x0 = s.x1 = x; s.y0 = s.y1 = y; s.off = true; }); } go(typeof st.to === 'string' ? near(st.to, st.gap ?? 0.9) : st.to ?? a.x ?? 0, st.run ? 'run' : 'walk', st); }
        else if (act === 'exit') go(st.to === 'left' || (st.to == null && x < 0) ? x - (st.dist ?? 4) : typeof st.to === 'number' ? st.to : x + (st.dist ?? 4), st.run ? 'run' : 'walk', st);
        else if (st.to == null) notes.push(`الخطوة ${idx + 1} (${act}) محتاجة "to"`);
        else { const id = typeof st.to === 'string' ? st.to : null; go(id ? near(id, st.gap ?? (by[id] ? 0.45 * (K + by[id].K) : props[id] ? (seatOf(props[id]) ? 0 : 0.55) : 0.42 * K)) : st.to, act, st); }
      } else if (ac.jump) {
        up(); const x1 = typeof st.to === 'string' ? near(st.to, 0.6)(tc) : st.to ?? x; if (x1 !== x) face = Math.sign(x1 - x); else face_(); const h = st.h ?? 0.55, dur = st.dur ?? 0.55 + 0.35 * Math.sqrt(h) + 0.05 * Math.abs(x1 - x), y1 = floor(x1, tc + dur, y + h + 0.2); add('jump', dur, { x1, y1, h, st, prog: u => clamp((u - 0.2) / 0.62) });
      } else if (ac.climb) { up(); face_(); const y1 = st.y ?? y + 2; add('climb', st.dur ?? Math.abs(y1 - y) / (st.speed || 1.1), { y1, st }); }
      else if (ac.posture) {
        if (st.on && props[st.on]) { const p = props[st.on]; if (Math.abs(pX(p) - x) > 0.12) go(pX(p) + (st.dx || 0), 'walk'); if (seatOf(p) && SEATS[act]) st.seat = seatOf(p); if (p.face) face = p.face; } face_();
        if (ac.posture !== 'stand' && post !== 'stand' && post !== ac.posture && (post === 'lie' || post === 'down')) up();
        add(act, st.dur ?? ac.dur, { p1: ac.posture, a1: st.seat ? { seat: st.seat / K } : ac.posture === 'sit' ? { seat: (st.seat ?? 0.5) / K } : {}, st });
        if (ac.posture !== 'stand' && !st.on && act === 'sit' && !st.seat) notes.push(`الخطوة ${idx + 1}: قاعد في الهوا – حط "on" على كرسي/كنبة`);
      } else {
        // people + object acts: walk close enough first, then face the other one
        const objId = ac.takes && !tgt ? (st.item && (W.obj[st.item] ? st.item : Object.keys(W.obj).find(k => W.obj[k].item === st.item && !W.obj[k].implicit))) : null;
        if (tgt && by[tgt] && GAP[act] && act !== 'talk') { const g = (st.gap ?? GAP[act]) * (K + by[tgt].K) / 2, d = Math.abs(xOf(tgt, tc) - x); if (d > g + 0.12) go(near(tgt, g), st.run ? 'run' : 'walk', {}); }
        else if (objId && W.obj[objId].pos) { const ox = xOf(objId, tc); if (Math.abs(ox - x) > 0.62 * K || Math.abs(ox - x) < 0.2 * K) go(near(objId, 0.42 * K), st.run ? 'run' : 'walk', {}); face = Math.sign(ox - x) || face; }
        else if (st.on && props[st.on]) { const p = props[st.on]; if (Math.abs(pX(p) - x) > 0.9) go(near(st.on, 0.62), 'walk', {}); face = Math.sign(pX(p) - x) || face; }
        if (!ac.upper && post !== 'stand' && act !== 'get_up') up(); face_();
        if (act === 'get_up') { up(); } else {
          const s = add(act, st.dur ?? (st.say ? Math.max(ac.fn ? 0 : ac.dur, readTime(st.say)) : ac.dur), { st: { ...st, tgt, objId } }); if (ac.after) { s.p1 = post = ac.after; s.keep = true; }
        }
      }
      if (st.say) { const last = S[S.length - 1]; a._said.push({ t: Math.max(t0, act === 'talk' ? last.a : t0), dur: st.sayDur ?? Math.max(readTime(st.say), last.b - last.a), text: st.say, color: st.color, size: st.size, loud: act === 'shout' }); }
      W.next[`${a.id}:${idx + 1}`] = tc; if (st.id) W.next[st.id] = tc; if (st.id) W.next[st.id + ':start'] = t0;
    });
    W.next[a.id] = tc; a.notes = notes; a.end = tc; if (!S.length) add('idle', 0.05); return S;
  }

  // object ownership timeline
  function objects() {
    const O = {}; for (const [id, o] of Object.entries(decl)) O[id] = { ...o, ev: [] };
    const held = {}; for (const a of A) held[a.id] = Object.keys(O).filter(k => O[k].holder === a.id);
    const evs = []; for (const a of A) for (const s of W.seg[a.id]) { const ac = ACTS2[s.act]; if (ac && (ac.takes || ac.gives || ac.drops)) evs.push({ t: s.a + ac.grab * (s.b - s.a), a, s, ac }); } evs.sort((p, q) => p.t - q.t);
    for (const e of evs) {
      const { a, s, ac, t } = e, st = s.st, K = a.K, ax = xOf(a.id, t), item = st.item; let id = null; const mine = held[a.id];
      if (ac.takes) { const src = st.tgt ? held[st.tgt] : null; id = item && O[item] ? item : (src || []).find(k => !item || O[k].item === item) || (st.objId && O[st.objId] ? st.objId : null) || (!src && Object.keys(O).find(k => (!item || O[k].item === item) && !Object.values(held).some(h => h.includes(k)))) || null; if (!id && item) { id = `${item}#${evs.indexOf(e)}`; O[id] = { item, implicit: true, holder: st.tgt || null, x: ax + s.face * 0.42 * K, ev: [] }; } }
      else { id = item && mine.includes(item) ? item : mine.find(k => !item || O[k].item === item); if (!id && item) { id = `${item}#${evs.indexOf(e)}`; O[id] = { item: O[item]?.item || item, implicit: true, holder: a.id, ev: [] }; } }
      if (!id) { a.notes.push(`${s.act}: مفيش حاجة في إيده / محدد "item"`); continue; } if (!OBJECTS[O[id].item]) throw new Error(`scene "${sc.id}" actor "${a.id}": unknown object "${item}" (known: ${Object.keys(OBJECTS).join(', ')})`);
      for (const h of Object.values(held)) { const i = h.indexOf(id); if (i >= 0) h.splice(i, 1); } s.obj = id;
      if (ac.takes) { O[id].ev.push({ t, to: a.id, from: st.tgt }); mine.push(id); }
      else if (ac.gives) { if (!st.tgt) { a.notes.push('give محتاجة "to" (الشخص اللي هياخد)'); mine.push(id); continue; } O[id].ev.push({ t, to: st.tgt, from: a.id }); held[st.tgt].push(id); }
      else { const p = st.on && props[st.on], kind = ac.drops, x1 = p ? pX(p) : kind === 'throw' ? (typeof st.to === 'number' ? st.to : st.tgt ? xOf(st.tgt, t + 0.7) : ax + s.face * (st.dist ?? 3.5)) : ax + s.face * 0.42 * K, y1 = p && topOf(p) ? (p.y ?? 0) + topOf(p) : floor(x1, t, s.y0 + 0.4); const fl = kind === 'throw' ? 0.35 + 0.11 * Math.abs(x1 - ax) : kind === 'fall' ? 0.38 : 0; O[id].ev.push({ t, to: null, kind, x: x1, y: y1, fl, face: s.face, by: a.id }); if (kind === 'throw' && st.tgt) { O[id].ev.push({ t: t + fl, to: st.tgt, caught: true }); held[st.tgt].push(id); } }
    }
    return O;
  }
  // fix-point
  for (let pass = 0; pass < 9; pass++) {
    W.next = {}; const seg = {}; for (const a of A) { a._said = []; seg[a.id] = compile(a); } const key = JSON.stringify(W.next); W.seg = seg; W.cue = W.next;
    const carry = {}; for (const a of A) { let open = null; for (const s of seg[a.id]) { const ac = ACTS2[s.act]; if (ac?.carries && s.st.tgt) open = { who: s.st.tgt, a: s.a + ac.grab * (s.b - s.a), by: a.id }; else if (ac?.releases && open) { const c = { ...open, b: s.a + ac.grab * (s.b - s.a) }; c.x = s.x0 + s.face * 0.5 * a.K; c.y = s.y0; (carry[c.who] ||= []).push(c); open = null; } } if (open) (carry[open.who] ||= []).push({ ...open, b: 1e9, x: 0, y: 0 }); }
    W.carry = carry; W.obj = objects(); for (const o of Object.values(W.obj)) o.pos = null; bindPos(); if (key === W.lastKey) break; W.lastKey = key; if (pass === 8) warn.push('توقيتات متداخلة بين الشخصيات (after) – راجع الترتيب');
  }
  for (const a of A) { a.said = [...(a.say || []), ...a._said]; for (const n of a.notes) warn.push(`${a.id}: ${n}`); }

  function bindPos() { for (const [id, o] of Object.entries(W.obj)) o.pos = t => { let e = null; for (const q of o.ev) if (q.t <= t) e = q; const h = e ? e.to : o.holder; if (h) return [xOf(h, t), 0]; if (e) return [e.x, e.y]; const p = o.on && props[o.on]; return [p ? pX(p) + (o.dx || 0) : o.x ?? 0, o.y ?? (p && topOf(p) ? (p.y ?? 0) + topOf(p) : floor(o.x ?? 0, t))]; }; }

  // ---------- pose of one segment ----------
  function segPose(a, s, t) {
    const dur = s.b - s.a, tl = clamp(t - s.a, 0, dur), u = tl / dur, ac = ACTS2[s.act], K = a.K, m = MOODS[s.mood] || {}, x = s.x0 + (s.x1 - s.x0) * s.prog(u); let y = lerp(s.y0, s.y1, u), P, turn = 0, speed = 0, ang = 0;
    if (ac.move) {
      const q = u * 40, i = Math.min(39, Math.floor(q)); y = lerp(s.ys[i], s.ys[i + 1], q - i); const w = trapV(u, s.r), D = Math.abs(s.x1 - s.x0), d = D * s.prog(u) / K, run = !!ac.run, f = run ? 0.36 : 0.6, v = s.v / Math.sqrt(K);
      const S0 = run ? clamp(0.3 + 0.035 * v, 0.34, 0.5) : clamp(0.17 + 0.075 * v, 0.17, 0.33), half = S0 / f, n = Math.max(1, Math.round(D / K / half)), S = Math.min(D / K / n * f, run ? 0.54 : 0.36); speed = s.v * w; const rest = restPose('stand', {}, s.mood, t, a.seed);
      if (ac.crawl) { const c = d / 0.5 * Math.PI * 2, sg = Math.sin(c); P = { hip: [-0.3, 0.4 + 0.015 * Math.sin(c * 2)], lean: 1.28, tilt: -0.55, feet: [[-0.62 + 0.12 * sg, 0.04], [-0.62 - 0.12 * sg, 0.04]], hands: [[0.32 - 0.14 * sg, 0.02 + 0.06 * Math.max(0, Math.cos(c))], [0.32 + 0.14 * sg, 0.02 + 0.06 * Math.max(0, -Math.cos(c))]] }; }
      else { P = gait(d, v, run, { ...m, ...(ac.gm || {}), S, amp: clamp(0.35 + 0.65 * w) }); P.lean += (u < 0.5 ? 0.1 : -0.12) * (1 - w) * (run ? 1.3 : 0.5); if (s.st.back) P.feet = P.feet.map(q => [-q[0], q[1]]); if (ac.hands) P.hands = ac.hands.map(h => [...h]); }
      P = blend(rest, P, eIO(clamp(Math.min(tl / 0.16, (dur - tl) / 0.2))));
    } else if (ac.jump) {
      const f = clamp((u - 0.2) / 0.62), B = restPose('stand', {}, s.mood, t, a.seed), cr = POSTURES.crouch(), fly = { hip: [0, HIP + 0.02], lean: 0.12, tilt: -0.15, feet: [[0.24, 0.2 + 0.1 * Math.sin(Math.PI * f)], [-0.2, 0.12 + 0.12 * Math.sin(Math.PI * f)]], hands: [[0.32, 1.5 - 0.3 * f], [-0.2, 1.4 - 0.3 * f]] };
      y = lerp(s.y0, s.y1, f) + s.h * 4 * f * (1 - f); cr.hands = [[-0.35, 0.85], [-0.42, 0.8]];
      P = u < 0.2 ? blend(B, cr, eIO(u / 0.16)) : u < 0.82 ? blend(cr, fly, eOut((u - 0.2) / 0.14)) : blend(blend(fly, { ...POSTURES.crouch(), hands: [[0.4, 0.8], [-0.2, 0.85]] }, eOut((u - 0.82) / 0.07)), B, eIO((u - 0.88) / 0.12)); if (s.st.flip) ang = 2 * Math.PI * eIO((u - 0.22) / 0.56) * (s.st.flip < 0 ? -1 : 1); speed = Math.abs(s.x1 - s.x0) / dur;
    } else if (ac.climb) { const c = (y - s.y0) / K / 0.55 * Math.PI, q = Math.sin(c); P = { hip: [-0.12, HIP - 0.04], lean: 0.1, tilt: -0.3, feet: [[0.2, 0.18 + 0.16 * q], [0.2, 0.18 - 0.16 * q]], hands: [[0.3, 1.52 - 0.18 * q], [0.3, 1.52 + 0.18 * q]] }; }
    else if (ac.posture) { const w = eIO(u); P = blend(restPose(s.p0, s.a0, s.mood, t, a.seed), restPose(s.p1, s.a1, s.mood, t, a.seed), w); const q = Math.sin(Math.PI * w); if (s.p0 !== s.p1) { P.lean += 0.32 * q * (s.p1 === 'lie' ? -0.3 : 1); P.tilt -= 0.2 * q; } }
    else { const B = restPose(s.p0, s.a0, s.mood, t, a.seed), r = clipPose(ac, B, tl, dur, t); P = r.P; turn = r.turn; }
    if (ang) y += 0; const fc = s.f0 !== s.face ? lerp(s.f0, s.face, eIO(tl / 0.2)) : s.face; return { P, x, y, fc: Math.abs(fc) < 0.08 ? 0.08 * (fc < 0 ? -1 : 1) : fc, face: s.face, speed, turn, ang, seg: s, u };
  }
  function base(a, t) {
    const S = W.seg[a.id], s = segAt(a.id, t), i = S.indexOf(s); let r;
    if (t >= s.b) { const B = restPose(s.p1, s.a1, s.mood, t, a.seed), q = segPose(a, s, s.b), w = s.keep ? 0 : eIO((t - s.b) / 0.25); r = { ...q, P: blend(q.P, B, w), speed: 0, turn: 0, fc: s.face, rest: true }; }
    else { r = segPose(a, s, t); const tl = t - s.a; if (i > 0 && tl < 0.2) { const pv = S[i - 1], q = segPose(a, pv, pv.b); r.P = blend(q.P, r.P, eIO(tl / 0.2)); } }
    r.a = a; r.K = a.K; return r;
  }
  const J = r => { const { P, K, x, y, fc } = r, L = P.lean, b = L + (P.tilt || 0), hip = [x + fc * P.hip[0] * K, y + P.hip[1] * K], ch = [hip[0] + Math.sin(L) * fc * 0.47 * K, hip[1] + Math.cos(L) * 0.47 * K]; return { hip, chest: ch, head: [ch[0] + Math.sin(b) * fc * 0.23 * K, ch[1] + Math.cos(b) * 0.23 * K] }; };
  const loc = (r, p) => [(p[0] - r.x) / (r.fc * r.K), (p[1] - r.y) / r.K], wor = (r, h) => [r.x + r.fc * h[0] * r.K, r.y + h[1] * r.K];
  const pull = (r, i, p, w) => { const q = loc(r, p), h = r.P.hands[i]; r.P.hands[i] = [lerp(h[0], q[0], w), lerp(h[1], q[1], w)]; };
  const bell = (u, p, a = 0.3, b = 0.3) => eIO((u - p + a) / a) * (1 - eIO((u - p - 0.04) / b));

  function state(t) {
    const st = {}; for (const a of A) { const r = st[a.id] = base(a, t); r.P = { ...r.P, hands: r.P.hands.map(h => [...h]) }; }
    // carried people
    for (const [who, L] of Object.entries(W.carry)) for (const c of L) { const r = st[who], q = st[c.by]; if (!r || !q || t < c.a) continue; if (t < c.b) { const w = eIO((t - c.a) / 0.4), hy = q.y + (q.P.hands[0][1] + 0.02) * q.K, ty = Math.max(q.y, hy - 0.42 * r.K), tx = q.x + q.fc * 0.36 * q.K; r.x = lerp(r.x, tx, w); r.y = lerp(r.y, ty, w); r.fc = r.face = -q.face; r.carried = true; r.P = blend(r.P, { hip: [0, 0.5], lean: 0.12, tilt: 0.1, feet: [[0.3, 0.22], [0.24, 0.16]], hands: [[0.44, 1.12], [0.36, 1.08]] }, w); q.P.hands = [loc(q, [r.x - q.fc * -0.04, r.y + 0.5 * r.K]), loc(q, [r.x, r.y + 0.9 * r.K])]; } else if (t < c.b + 0.35) { const w = eIO((t - c.b) / 0.35); r.y = lerp(c.y + 0.3 * r.K, r.y, w); } }
    // holding: the object decides where the hand is, the act may use the other hand
    const own = {}; for (const [id, o] of Object.entries(W.obj)) { let e = null, pe = null; for (const q of o.ev) if (q.t <= t) { pe = e; e = q; } const h = e ? e.to : o.holder; if (h && st[h]) (own[h] ||= []).push(id); void pe; }
    for (const [aid, ids] of Object.entries(own)) {
      const r = st[aid], ob = OBJECTS[W.obj[ids[0]].item], s = r.seg, ac = ACTS2[s.act]; if (r.carried) continue; const objAct = !r.rest && (ac.cat === 'object' || ['hammer', 'dig', 'lift_weight', 'type', 'write', 'celebrate'].includes(s.act)), dy = r.P.hip[1] - HIP, dx = r.P.hip[0], H = r.P.hands;
      let hp; if (ob.grip === 'two') hp = [[0.34 + dx, 1.03 + dy], [0.3 + dx, 0.99 + dy]]; else if (ob.grip === 'hang') hp = [[H[0][0] * 0.35 + 0.05 + dx * 0.6, 0.68 + dy], null]; else if (ob.grip === 'over') hp = [[0.08, 1.87 + dy], [0.02, 1.87 + dy]]; else hp = [[0.3 + dx, 1.02 + dy + 0.01 * Math.sin(t * 2)], null];
      if (!objAct) { const g0 = H[0]; r.P.hands = [hp[0], hp[1] || (ac.upper && !r.rest && s.act !== 'idle' ? g0 : H[1])]; const gb = W.obj[ids[0]].ev.filter(e => e.t <= t && e.to === aid).pop(); if (gb && t - gb.t < 0.3) { const w = eIO((t - gb.t) / 0.3); r.P.hands = [0, 1].map(i => [lerp(H[i][0], r.P.hands[i][0], w), lerp(H[i][1], r.P.hands[i][1], w)]); } }
      else if (ob.grip === 'hang' && ['put', 'pickup', 'drop'].includes(s.act)) r.P.hands[0][1] += (0.4 - 0.12) * bell(r.u, 0.5, 0.45, 0.4);
    }
    // contacts: hands really meet the other body / the object
    for (const a of A) {
      const r = st[a.id]; if (r.rest) continue; const s = r.seg, ac = ACTS2[s.act], o = s.st.tgt && st[s.st.tgt], u = r.u, tl = t - s.a, g = ac.grab ?? 0.5;
      if (o && !r.carried && !o.carried) {
        const j = J(o), me = J(r); const free = q => q.rest || ['idle', 'wait', 'talk', 'nod'].includes(q.seg.act) || q.seg.act === s.act;
        if (s.act === 'give' || (s.act === 'take' && s.st.tgt)) { const mid = [(r.x + o.x) / 2, ((r.y + 1.08 * r.K) + (o.y + 1.08 * o.K)) / 2], w = bell(u, g, 0.4, 0.3), two = s.obj && OBJECTS[W.obj[s.obj].item].grip === 'two'; for (const i of [0, 1]) { if (i && !two) continue; pull(r, i, [mid[0] - r.fc * 0.03, mid[1] - i * 0.03], w); pull(o, i, [mid[0] - o.fc * 0.03, mid[1] - i * 0.03], w); } }
        else if (s.act === 'hug') { const w = bell(u, 0.5, 0.35, 0.32) , low = o.K < r.K * 0.8; pull(r, 0, [j.chest[0] + r.fc * 0.1, j.chest[1] - 0.02], w); pull(r, 1, [j.chest[0] + r.fc * 0.12, j.chest[1] - 0.2 * o.K], w); if (low) { r.P.lean += 0.3 * w; r.P.hip = [r.P.hip[0] - 0.08 * w, r.P.hip[1] - 0.16 * w]; } if (free(o) && o.seg.act !== 'hug') { const mj = J(r), hi = Math.min(mj.chest[1] - 0.05, o.y + 1.62 * o.K); pull(o, 0, [mj.chest[0] + o.fc * 0.08, hi], w); pull(o, 1, [mj.chest[0] + o.fc * 0.1, hi - 0.16 * o.K], w); o.P.lean += 0.1 * w; } }
        else if (s.act === 'pat') { const w = eIO(tl / 0.25) * eIO((s.b - t) / 0.25), hd = j.head[1] + 0.17 * o.K < me.chest[1] + 0.25, b = 0.05 * Math.abs(Math.sin(tl * 8)); pull(r, 0, hd ? [j.head[0], j.head[1] + 0.17 * o.K + b] : [j.chest[0] - o.fc * 0, j.chest[1] + 0.05 + b], w); if (hd) { const need = Math.max(0, me.chest[1] - j.head[1] - 0.5); r.P.lean += Math.min(0.45, need * 0.9) * w; } o.P.tilt += 0.06 * w; }
        else if (s.act === 'high_five' || s.act === 'shake_hands') { const h5 = s.act === 'high_five', w = h5 ? bell(u, 0.52, 0.35, 0.3) : eIO(tl / 0.25) * eIO((s.b - t) / 0.25), yy = h5 ? Math.min(r.y + 1.66 * r.K, o.y + 1.72 * o.K) : ((r.y + r.K) + (o.y + o.K)) / 2 + 0.04 * Math.sin(tl * 14), mid = [(r.x + o.x) / 2, yy]; pull(r, 0, [mid[0] - r.fc * 0.04, yy], w); if (free(o)) pull(o, 0, [mid[0] - o.fc * 0.04, yy], w); }
        else if (s.act === 'shove' || s.act === 'punch') { const w = bell(u, 0.52, 0.12, 0.25); pull(r, 0, s.act === 'punch' ? [j.head[0] - r.fc * 0.16 * o.K, j.head[1]] : [j.chest[0] - r.fc * 0.09, j.chest[1] - 0.06], w); if (s.act === 'shove') pull(r, 1, [j.chest[0] - r.fc * 0.09, j.chest[1] - 0.16], w); if (free(o)) { o.P.lean -= 0.35 * w; o.P.tilt -= 0.15 * w; } }
      } else if (s.obj && ac.takes) { const ob = W.obj[s.obj], e = ob.ev.find(q => Math.abs(q.t - (s.a + g * (s.b - s.a))) < 1e-6); if (e && !s.st.tgt) { const p = rest(ob, e.t - 0.001); if (p) { const w = bell(u, g, 0.35, 0.28); if (p[1] > r.y + 0.45 && s.act === 'pickup') { const F = restPose('stand', {}, s.mood, t, a.seed), k = eIO(tl / 0.15) * eIO((s.b - t) / 0.15); r.P = { ...blend(r.P, { ...F, lean: 0.2 }, k), hands: r.P.hands }; } pull(r, 0, [p[0] - r.fc * 0.02, p[1]], w); if (OBJECTS[ob.item].grip === 'two') pull(r, 1, [p[0] - r.fc * 0.05, p[1]], w); } } }
      else if (s.obj && s.st.on && s.act === 'put') { const e = W.obj[s.obj].ev.find(q => q.by === a.id && q.t >= s.a && q.t <= s.b); if (e && e.y > r.y + 0.45) { const F = restPose('stand', {}, s.mood, t, a.seed), k = eIO(tl / 0.15) * eIO((s.b - t) / 0.15); r.P = { ...blend(r.P, { ...F, lean: 0.2 }, k), hands: r.P.hands }; pull(r, 0, [e.x, e.y + (BASE[W.obj[s.obj].item] ?? 0.06)], bell(u, 0.5, 0.35, 0.28)); } }
    }
    // objects -> world transform
    const obj = {}; for (const [id, o] of Object.entries(W.obj)) obj[id] = objState(id, o, t, st);
    // implicit hand item for phone / read / drink when nothing suitable is held
    const extra = []; for (const a of A) { const r = st[a.id]; if (r.rest) continue; const ac = ACTS2[r.seg.act], n = ac.needs || (r.seg.act === 'hammer' ? 'hammer' : r.seg.act === 'lift_weight' ? 'barbell' : r.seg.st.item && ['show', 'raise'].includes(r.seg.act) && OBJECTS[r.seg.st.item] ? r.seg.st.item : null); if (n && !(own[a.id] || []).some(i => W.obj[i].item === n || r.seg.act === 'show' || r.seg.act === 'raise')) { const h = handOf(r, OBJECTS[n].grip, n); extra.push({ item: n, holder: a.id, x: h[0], y: h[1], rot: 0, fc: r.fc, a: clamp(Math.min(t - r.seg.a, r.seg.b - t) / 0.15) }); } }
    return { st, obj, extra };
  }
  const handOf = (r, grip) => { const p = r.P.hands, clampH = h => { const j = J(r), q = wor(r, h), dx = q[0] - j.chest[0], dy = q[1] - (j.chest[1] - 0.05 * r.K), d = Math.hypot(dx, dy), m = 0.628 * r.K; return d > m ? [j.chest[0] + dx / d * m, j.chest[1] - 0.05 * r.K + dy / d * m] : q; }; const a = clampH(p[0]); if (grip !== 'two' && grip !== 'over') return a; const b = clampH(p[1]); return [(a[0] * 2 + b[0]) / 3, (a[1] + b[1]) / 2]; };
  function rest(o, t) { let e = null; for (const q of o.ev) if (q.t <= t) e = q; if (e ? e.to : o.holder) return null; const p = o.pos(t); return [p[0], p[1] + (OBJECTS[o.item].flat ? 0.03 : BASE[o.item] ?? 0.06)]; }
  function objState(id, o, t, st) {
    const O = OBJECTS[o.item], b = O.flat ? 0.03 : BASE[o.item] ?? 0.06, s = o.scale || 1; let e = null, pi = -1; o.ev.forEach((q, i) => { if (q.t <= t) { e = q; pi = i; } }); const h = e ? e.to : o.holder;
    const held = (hid, tt = t) => { const r = tt === t ? st[hid] : base(by[hid], tt), p = handOf(r, O.grip); return { x: p[0], y: p[1], fc: r.fc, rot: O.grip === 'hang' ? 0.09 * Math.sin(t * 7) * clamp(r.speed / 1.4) : 0, holder: hid }; };
    if (h) { const q = held(h), pe = o.ev[pi - 1]; if (e && t - e.t < 0.22) { let from; if (e.from && st[e.from]) { const f = st[e.from], p = handOf(f, O.grip); from = { x: p[0], y: p[1], fc: f.fc }; } else if (!e.from) { const p = pe && !pe.to ? [pe.x, pe.y] : [o.on && props[o.on] ? pX(props[o.on]) + (o.dx || 0) : o.x ?? q.x, o.y ?? (o.on && props[o.on] ? (props[o.on].y ?? 0) + (topOf(props[o.on]) || 0) : floor(o.x ?? q.x, t))]; from = { x: p[0], y: p[1] + b, fc: q.fc }; } if (from) { const w = eIO((t - e.t) / 0.22); q.x = lerp(from.x, q.x, w); q.y = lerp(from.y, q.y, w); if (from.fc !== q.fc) q.fc = lerp(from.fc, q.fc, w) || 0.05; } } return { id, item: o.item, s, a: 1, ...q }; }
    if (e) { const f = held(e.by, e.t), d = t - e.t, fl = e.fl || 0.14, u = clamp(d / fl); let x = lerp(f.x, e.x, u), y, rot = 0; const yg = e.y + b; if (e.kind === 'throw') { y = lerp(f.y, yg, u) + 4 * (0.12 * Math.abs(e.x - f.x) + 0.15) * u * (1 - u); rot = -e.face * (O.grip === 'hang' ? 2 : 6.283) * Math.round(1 + fl) * u; } else if (e.kind === 'fall') { y = lerp(f.y, yg, u * u); rot = 0.35 * Math.sin(Math.PI * u); } else y = lerp(f.y, yg, eIO(u));
      if (u >= 1) { const bn = O.bounce || (e.kind === 'place' ? 0 : 0.22), dd = d - fl, H = e.kind === 'throw' ? 0.5 : 0.3, T = 0.5 * Math.sqrt(bn + 0.1); if (bn && dd < T * 3) { const k = Math.floor(dd / T), uu = dd / T - k; y = yg + H * Math.pow(bn, k + 1) * 4 * uu * (1 - uu); } if (O.bounce && e.kind === 'throw') { x = e.x + e.face * 0.5 * eOut(dd / 1.1); rot = -e.face * 6.283 + -e.face * 3 * eOut(dd / 1.1); } else rot = 0; }
      if (O.floats) { x = f.x + 0.2 * Math.sin(d); y = f.y + 1.1 * d; } return { id, item: o.item, x, y, fc: e.face, rot, s, a: 1, ground: u >= 1, flat: O.flat && u >= 1 }; }
    const p = o.pos(t); return { id, item: o.item, x: p[0], y: p[1] + b, fc: o.face ?? 1, rot: 0, s, a: 1, ground: true, flat: O.flat };
  }
  const end = Math.max(0.5, ...A.map(a => Math.max(a.end || 0, ...(a.said || []).map(s => s.t + s.dur))));
  return { A, by, state, floor, xOf, J, end, warn, W, holding, cue: W.cue, segs: W.seg };
}
