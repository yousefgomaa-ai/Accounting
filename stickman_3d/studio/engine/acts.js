// ENGINE 2 – the action library. Poses only: the character BODY stays locked in figure.js.
// Local metres: x forward, y up, origin = feet on the ground, standing hip height 0.86, shoulder ~1.29, arm reach 0.63.
import { clamp, lerp, eIO, eOut } from './core.js';

const REST = [[0.02, 0.72], [0.07, 0.74]];
export const HIP = 0.86;

// ---------- postures: what the legs/hips do until something changes it ----------
// seat = height of the thing we sit on, in the actor's own (unscaled) metres
export const POSTURES = {
  stand: () => ({ hip: [0, HIP], lean: 0.02, tilt: 0, feet: [[-0.1, 0], [0.12, 0]], hands: REST }),
  sit: ({ seat = 0.5 } = {}) => { const dangle = Math.max(0, seat - 0.52); return { hip: [-0.05, seat], lean: 0.03, tilt: 0.02, feet: [[0.36, dangle], [0.46, dangle]], hands: [[0.3, seat + 0.24], [0.36, seat + 0.23]] }; },
  floor: () => ({ hip: [-0.12, 0.15], lean: 0.12, tilt: 0.12, feet: [[0.42, 0], [0.5, 0]], hands: [[0.24, 0.52], [0.3, 0.5]] }),
  kneel: () => ({ hip: [0.02, 0.46], lean: 0.14, tilt: 0.02, feet: [[0.3, 0], [-0.3, 0.05]], hands: [[0.28, 0.56], [0.12, 0.42]] }),
  crouch: () => ({ hip: [-0.06, 0.5], lean: 0.5, tilt: -0.25, feet: [[0.2, 0], [-0.16, 0]], hands: [[0.36, 0.5], [0.26, 0.46]] }),
  lie: ({ seat = 0 } = {}) => ({ hip: [-0.5, 0.17 + seat], lean: -1.5, tilt: 0.12, feet: [[0.55, 0.1 + seat], [0.62, 0.08 + seat]], hands: [[-0.2, 0.27 + seat], [-0.14, 0.28 + seat]] }),
};

// ---------- moods: change posture of idle + walk ----------
export const MOODS = {
  normal: { ar: 'عادي' },
  sad: { ar: 'حزين', lean: 0.13, tilt: 0.42, hip: -0.02, arm: [0.05, -0.04], speed: 0.72, bounce: 0.4 },
  tired: { ar: 'تعبان', lean: 0.26, tilt: 0.25, hip: -0.05, arm: [0.12, -0.08], speed: 0.62, bounce: 0.5 },
  happy: { ar: 'سعيد', lean: -0.03, tilt: -0.08, hip: 0.0, arm: [0, 0.03], speed: 1.12, bounce: 2.2 },
  proud: { ar: 'فخور', lean: -0.09, tilt: -0.1, hip: 0.0, arm: [-0.05, 0.02], speed: 0.95, bounce: 1.2 },
  angry: { ar: 'غضبان', lean: 0.16, tilt: -0.05, hip: -0.02, arm: [0.1, 0.14], speed: 1.2, bounce: 1.3 },
  scared: { ar: 'خايف', lean: -0.08, tilt: 0.12, hip: -0.07, arm: [0.2, 0.34], speed: 1.05, bounce: 0.6, shake: 0.008 },
};

