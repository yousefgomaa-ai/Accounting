// Smart review of a story: looks at the real compiled motion + camera, not only at the JSON. Messages are for humans.
import { MG } from '../library/mg.js';
import { ACTS2 } from './acts.js';
export function review(story, R) {
  const out = [], add = (level, scene, t, msg) => out.push({ level, scene, t: +t.toFixed(1), msg }), sp = R.speed || 1;
  if (R.total > 30.05) add('warn', '-', 0, `الفيديو ${R.total.toFixed(1)} ث – أطول من 30 ثانية (زر "ظبط المدة" أو "fit": 29.5)`);
  if (R.total < 8) add('info', '-', 0, `الفيديو قصير: ${R.total.toFixed(1)} ث`);
  if (sp > 1.35) add('warn', '-', 0, `الحركة متسرّعة ×${sp.toFixed(2)} عشان المدة – الأحسن تشيل مشهد أو جملة`);
  const nm = id => story.characters?.[id]?.name || id;
  for (const sc of R.compiled) {
    if (!sc.v2) continue; const t0 = sc.start / sp, W = sc.world, at = t => t0 + t / sp;
    for (const w of new Set(W.warn)) add('warn', sc.id, t0, w);
    for (const a of W.A) {
      if (a.crowdMember) continue; if (a.end > sc.dur + 0.15) add('error', sc.id, at(sc.dur), `${nm(a.id)}: حركاته بتخلص عند ${a.end.toFixed(1)}ث والمشهد ${sc.dur.toFixed(1)}ث – فيه جزء مش هيظهر`);
      for (const s of a.said || []) { const n = String(s.text).replace(/\|/g, ' ').trim().split(/\s+/).length, need = 0.45 + n * 0.22, real = Math.min(s.dur, sc.dur - s.t) / sp; if (real < need) add('warn', sc.id, at(s.t), `"${String(s.text).slice(0, 24)}" ظاهرة ${real.toFixed(1)}ث بس، محتاجة ${need.toFixed(1)}ث للقراية`); if (n > 14) add('warn', sc.id, at(s.t), `فقاعة طويلة (${n} كلمة) – قسّمها`); }
      for (const s of W.segs[a.id]) if (s.y1 < -4) { add('error', sc.id, at(s.a), `${nm(a.id)} واقع في الفراغ – محتاج أرضية/منصة`); break; }
    }
    // who is visible while talking?
    const cam = sc.cam2; if (cam) for (const a of W.A) { let bad = null; for (const s of a.said || []) { const t = s.t + Math.min(0.5, s.dur / 2); if (t >= sc.dur) continue; const c = cam(t), px = 540 + (W.xOf(a.id, t) - c.x) * c.s; if (px < 40 || px > 1040) bad = t; } if (bad != null) add('error', sc.id, at(bad), `${nm(a.id)} بيتكلم وهو بره الكادر`); }
    // two people standing inside each other (unless they are touching on purpose)
    const P = W.A.filter(a => !a.crowdMember), touch = (id, t) => W.segs[id].some(s => { const A = ACTS2[s.act] || {}; return t >= s.a - 0.4 && t <= s.b + 0.6 && (A.cat === 'people' || A.gives || A.takes || A.carries); });
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { let run = 0; for (let t = 0; t < sc.dur; t += 0.25) { const st = W.state(t).st, p = st[P[i].id], q = st[P[j].id]; run = p && q && Math.abs(p.x - q.x) < 0.3 && Math.abs(p.y - q.y) < 0.8 && !touch(P[i].id, t) && !touch(P[j].id, t) ? run + 0.25 : 0; if (run >= 1) { add('warn', sc.id, at(t - 0.8), `${nm(P[i].id)} و ${nm(P[j].id)} واقفين فوق بعض – بعّدهم شوية`); break; } } }
    for (const m of sc.mg || []) { const e = (m.t || 0) + (m.dur ?? MG[m.type].dur); if ((m.t || 0) >= sc.dur - 0.3) add('error', sc.id, at(m.t), `${m.type} بيبدأ بعد نهاية المشهد`); else if (e > sc.dur + 0.4 && m.dur != null) add('info', sc.id, at(m.t), `${m.type} هيتقطع مع نهاية المشهد`); for (const n of sc.mg) if (n !== m && MG[n.type].y === MG[m.type].y && (n.y ?? 0) === (m.y ?? 0) && !['arrow', 'circle'].includes(m.type) && (n.t || 0) >= (m.t || 0) && (n.t || 0) < e - 0.2 && sc.mg.indexOf(n) > sc.mg.indexOf(m)) add('warn', sc.id, at(n.t || 0), `${m.type} و ${n.type} فوق بعض في نفس المكان والوقت`); }
    const nums = (sc.mg || []).find(m => ['donut', 'bars', 'counter'].includes(m.type) && /%/.test((m.suffix || '') + (m.data || '') + (m.type === 'donut' ? '%' : ''))); if (nums) add('info', sc.id, at(nums.t || 0), 'فيه نسبة مئوية – اتأكد إن الرقم حقيقي ومعاك مصدره قبل النشر');
    // dead air (hand-drawn story worlds move by themselves)
    if (!W.A.length && !(sc.mg || []).length) continue; const ev = [0, sc.dur]; for (const a of W.A) for (const s of W.segs[a.id]) if (s.act !== 'idle' && s.act !== 'wait') { for (let t = s.a; t < s.b; t += 0.5) ev.push(t); ev.push(s.b); } for (const m of sc.mg || []) { const d = m.dur ?? MG[m.type].dur; for (let t = m.t || 0; t < (m.t || 0) + d; t += 0.5) ev.push(t); } for (const f of sc.fxl) ev.push(f.t, f.t + (f.dur || 0.5)); ev.sort((p, q) => p - q); for (let i = 1; i < ev.length; i++) if (ev[i] - ev[i - 1] > 2.2 && ev[i] <= sc.dur) add('info', sc.id, at(ev[i - 1]), `${(ev[i] - ev[i - 1]).toFixed(1)}ث من غير أي حركة – ممكن المشاهد يمل`);
  }
  const o = { error: 0, warn: 1, info: 2 }; return out.sort((a, b) => o[a.level] - o[b.level] || a.t - b.t);
}
