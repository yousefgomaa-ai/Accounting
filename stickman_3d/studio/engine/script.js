// WRITE A VIDEO AS PLAIN TEXT (Arabic or English). Every line happens after the line above it; start with "+" to happen together.
import { ACTS2, ALIAS } from './acts.js';
import { OBJECTS } from '../library/objects.js';
import { DECORS } from '../library/decors.js';
import { PROPS } from '../library/props.js';
import { MG, THEMES } from '../library/mg.js';
import { LOOKS } from '../library/characters.js';
export const norm = s => String(s).trim().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
const dict = (o, extra = {}) => { const m = {}; for (const [k, v] of Object.entries(o)) { m[norm(k)] = k; m[norm(k.replace(/_/g, ' '))] = k; if (v.ar) m[norm(v.ar)] = k; } for (const [k, v] of Object.entries(extra)) m[norm(k)] = v; return m; };
const SY = { 'يقول': 'talk', 'يمشي': 'walk', 'يروح': 'walk', 'يجري': 'run', 'ينط': 'jump', 'يدخل': 'enter', 'يخرج': 'exit', 'يمسك': 'pickup', 'يشيل': 'pickup', 'ياخد': 'take', 'يحضن': 'hug', 'يقع': 'trip', 'يقوم': 'get_up', 'يقعد': 'sit', 'ينام': 'lie', 'يعيط': 'cry', 'يضحك': 'laugh', 'يحتفل': 'celebrate', 'يزق': 'shove', 'يضرب': 'punch', 'يحط': 'put', 'يرمي': 'throw', 'يوقع': 'drop', 'يستنى': 'wait', 'يفكر': 'think', 'يشاور': 'point', 'يزعق': 'shout', 'يطبطب': 'pat', 'يسلم': 'shake_hands', 'يدي': 'give', 'يوري': 'show', 'يرفع': 'raise', 'يبص في الموبايل': 'phone', 'يتسلق': 'climb', 'يرقص': 'dance' };
const LK = { 'اب': 'dad_suit', 'بابا': 'dad_suit', 'dad': 'dad_suit', 'father': 'dad_suit', 'ابن': 'kid_blue', 'طفل': 'kid_blue', 'ولد': 'kid_blue', 'kid': 'kid_blue', 'son': 'kid_blue', 'بطل': 'hero_white', 'hero': 'hero_white', 'مدير': 'suit_black', 'boss': 'suit_black', 'صاحبه': 'student', 'friend': 'student', 'خصم': 'rival_red', 'rival': 'rival_red', 'عجوز': 'dad_old' };
const SMALL = ['ابن', 'طفل', 'ولد', 'kid', 'son'];
const MD = { 'حزين': 'sad', 'سعيد': 'happy', 'فرحان': 'happy', 'غضبان': 'angry', 'زعلان': 'sad', 'تعبان': 'tired', 'خايف': 'scared', 'فخور': 'proud', sad: 'sad', happy: 'happy', angry: 'angry', tired: 'tired', scared: 'scared', proud: 'proud' };
const HEAD = { scene: /^(مشهد|scene)\s*[:：]?\s*(.+)$/i, who: /^(شخصيه|شخصية|character|char)\s+(.+?)\s*=\s*(\S+)\s*([\d.]+)?$/i, furn: /^(اثاث|أثاث|props?)\s*[:：]\s*(.+)$/i, theme: /^(ثيم|theme)\s*[:：]\s*(\S+)$/i, len: /^(مده|مدة|length|fit)\s*[:：]\s*([\d.]+)/i };
const MGK = { 'عنوان': 'title', title: 'title', 'كابشن': 'caption', caption: 'caption', 'ختم': 'stamp', stamp: 'stamp', 'رقم': 'counter', counter: 'counter', 'نسبه': 'donut', donut: 'donut', 'اعمده': 'bars', bars: 'bars', 'خط': 'line', line: 'line', 'قايمه': 'list', list: 'list', 'اقتباس': 'quote', quote: 'quote', 'نهايه': 'end', end: 'end', 'ايقونه': 'icon', icon: 'icon', 'خط زمني': 'timeline', timeline: 'timeline', 'محادثه': 'chat', chat: 'chat' };
const MAIN = { counter: 'to', donut: 'value', bars: 'data', line: 'data', list: 'items', timeline: 'items', icon: 'icon', chat: 'items' };
const longest = (m, s) => { let b = null; for (const k of Object.keys(m)) if ((s === k || s.startsWith(k + ' ')) && (!b || k.length > b.length)) b = k; return b; };