// ---------- gait: planted feet never slide (stance speed == body speed) ----------
// d = distance travelled in the actor's own metres, S = half stride, f = share of the cycle a foot is planted
export function gait(d, v, run, m = {}) {
  const S = m.S ?? (run ? clamp(0.3 + 0.035 * v, 0.34, 0.5) : clamp(0.17 + 0.075 * v, 0.17, 0.33)), f = run ? 0.36 : 0.6, cyc = 2 * S / f, ph = d / cyc + 0.3 * f;
  const feet = [], hands = [], amp = m.amp ?? clamp(v / (run ? 3 : 1.2), 0.25, 1); let sup = 9;
  for (let i = 0; i < 2; i++) {
    let u = (ph + i * 0.5) % 1; if (u < 0) u += 1; let x, y = 0;
    if (u < f) { x = S - 2 * S * (u / f); sup = Math.min(sup, Math.abs(x)); }
    else { const w = (u - f) / (1 - f); x = -S + 2 * S * eIO(w); y = run ? (0.34 * Math.sin(Math.PI * Math.pow(w, 0.75)) + 0.04 * Math.sin(Math.PI * w)) * amp : 0.1 * Math.sin(Math.PI * w) * (0.5 + 0.5 * amp); }
    feet.push([x + (run ? -0.05 : 0), y]);
    const s = Math.cos(2 * Math.PI * (ph + i * 0.5 - f / 2 + 0.02));                       // arm swings opposite to its leg
    hands.push(run ? [0.12 + 0.3 * s * amp, 1.0 + 0.16 * Math.max(0, s) - 0.05 * Math.max(0, -s)] : [0.03 + 0.25 * s * amp, 0.73 + 0.06 * Math.abs(s) * amp]);
  }
  let hy;
  if (run) { const c = Math.cos(4 * Math.PI * (ph - f / 2)); hy = 0.79 - 0.03 * c; }        // lowest mid-stance, highest in flight
  else hy = Math.min(HIP - 0.01, Math.sqrt(Math.max(0.3, 0.855 * 0.855 - Math.min(sup, 0.33) ** 2)) - 0.006) - 0.01 * (1 - amp);
  return { hip: [0, hy + (m.hip || 0) * (run ? 0.5 : 1)], lean: (run ? 0.12 + 0.035 * Math.min(v, 5) : 0.03 + 0.02 * v) + (m.lean || 0), tilt: (run ? -0.16 : -0.02) + (m.tilt || 0), feet, hands: hands.map(h => [h[0] + (m.arm?.[0] || 0), h[1] + (m.arm?.[1] || 0)]) };
}

// ---------- clips ----------
// frame: [u 0..1, {h:[hand0,hand1], l:lean, t:tilt, y:hipDy, x:hipDx, f:feet}]  – anything omitted keeps the posture value
const K = (...fr) => u => { let i = 0; while (i < fr.length - 2 && u > fr[i + 1][0]) i++; const a = fr[i], b = fr[Math.min(i + 1, fr.length - 1)]; return [a[1], b[1], a === b ? 0 : (b[2] === 'snap' ? eOut : eIO)((u - a[0]) / Math.max(1e-4, b[0] - a[0]))]; };
const R = {}, r0 = REST[0], r1 = REST[1];
const up = (ar, dur, fr, o = {}) => ({ ar, dur, upper: true, clip: fr, ...o });
const full = (ar, dur, fr, o = {}) => ({ ar, dur, clip: fr, ...o });
const loop = (ar, dur, fn, o = {}) => ({ ar, dur, upper: true, fn, ...o });
const fulloop = (ar, dur, fn, o = {}) => ({ ar, dur, fn, ...o });
const sn = Math.sin, cs = Math.cos, ab = Math.abs;

