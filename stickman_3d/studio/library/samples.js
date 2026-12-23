// One tiny story per library item – used by the gallery command and by the thumbnails of the web app.
import { ACTS2 } from '../engine/acts.js';
import { MG } from './mg.js';
import { OBJECTS } from './objects.js';
import { PROPS } from './props.js';
const base = (scene, chars) => ({ engine: 2, fadeOut: false, motionBlur: 1, characters: chars || { h: { look: 'hero_white' }, k: { look: 'kid_blue', scale: 0.68 } }, scenes: [{ id: 's', duration: 6, ...scene }] });
const PAIR = ['give', 'take', 'hug', 'pat', 'high_five', 'shake_hands', 'shove', 'punch', 'kick', 'carry', 'release'];
export function sample(set, id) {
  if (set === 'decors') { const v = ['void_night'].includes(id); return { story: base({ decor: id, props: v ? [{ type: 'platform', x0: -3, x1: 3, y: 0 }] : [], decorParams: id.startsWith('mg_') ? { stage: true } : {}, actors: [{ id: 'h', steps: [{ act: 'wave' }] }], camera: { shot: 'full', zoom: 250 } }), at: 0.7 }; }
  if (set === 'looks') return { story: base({ decor: 'mg_soft', decorParams: { stage: true }, actors: [{ id: 'h' }], camera: { x: 0, y: 1.0, zoom: 640 } }, { h: { look: id } }), at: 0.4 };
  if (set === 'objects') return { story: base({ decor: 'mg_soft', decorParams: { stage: true }, actors: [{ id: 'h', holds: id }], camera: { x: 0.15, y: 1.05, zoom: 560 } }), at: 0.6 };
  if (set === 'props') { const p = PROPS[id], q = { type: id, x: 0, y: 0, text: 'النجاح', label: 'RISK' }; if (id === 'platform') Object.assign(q, { x0: -1.5, x1: 1.5, y: 0.5 }); if (id === 'stairs') Object.assign(q, { x0: -1.5, x1: 1.5, y0: 0, y1: 1.6, n: 6 }); if (id === 'column') Object.assign(q, { c: 0, r: 0.8, y: 0.9 }); if (id === 'ladder') Object.assign(q, { y0: 0, y1: 2.8 }); void p; return { story: base({ decor: 'mg_soft', decorParams: { stage: true }, props: [q], actors: [], camera: { x: ['car', 'fire_truck', 'villa', 'building'].includes(id) ? 1.6 : 0, y: 1.8, zoom: 200 } }), at: 0.6 }; }
  if (set === 'mg') { const E = MG[id]; return { story: base({ decor: 'mg_soft', decorParams: {}, actors: [], mg: [{ type: id, t: 0, dur: Math.max(4, E.dur), ...E.ex }] }), at: Math.max(4, E.dur) - 1.1 }; }
  // acts
  const A = ACTS2[id], st = { act: id }; let props = [], kid = null, at, pre = [], holds, shot = { shot: 'full', zoom: 330 };
  if (A.move) { st.to = 2.4; if (id === 'exit') st.to = 'right'; } if (A.climb) { st.y = 2; props = [{ type: 'ladder', x: 0.3, y0: 0, y1: 3.2 }]; }
  if (id === 'sit') { props = [{ type: 'chair', id: 'c', x: 0 }]; st.on = 'c'; } if (id === 'lie') { props = [{ type: 'bed', id: 'c', x: 0.4 }]; st.on = 'c'; } if (id === 'jump') st.to = 1.2;
  if (PAIR.includes(id)) { kid = { id: 'k', x: 0.75, face: -1 }; if (id === 'release') pre = [{ act: 'carry', with: 'k' }]; st.with = 'k'; }
  if (['give', 'put', 'drop', 'throw', 'show', 'raise'].includes(id)) { holds = id === 'throw' ? 'ball' : 'trophy'; } if (id === 'pickup') st.item = 'bag'; if (id === 'take') { st.item = 'gift'; kid.holds = 'gift'; }
  const extra = id === 'type' ? [{ type: 'desk', x: 0.85, laptop: true }] : [];
  const story = base({ decor: 'mg_soft', decorParams: { stage: true }, props: [...props, ...extra], camera: A.move ? { shot: 'full', on: 'h', zoom: 330 } : shot, actors: [{ id: 'h', x: A.move ? -1 : 0, holds, steps: [...pre, { at: 0.2 }, st] }, ...(kid ? [kid] : [])] });
  at = A.move ? 1.4 : pre.length ? 1.9 : 0.2 + (A.dur || 1) * (A.fn ? 0.42 : A.posture ? 1.2 : A.jump ? 0.55 : A.climb ? 1 : A.after ? 0.62 : A.grab ?? 0.5); if (A.climb) at = 1.1;
  return { story, at };
}
export const objectNames = () => Object.keys(OBJECTS);