export function parseScript(text) {
  const acts = dict(ACTS2, { ...SY, ...Object.fromEntries(Object.entries(ALIAS)) }), objs = dict(OBJECTS), decs = dict(DECORS), prs = dict(PROPS), err = [];
  const story = { engine: 2, title: 'script', handle: '@Two_PathsStories', fps: 60, motionBlur: 3, fadeOut: true, theme: 'gold', fit: 29.5, characters: {}, scenes: [] }, names = {}; let sc = null, last = null, prevLast = null, lastMg = null, n = 0;
  const who = nm => { const k = norm(nm); if (names[k]) return names[k]; const id = /^[a-z0-9_]+$/.test(k) ? k : 'c' + (Object.keys(names).length + 1); names[k] = id; if (!story.characters[id]) story.characters[id] = { ...(id !== k ? { name: nm.trim() } : {}), look: LK[k] || ['hero_white', 'dad_suit', 'student', 'rival_red'][Object.keys(story.characters).length % 4], ...(SMALL.includes(k) ? { scale: 0.66 } : {}) }; return id; };
  const actor = id => { let a = sc.actors.find(q => q.id === id); if (!a) { const i = sc.actors.length; a = { id, x: [-0.75, 0.75, 1.6, -1.6][i % 4], face: i % 2 ? -1 : 1, steps: [] }; sc.actors.push(a); } return a; };
  text.split('\n').forEach((raw, li) => {
    let l = raw.trim(); if (!l || l.startsWith('#') || l.startsWith('//')) return; const bad = m => err.push(`سطر ${li + 1}: ${m}`); let m;
    if ((m = l.match(HEAD.who))) { const lk = Object.keys(LOOKS).find(q => q === m[3]); if (!lk) return bad(`شكل "${m[3]}" مش موجود`); const id = who(m[2]), nn = story.characters[id].name; story.characters[id] = { ...(nn ? { name: nn } : {}), look: lk, ...(m[4] ? { scale: +m[4] } : {}) }; return; }
    if ((m = l.match(HEAD.theme))) { const k = Object.keys(THEMES).find(q => q === m[2] || norm(THEMES[q].ar) === norm(m[2])); return k ? void (story.theme = k) : bad(`ثيم "${m[2]}" مش موجود (${Object.keys(THEMES).join(', ')})`); }
    if ((m = l.match(HEAD.len))) { story.fit = +m[2]; return; }
    if ((m = l.match(HEAD.scene))) { let s = norm(m[2]), tone = null; for (const [k, v] of [['بالليل', 'night'], ['night', 'night'], ['غروب', 'sunset'], ['sunset', 'sunset']]) if (s.endsWith(' ' + k) && !decs[s]) { tone = v; s = s.slice(0, -k.length - 1).trim(); } const d = decs[s]; if (!d) return bad(`مكان "${m[2]}" مش موجود`); sc = { id: 'scene' + (story.scenes.length + 1), decor: d, ...(tone ? { decorParams: { tone } } : {}), ...(d.startsWith('mg_') ? { decorParams: { stage: true } } : {}), transition: story.scenes.length ? ['wipe', 'slide', 'fade', 'push_up'][story.scenes.length % 4] : undefined, props: [], actors: [], mg: [] }; story.scenes.push(sc); last = prevLast = lastMg = null; return; }
    if (!sc) { sc = { id: 'scene1', decor: 'street_day', props: [], actors: [], mg: [] }; story.scenes.push(sc); }
    if ((m = l.match(HEAD.furn))) { for (const it of m[2].split(/[,،]/)) { const q = it.trim().match(/^(.+?)\s*(-?[\d.]+)?$/), k = prs[norm(q[1])]; if (!k) { bad(`"${q[1]}" مش موجود في الأثاث`); continue; } const same = sc.props.filter(p => p.type === k).length; sc.props.push({ type: k, ...(same ? { id: k + (same + 1) } : {}), x: +(q[2] ?? 0) }); } return; }
    const tog = l.startsWith('+'); if (tog) l = l.slice(1).trim(); const i = l.search(/[:：]/); if (i < 0) return bad('اكتبها كده →  الاسم: الحركة   أو   الاسم: "الكلام"'); const nm = l.slice(0, i).trim(), body = l.slice(i + 1).trim(), mk = MGK[norm(nm)];
    const dep = tog ? prevLast : last;
    if (mk) { const it = { type: mk, id: 'm' + ++n }; const p = body.split(/\s*[;؛]\s*/); it[MAIN[mk] || 'text'] = MG[mk].f.data || !MAIN[mk] || mk === 'list' || mk === 'timeline' || mk === 'chat' ? p[0] : p[0].replace(/,/g, ''); if (mk === 'chat') it.items = p; for (const q of p.slice(1)) { const z = q.match(/^(\w+)\s*=\s*(.+)$/); if (z) it[z[1]] = z[2]; else if (mk !== 'chat') it[MG[mk].f.label ? 'label' : MG[mk].f.title ? 'title' : MG[mk].f.sub ? 'sub' : 'by'] = q; } const a = tog ? null : (dep || lastMg); if (a) it.after = a; if (MG[mk].own !== true || mk === 'end') lastMg = it.id; if (dep && !tog) it.after = dep; sc.mg.push(it); return; }
    const id = who(nm), a = actor(id), st = { id: 's' + ++n }; if (dep) st.after = dep; let rest = body; const q = body.match(/["“”«]([^"“”»]+)["“”»]/); if (q) { st.say = q[1]; rest = body.replace(q[0], ' ').trim(); }
    let r = norm(rest); for (const [k, v] of Object.entries(MD)) if ((' ' + r + ' ').includes(' ' + norm(k) + ' ')) { st.mood = v; r = (' ' + r + ' ').replace(' ' + norm(k) + ' ', ' ').trim(); }
    if (r) { const k = longest(acts, r); if (!k) return bad(`حركة "${rest}" مش معروفة`); st.act = acts[k]; r = r.slice(k.length).trim(); } else if (st.say) st.act = 'talk'; else if (st.mood) { a.mood = a.steps.length ? a.mood : st.mood; st.dur = 0.3; }
    const A = ACTS2[st.act] || {}; let toks = r;
    while (toks) { let hit = null; for (const pre of ['علي ', 'علي', 'ل ', 'لـ', 'من ', 'مع ', 'في ', 'to ', 'on ', 'with ', 'the ']) if (toks.startsWith(pre) && pre.trim() !== toks) { toks = toks.slice(pre.length).trim(); hit = 1; break; } if (hit && !toks) break;
      const nk = longest(names, toks) || (toks.startsWith('ل') && longest(names, toks.slice(1)) && 'ل' + longest(names, toks.slice(1))), ok = longest(objs, toks), pk = longest(prs, toks), num = toks.match(/^-?\d+(\.\d+)?/), dir = toks.match(/^(يمين|شمال|يسار|right|left)/);
      if (nk) { const t = names[nk] || names[nk.slice(1)]; actor(t); if (A.move || A.jump) st.to = t; else st.with = t; toks = toks.slice(nk.length).trim(); }
      else if (pk && sc.props.some(p => p.type === prs[pk])) { if (A.move || A.jump) st.to = prs[pk]; else st.on = prs[pk]; toks = toks.slice(pk.length).trim(); }
      else if (ok) { st.item = objs[ok]; toks = toks.slice(ok.length).trim(); }
      else if (num) { if (A.move || A.jump) st.to = +num[0]; else if (A.climb) st.y = +num[0]; else st.dur = +num[0]; toks = toks.slice(num[0].length).trim(); }
      else if (dir) { const v = /يمين|right/.test(dir[0]) ? 'right' : 'left'; if (st.act === 'enter') { st.from = v; st.to = v === 'right' ? Math.abs(a.x) : -Math.abs(a.x); } else if (st.act === 'exit') st.to = v; else if (A.move) st.to = v === 'right' ? 1.6 : -1.6; else st.face = v; toks = toks.slice(dir[0].length).trim(); }
      else if (!hit) { bad(`مش فاهم "${toks}" – لو شيء في إيده اختاره من المكتبة`); break; } }
    if (A.move && st.to == null && st.act !== 'enter' && st.act !== 'exit') st.to = (a.x || 0) + 1.5; if (st.act === 'enter' && st.from == null) { st.from = a.x < 0 ? 'left' : 'right'; st.to = a.x; }
    if (['give', 'show', 'raise', 'throw', 'put', 'drop'].includes(st.act) && st.item && !sc.actors.some(z => z.steps.some(w => w.item === st.item)) && !a.holds) a.holds = st.item; if (['pickup', 'take'].includes(st.act) && !st.item && !st.with) bad('ياخد إيه؟ اكتب اسم الحاجة');
    a.steps.push(st); prevLast = tog ? prevLast : last; last = st.id;
  });
  for (const s of story.scenes) { for (const k of ['props', 'actors', 'mg']) if (!s[k].length) delete s[k]; if (!s.transition) delete s.transition; if (s.actors && s.mg && s.decor.startsWith('mg_')) s.decorParams = { stage: true }; else if (s.decor.startsWith('mg_')) delete s.decorParams; }
  if (!story.scenes.length) err.push('اكتب على الأقل مشهد واحد'); return { story, errors: err };
}
export const SCRIPT_EXAMPLE = `# كل سطر بيحصل بعد اللي قبله. حط + في الأول لو عايزه مع اللي قبله
شخصية أب = dad_suit
شخصية ابن = kid_blue 0.66

مشهد: حديقة
أثاث: دكة -1.4
أب: يقعد على دكة
ابن: يدخل يمين
ابن: يورّي كاس "Dad! I won!"
أب: يقوم
أب: يحضن ابن
أب: "I never doubted you."
ابن: يدّي كاس أب

مشهد: موشن – أشعة
عنوان: One hug > *100 trophies*`;