export const ACTS2 = {
  // --- basics
  idle: { ar: 'وقوف', cat: 'basic', dur: 1, upper: true, clip: K([0, R], [1, R]) },
  wait: { ar: 'انتظار', cat: 'basic', dur: 1, upper: true, clip: K([0, R], [1, R]) },
  // --- movement (the runtime uses gait/ballistics; `to` = x or an actor/object name)
  walk: { ar: 'مشي', cat: 'move', move: true, speed: 1.25 },
  run: { ar: 'جري', cat: 'move', move: true, speed: 3.1, run: true },
  sneak: { ar: 'تسلل', cat: 'move', move: true, speed: 0.7, gm: { lean: 0.38, tilt: -0.3, hip: -0.12, arm: [0.2, 0.3] } },
  push: { ar: 'يزق وهو ماشي', cat: 'move', move: true, speed: 0.7, gm: { lean: 0.42, tilt: -0.25, hip: -0.06 }, hands: [[0.62, 1.12], [0.58, 1.0]] },
  crawl: { ar: 'زحف', cat: 'move', move: true, speed: 0.6, crawl: true },
  enter: { ar: 'يدخل الكادر', cat: 'move', move: true, speed: 1.4 },
  exit: { ar: 'يخرج من الكادر', cat: 'move', move: true, speed: 1.4 },
  jump: { ar: 'قفز', cat: 'move', jump: true, dur: 0.8 },
  climb: { ar: 'تسلق', cat: 'move', climb: true, speed: 1.1 },
  // --- posture
  stand: { ar: 'يقف', cat: 'pose', posture: 'stand', dur: 0.55 },
  sit: { ar: 'يقعد', cat: 'pose', posture: 'sit', dur: 0.7 },
  sit_floor: { ar: 'يقعد على الأرض', cat: 'pose', posture: 'floor', dur: 0.8 },
  kneel: { ar: 'يركع', cat: 'pose', posture: 'kneel', dur: 0.6 },
  crouch: { ar: 'ينزل', cat: 'pose', posture: 'crouch', dur: 0.4 },
  lie: { ar: 'يتمدد', cat: 'pose', posture: 'lie', dur: 0.8 },
  // --- talking / emotion (work standing, sitting or kneeling)
  talk: loop('يتكلم', 1.4, t => ({ h: [[0.33 + 0.07 * sn(t * 4.6), 1.1 + 0.1 * sn(t * 6.1)], [0.2 + 0.05 * sn(t * 3.7 + 1), 0.92 + 0.06 * sn(t * 5.3 + 2)]], t: 0.05 * sn(t * 6.1), l: 0.03 }), { cat: 'talk' }),
  shout: loop('يزعق', 1.2, t => ({ h: [[0.36 + 0.03 * sn(t * 17), 1.42 + 0.05 * sn(t * 9)], [0.3 + 0.03 * sn(t * 15), 1.3]], l: 0.16 + 0.03 * sn(t * 11), t: -0.14 }), { cat: 'talk' }),
  point: up('يشاور', 1.1, K([0, R], [0.18, { h: [[0.1, 1.05], r1], l: -0.05 }], [0.36, { h: [[0.62, 1.34], r1], l: 0.08, t: -0.04 }, 'snap'], [0.9, { h: [[0.61, 1.33], r1], l: 0.07 }], [1, { h: [[0.5, 1.2], r1] }]), { cat: 'talk' }),
  wave: loop('يلوّح', 1.4, t => ({ h: [[0.3 + 0.12 * sn(t * 11), 1.72 + 0.03 * cs(t * 11)], r1], t: -0.05 }), { cat: 'talk' }),
  think: loop('يفكر', 1.6, t => ({ h: [[0.19, 1.4 + 0.012 * sn(t * 7)], [0.24, 1.02]], t: 0.12 + 0.03 * sn(t * 1.6), l: 0.03 }), { cat: 'talk' }),
  nod: loop('يوافق براسه', 0.9, t => ({ t: 0.13 + 0.17 * sn(t * 9) }), { cat: 'talk' }),
  shake_head: loop('يرفض براسه', 1.0, t => ({ t: 0.06, turn: 0.6 * sn(t * 12) }), { cat: 'talk' }),
  shrug: up('يهز كتافه', 1.0, K([0, R], [0.3, { h: [[0.38, 1.16], [-0.26, 1.14]], t: 0.12 }, 'snap'], [0.7, { h: [[0.38, 1.15], [-0.26, 1.13]], t: 0.1 }], [1, R]), { cat: 'talk' }),
  stop: up('يوقفه بإيده', 1.0, K([0, R], [0.22, { h: [[0.56, 1.4], r1], l: -0.04 }, 'snap'], [0.85, { h: [[0.56, 1.39], r1], l: -0.03 }], [1, R]), { cat: 'talk' }),
  hands_hips: up('إيده في وسطه', 1.4, K([0, R], [0.2, { h: [[0.13, 0.93], [-0.09, 0.93]], l: -0.05 }], [1, { h: [[0.13, 0.93], [-0.09, 0.93]], l: -0.05 }]), { cat: 'talk' }),
  cross_arms: up('يربّع إيده', 1.4, K([0, R], [0.22, { h: [[0.24, 1.14], [0.2, 1.06]], l: -0.07, t: 0.03 }], [1, { h: [[0.24, 1.14], [0.2, 1.06]], l: -0.07, t: 0.03 }]), { cat: 'talk' }),
  facepalm: up('يخبط وشه', 1.3, K([0, R], [0.25, { h: [[0.17, 1.5], r1], t: 0.3, l: 0.08 }, 'snap'], [0.85, { h: [[0.17, 1.48], r1], t: 0.36, l: 0.1 }], [1, R]), { cat: 'emotion' }),
  cry: loop('يعيط', 1.8, t => ({ h: [[0.2, 1.42 + 0.02 * sn(t * 15)], [0.15, 1.4 + 0.02 * sn(t * 15)]], t: 0.42 + 0.03 * sn(t * 15), l: 0.2 + 0.015 * sn(t * 15) }), { cat: 'emotion' }),
  laugh: loop('يضحك', 1.4, t => ({ h: [[0.16, 1.0 + 0.02 * sn(t * 20)], [0.2, 0.98]], t: -0.22 + 0.04 * sn(t * 20), l: -0.1 + 0.05 * sn(t * 10), y: 0.012 * ab(sn(t * 10)) }), { cat: 'emotion' }),
  shock: up('ينصدم', 0.9, K([0, R], [0.14, { h: [[0.24, 1.36], [0.1, 1.34]], l: -0.2, t: -0.1, y: 0.03 }, 'snap'], [0.85, { h: [[0.24, 1.33], [0.1, 1.31]], l: -0.15, t: -0.05 }], [1, { l: -0.05 }]), { cat: 'emotion' }),
  look_up: up('يبص لفوق', 1.1, K([0, R], [0.25, { t: -0.45, l: -0.05 }], [1, { t: -0.45, l: -0.05 }]), { cat: 'emotion' }),
  look_down: up('يبص تحت', 1.1, K([0, R], [0.25, { t: 0.5, l: 0.08 }], [1, { t: 0.5, l: 0.08 }]), { cat: 'emotion' }),
  look_around: loop('يبص حواليه', 1.8, t => ({ turn: 1.15 * sn(t * 3.4), t: -0.02 }), { cat: 'emotion' }),
  celebrate: fulloop('يحتفل', 1.5, t => { const q = ab(sn(t * 7)); return { h: [[0.14 + 0.04 * sn(t * 14), 1.84], [-0.1, 1.86]], l: -0.06, t: -0.16, y: 0.13 * q - 0.04 * (1 - q), lift: 0.13 * q }; }, { cat: 'emotion' }),
  stomp: fulloop('يخبط برجله', 1.0, t => { const q = Math.max(0, sn(t * 13)); return { f: [[0.06, 0.2 * q], [-0.1, 0]], h: [[0.18, 0.86], [-0.05, 0.86]], l: 0.14, t: 0.02 }; }, { cat: 'emotion' }),
  dance: fulloop('يرقص', 2.0, t => ({ h: [[0.32 * cs(t * 6), 1.45 + 0.22 * sn(t * 6)], [-0.32 * cs(t * 6), 1.45 - 0.22 * sn(t * 6)]], x: 0.06 * sn(t * 6), y: -0.05 + 0.04 * cs(t * 12), l: 0.1 * sn(t * 6), f: [[-0.14, 0.05 * Math.max(0, sn(t * 6))], [0.16, 0.05 * Math.max(0, -sn(t * 6))]] }), { cat: 'emotion' }),
  bow: full('ينحني', 1.3, K([0, R], [0.4, { l: 0.85, t: 0.25, h: [[0.35, 0.75], [0.3, 0.7]], x: -0.12 }], [0.65, { l: 0.85, t: 0.25, h: [[0.35, 0.75], [0.3, 0.7]], x: -0.12 }], [1, R]), { cat: 'emotion' }),
  salute: up('تحية', 1.1, K([0, R], [0.25, { h: [[0.17, 1.52], r1], l: -0.05 }, 'snap'], [0.85, { h: [[0.17, 1.52], r1], l: -0.05 }], [1, R]), { cat: 'emotion' }),
  // --- objects (step.item = object id). grab = moment (0..1) the object changes hands
  pickup: full('ياخد من الأرض', 1.0, K([0, R], [0.48, { h: [[0.42, 0.14], [0.34, 0.16]], l: 0.95, t: -0.3, y: -0.42, x: -0.2, f: [[0.2, 0], [-0.2, 0]] }], [0.58, { h: [[0.42, 0.15], [0.34, 0.17]], l: 0.93, t: -0.3, y: -0.42, x: -0.2, f: [[0.2, 0], [-0.2, 0]] }], [1, { h: [[0.3, 0.98], [0.26, 0.96]] }]), { cat: 'object', grab: 0.52, takes: true }),
  take: up('ياخد', 0.7, K([0, R], [0.45, { h: [[0.58, 1.1], [0.5, 1.05]], l: 0.1 }], [1, { h: [[0.3, 1.0], [0.26, 0.98]] }]), { cat: 'object', grab: 0.5, takes: true }),
  give: up('يدّي', 0.9, K([0, { h: [[0.3, 1.0], [0.26, 0.98]] }], [0.45, { h: [[0.6, 1.14], [0.55, 1.1]], l: 0.1 }], [0.65, { h: [[0.6, 1.14], [0.55, 1.1]], l: 0.1 }], [1, R]), { cat: 'object', grab: 0.55, gives: true }),
  put: full('يحط على الأرض', 0.95, K([0, { h: [[0.3, 0.98], [0.26, 0.96]] }], [0.5, { h: [[0.42, 0.16], [0.34, 0.18]], l: 0.93, t: -0.3, y: -0.42, x: -0.2, f: [[0.2, 0], [-0.2, 0]] }], [1, R]), { cat: 'object', grab: 0.5, drops: 'place' }),
  drop: up('يوقّع من إيده', 0.7, K([0, { h: [[0.3, 1.0], [0.26, 0.98]] }], [0.3, { h: [[0.32, 0.95], [0.2, 0.9]], t: 0.2 }], [1, { t: 0.3, l: 0.05 }]), { cat: 'object', grab: 0.25, drops: 'fall' }),
  throw: full('يرمي', 0.75, K([0, R], [0.35, { h: [[-0.38, 1.5], [0.36, 1.2]], l: -0.22, t: 0.05, f: [[-0.22, 0], [0.2, 0]] }], [0.55, { h: [[0.6, 1.5], [-0.1, 0.95]], l: 0.22, f: [[-0.24, 0.03], [0.26, 0]] }, 'snap'], [1, R]), { cat: 'object', grab: 0.5, drops: 'throw' }),
  show: up('يورّي', 1.4, K([0, { h: [[0.3, 1.0], [0.26, 0.98]] }], [0.2, { h: [[0.5, 1.5], [0.44, 1.48]], t: -0.1, l: -0.02 }, 'snap'], [0.88, { h: [[0.51, 1.53], [0.45, 1.51]], t: -0.1, l: -0.02 }], [1, { h: [[0.34, 1.05], [0.3, 1.03]] }]), { cat: 'object' }),
  raise: up('يرفع لفوق', 1.4, K([0, { h: [[0.3, 1.0], r1] }], [0.22, { h: [[0.12, 1.88], [-0.02, 0.78]], t: -0.2, l: -0.05 }, 'snap'], [0.88, { h: [[0.12, 1.86], [-0.02, 0.78]], t: -0.2, l: -0.05 }], [1, { h: [[0.3, 1.0], r1] }]), { cat: 'object' }),
  phone: loop('يبص في الموبايل', 2, t => ({ h: [[0.33, 1.06 + 0.008 * sn(t * 3)], [0.29 + 0.012 * sn(t * 9), 1.02 + 0.015 * sn(t * 13)]], t: 0.32, l: 0.06 }), { cat: 'object', needs: 'phone' }),
  read: loop('يقرا', 2, t => ({ h: [[0.36, 1.08], [0.32, 1.05]], t: 0.28 + 0.03 * sn(t * 1.7), l: 0.05 }), { cat: 'object', needs: 'book' }),
  drink: up('يشرب', 1.3, K([0, { h: [[0.3, 1.0], r1] }], [0.35, { h: [[0.2, 1.46], r1], t: -0.18 }], [0.75, { h: [[0.2, 1.48], r1], t: -0.28 }], [1, { h: [[0.3, 1.0], r1] }]), { cat: 'object', needs: 'cup' }),
  carry: full('يشيل شخص', 1.1, K([0, R], [0.45, { h: [[0.42, 0.42], [0.36, 0.44]], l: 0.7, t: -0.25, y: -0.36, x: -0.16, f: [[0.2, 0], [-0.2, 0]] }], [1, { h: [[0.36, 1.0], [0.3, 0.98]], l: -0.06 }]), { cat: 'object', grab: 0.5, carries: true }),
  release: full('ينزّل الشخص', 0.9, K([0, { h: [[0.36, 1.0], [0.3, 0.98]], l: -0.06 }], [0.55, { h: [[0.42, 0.5], [0.36, 0.52]], l: 0.6, t: -0.2, y: -0.3, x: -0.14, f: [[0.2, 0], [-0.2, 0]] }], [1, R]), { cat: 'object', grab: 0.6, releases: true }),
  // --- people
  hug: up('يحضن', 1.6, K([0, R], [0.3, { h: [[0.44, 1.22], [0.46, 1.04]], l: 0.14, t: 0.12 }], [0.85, { h: [[0.44, 1.22], [0.46, 1.04]], l: 0.15, t: 0.14 }], [1, R]), { cat: 'people' }),
  pat: loop('يطبطب', 1.3, t => ({ h: [[0.5, 0.98 + 0.045 * ab(sn(t * 8))], r1], t: 0.16, l: 0.08 }), { cat: 'people' }),
  high_five: up('كفّك', 0.8, K([0, R], [0.4, { h: [[0.42, 1.66], r1], l: 0.05, t: -0.05 }, 'snap'], [0.65, { h: [[0.44, 1.64], r1], l: 0.05 }], [1, R]), { cat: 'people' }),
  shake_hands: loop('يسلّم', 1.2, t => ({ h: [[0.46, 1.04 + 0.05 * sn(t * 14)], r1], l: 0.05 }), { cat: 'people' }),
  shove: full('يزق', 0.7, K([0, R], [0.35, { h: [[0.18, 1.15], [0.14, 1.1]], l: -0.12, f: [[0.2, 0], [-0.26, 0]] }], [0.55, { h: [[0.64, 1.22], [0.6, 1.14]], l: 0.3, x: 0.08, f: [[0.3, 0], [-0.28, 0]] }, 'snap'], [1, R]), { cat: 'people' }),
  punch: full('لكمة', 0.55, K([0, { h: [[0.24, 1.26], [0.3, 1.22]], f: [[0.24, 0], [-0.26, 0]] }], [0.3, { h: [[-0.08, 1.2], [0.34, 1.26]], l: -0.08, f: [[0.24, 0], [-0.26, 0]] }], [0.48, { h: [[0.68, 1.34], [0.14, 1.1]], l: 0.26, x: 0.1, f: [[0.3, 0], [-0.28, 0]] }, 'snap'], [1, { h: [[0.24, 1.26], [0.3, 1.22]], f: [[0.24, 0], [-0.26, 0]] }]), { cat: 'people' }),
  kick: full('ركلة', 0.65, K([0, R], [0.32, { l: -0.05, f: [[-0.3, 0.3], [-0.05, 0]], h: [[0.35, 1.1], [-0.3, 1.0]] }], [0.52, { l: -0.3, f: [[0.78, 0.85], [-0.12, 0]], h: [[-0.3, 1.2], [0.4, 1.2]], x: -0.05 }, 'snap'], [1, R]), { cat: 'people' }),
  // --- work & effort
  type: loop('يكتب على كمبيوتر', 2, t => ({ h: [[0.42, 0.98 + 0.018 * sn(t * 21)], [0.38, 0.98 + 0.018 * sn(t * 17 + 1)]], t: 0.1, l: 0.08 }), { cat: 'work' }),
  write: loop('يكتب بالقلم', 2, t => ({ h: [[0.38 + 0.03 * sn(t * 9), 0.94 + 0.008 * sn(t * 23)], [0.26, 0.94]], t: 0.32, l: 0.16 }), { cat: 'work' }),
  knock: loop('يخبط على الباب', 1.1, t => ({ h: [[0.46 + 0.07 * Math.max(0, sn(t * 16)), 1.36], r1], l: 0.05 }), { cat: 'work' }),
  hammer: fulloop('يشتغل بشاكوش', 1.8, t => { const u = (t * 1.5) % 1, q = u < 0.6 ? eIO(u / 0.6) : 1 - eOut((u - 0.6) / 0.25); return { h: [[0.5 - 0.34 * q, 0.85 + 0.85 * q], [0.4 - 0.26 * q, 0.85 + 0.75 * q]], l: 0.32 - 0.4 * q, f: [[0.26, 0], [-0.24, 0]], y: -0.06 }; }, { cat: 'work' }),
  dig: fulloop('يحفر', 2, t => { const q = 0.5 - 0.5 * cs(t * 5); return { h: [[0.5, 0.5 + 0.4 * q], [0.22, 0.85 + 0.25 * q]], l: 0.55 - 0.3 * q, t: -0.1, y: -0.12, f: [[0.26, 0], [-0.24, 0]] }; }, { cat: 'work' }),
  lift_weight: full('يرفع حديد', 2.0, K([0, { h: [[0.24, 0.3], [0.2, 0.3]], l: 0.75, t: -0.3, y: -0.38, x: -0.18, f: [[0.14, 0], [-0.16, 0]] }], [0.4, { h: [[0.22, 1.26], [0.18, 1.26]], l: -0.03, y: -0.03 }], [0.52, { h: [[0.22, 1.24], [0.18, 1.24]], l: 0.0, y: -0.12 }], [0.7, { h: [[0.08, 1.88], [0.02, 1.88]], l: -0.03, f: [[0.16, 0], [-0.16, 0]] }, 'snap'], [1, { h: [[0.08, 1.87], [0.02, 1.87]], l: -0.03, f: [[0.16, 0], [-0.16, 0]] }]), { cat: 'work' }),
  squat: fulloop('سكوات', 2, t => { const q = 0.5 - 0.5 * cs(t * 5); return { h: [[0.46, 1.24 - 0.3 * q], [0.42, 1.2 - 0.3 * q]], y: -0.4 * q, x: -0.18 * q, l: 0.36 * q, t: -0.2 * q }; }, { cat: 'work' }),
  pushup: fulloop('ضغط', 2, t => { const q = 0.5 - 0.5 * cs(t * 5.5); return { abs: true, x: -0.3, y: 0.36 - 0.17 * q, l: 1.32, t: -0.3, h: [[0.2, 0.02], [0.12, 0.02]], f: [[-1.12, 0.04], [-1.14, 0.04]] }; }, { cat: 'work' }),
  pull: fulloop('يشدّ', 1.6, t => ({ h: [[0.56, 0.98 + 0.02 * sn(t * 14)], [0.46, 0.92 + 0.02 * sn(t * 14)]], l: -0.34 + 0.05 * sn(t * 5), t: 0.05, y: -0.1, x: -0.12, f: [[0.26, 0], [-0.2, 0]] }), { cat: 'work' }),
  hang: fulloop('متعلق', 2, t => ({ abs: true, x: 0.03 * sn(t * 2), y: 0.95, l: 0.05 * sn(t * 2), t: -0.2, h: [[0.1, 2.02], [-0.04, 2.02]], f: [[-0.05 + 0.09 * sn(t * 2 - 0.6), 0.12], [0.08 + 0.09 * sn(t * 2 - 0.8), 0.1]] }), { cat: 'work' }),
  // --- falls
  trip: full('يتكعبل ويقع', 1.0, K([0, R], [0.2, { l: 0.5, t: -0.2, h: [[0.5, 1.3], [0.35, 1.25]], f: [[-0.3, 0.12], [0.1, 0]] }], [0.5, { abs: true, x: -0.2, y: 0.26, l: 1.35, t: -0.45, h: [[0.72, 0.06], [0.62, 0.05]], f: [[-0.85, 0.2], [-0.8, 0.12]] }, 'snap'], [0.6, { abs: true, x: -0.2, y: 0.18, l: 1.46, t: -0.3, h: [[0.74, 0.05], [0.64, 0.05]], f: [[-0.95, 0.08], [-0.92, 0.06]] }], [1, { abs: true, x: -0.2, y: 0.18, l: 1.46, t: -0.2, h: [[0.72, 0.05], [0.62, 0.05]], f: [[-0.95, 0.06], [-0.92, 0.05]] }]), { cat: 'fall', after: 'down' }),
  fall_back: full('يقع على ضهره', 1.0, K([0, R], [0.22, { l: -0.4, t: 0.1, h: [[0.35, 1.5], [0.2, 1.55]], f: [[0.25, 0.1], [0.05, 0]] }], [0.52, { abs: true, x: -0.4, y: 0.2, l: -1.4, t: 0.25, h: [[-0.2, 0.7], [-0.3, 0.6]], f: [[0.45, 0.45], [0.4, 0.3]] }, 'snap'], [0.68, { abs: true, x: -0.45, y: 0.17, l: -1.5, t: 0.12, h: [[-0.5, 0.08], [-0.7, 0.1]], f: [[0.4, 0.08], [0.38, 0.06]] }], [1, { abs: true, x: -0.45, y: 0.17, l: -1.5, t: 0.12, h: [[-0.5, 0.06], [-0.7, 0.08]], f: [[0.4, 0.06], [0.38, 0.05]] }]), { cat: 'fall', after: 'lie' }),
  get_up: full('يقوم من الأرض', 1.1, K([0, R], [0.45, { abs: true, x: -0.05, y: 0.45, l: 0.6, t: -0.15, h: [[0.35, 0.3], [0.2, 0.4]], f: [[0.25, 0], [-0.3, 0.04]] }], [1, { abs: true, x: 0, y: HIP, l: 0.02, t: 0, h: REST, f: [[-0.1, 0], [0.12, 0]] }]), { cat: 'fall', after: 'stand' }),
};
POSTURES.down = () => ({ hip: [-0.2, 0.18], lean: 1.46, tilt: -0.2, feet: [[-0.95, 0.06], [-0.92, 0.05]], hands: [[0.72, 0.05], [0.62, 0.05]] });
export const CATS = { basic: 'أساسي', move: 'تنقّل', pose: 'وضعيات', talk: 'كلام', emotion: 'مشاعر', object: 'أشياء', people: 'مع حد', work: 'شغل ومجهود', fall: 'وقوع' };
// old act names keep working
export const ALIAS = { slip: 'fall_back', hold: 'idle', land: 'crouch', cast: 'stop', guard: 'stop', brawl: 'punch', scrollwalk: 'walk', say: 'talk', give_to: 'give', stand_up: 'stand', sleep: 'lie', fall: 'trip' };

// apply a clip frame {h,l,t,y,x,f,abs} on top of a posture
function frame(B, F, upper) {
  if (F === R) return B; const dy = B.hip[1] - HIP, dx = B.hip[0], P = { ...B };
  if (F.abs) return { hip: [F.x || 0, F.y], lean: F.l, tilt: F.t || 0, feet: F.f, hands: F.h };
  if (F.h) P.hands = F.h.map(h => [h[0] + dx * (upper ? 1 : 0), h[1] + (upper ? dy : 0)]);
  if (F.l != null) P.lean = upper ? B.lean + F.l : F.l; if (F.t != null) P.tilt = upper ? B.tilt * 0.4 + F.t : F.t;
  if (!upper || F.y) P.hip = [B.hip[0] + (F.x || 0), B.hip[1] + (F.y || 0)]; if (F.f && !upper) P.feet = F.f;
  if (F.lift) P.feet = P.feet.map(f => [f[0], f[1] + F.lift]);
  return P;
}
export const blend = (A, B, w) => ({ hip: [lerp(A.hip[0], B.hip[0], w), lerp(A.hip[1], B.hip[1], w)], lean: lerp(A.lean, B.lean, w), tilt: lerp(A.tilt || 0, B.tilt || 0, w), feet: A.feet.map((f, i) => [lerp(f[0], B.feet[i][0], w), lerp(f[1], B.feet[i][1], w)]), hands: A.hands.map((f, i) => [lerp(f[0], B.hands[i][0], w), lerp(f[1], B.hands[i][1], w)]) });

// living rest pose: breathing, weight shift, mood
export function restPose(posture, arg, mood, t, seed) {
  const B = POSTURES[posture](arg), m = MOODS[mood] || {}, br = Math.sin(t * 1.9 + seed), sw = Math.sin(t * 0.7 + seed * 2.1), up_ = posture === 'stand' || posture === 'sit' || posture === 'kneel' || posture === 'floor';
  const P = { ...B, hip: [...B.hip], hands: B.hands.map(h => [...h]), feet: B.feet };
  if (up_) {
    P.lean += (m.lean || 0) * (posture === 'stand' ? 1 : 0.8) + 0.008 * br; P.tilt += (m.tilt || 0) + 0.018 * sw; if (posture === 'stand') { P.hip[1] += (m.hip || 0) + 0.004 * br; P.hip[0] += 0.012 * sw; }
    const am = m.arm || [0, 0]; P.hands = P.hands.map((h, i) => [h[0] + am[0] * (posture === 'stand' ? 1 : 0.3) + 0.006 * br, h[1] + am[1] * (posture === 'stand' ? 1 : 0.4) + 0.006 * Math.sin(t * 1.9 + seed + i)]);
    if (m.bounce > 2 && posture === 'stand') P.hip[1] += 0.012 * Math.abs(Math.sin(t * 5 + seed)) - 0.006; if (m.shake) { P.hip[0] += m.shake * Math.sin(t * 47); P.hands = P.hands.map(h => [h[0] + m.shake * Math.sin(t * 53), h[1]]); }
  } else P.hip[1] += 0.004 * br;
  return P;
}
export function clipPose(A, B, tl, dur, t) {
  if (A.fn) { const w = eIO(clamp(tl / 0.22)) * eIO(clamp((dur - tl) / 0.2 + (A.hold ? 1 : 0))), F = A.fn(tl); return { P: blend(B, frame(B, F, A.upper), w), turn: (F.turn || 0) * w }; }
  const [a, b, w] = A.clip(clamp(tl / dur)); return { P: blend(frame(B, a, A.upper), frame(B, b, A.upper), w), turn: 0 };
}
