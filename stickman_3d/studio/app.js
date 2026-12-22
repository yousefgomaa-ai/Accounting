import { createRenderer } from '/engine/runtime.js';
import { LOOKS } from '/library/characters.js';
import { DECORS } from '/library/decors.js';
import { PROPS } from '/library/props.js';
import { FX_INFO } from '/library/fx.js';
await document.fonts.load('40px Anton');
const $ = s => document.querySelector(s);
const h = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) { if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else if (k === 'class') e.className = v; else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const clone = o => JSON.parse(JSON.stringify(o));

// ---------------- schemas ----------------
const ACT_FIELDS = { walk: ['to', 'speed', 'dur'], run: ['to', 'speed', 'dur'], jump: ['to', 'dur', 'h', 'flip'], land: ['to', 'dur'], kneel: ['dur'], crouch: ['dur'], sit: ['dur'], slip: ['dur'], celebrate: ['dur'], wave: ['dur'], point: ['dur'], think: ['dur'], hold: ['dur'], idle: ['dur'] };
const ACT_AR = { walk: 'مشي', run: 'جري', jump: 'قفز', land: 'هبوط بطل خارق', kneel: 'ركوع', crouch: 'انخفاض', sit: 'جلوس', slip: 'انزلاق', celebrate: 'احتفال', wave: 'تلويح', point: 'إشارة', think: 'تفكير', hold: 'إمساك', idle: 'وقوف' };
const PROP_FIELDS = { platform: ['x0', 'x1', 'y', 'depth', 'fall'], column: ['c', 'r', 'y', 'fall'], stairs: ['x0', 'x1', 'y0', 'y1', 'n', 'glow', 'glowT', 'fall'], door: ['x', 'y', 'label', 'color', 'open'], arch_door: ['x', 'y', 'open'], candle: ['x', 'y'], lamp: ['x', 'y'], crate: ['x', 'y', 's'], tree: ['x', 'y', 's'], gold_pile: ['x', 'y', 'w', 'h'], car: ['x', 'y'], villa: ['x', 'y'], building: ['x', 'y', 'w', 'h'], wheel: ['x', 'y', 'speed'] };
const PROP_DEF = { platform: { x0: -3, x1: 3, y: 0 }, column: { c: 3, r: 0.9, y: 1.5 }, stairs: { x0: 3, x1: 6, y0: 0, y1: 1.5, n: 6 }, door: { x: 3, y: 0, label: 'RISK' }, arch_door: { x: 4, y: 0 }, candle: { x: 1, y: 0 }, lamp: { x: 2, y: 0 }, crate: { x: 2, y: 0 }, tree: { x: 4, y: 0 }, gold_pile: { x: 2, y: 0 }, car: { x: 4, y: 0 }, villa: { x: 8, y: 0 }, building: { x: 5, y: 0 }, wheel: { x: 2, y: 0 } };
const FX_FIELDS = { quake: ['t', 'dur', 'amp'], burst: ['t', 'x', 'y', 'scale', 'dur'], boulder: ['t', 'T', 'x0', 'y0', 'x1', 'y1', 'r'], impact: ['t', 'x', 'y', 'scale'], lightning: ['t'], speed: ['t', 'dur'], embers: ['t', 'dur'], flash: ['t'], confetti: ['t', 'dur'], shockwave: ['t', 'x', 'y', 'scale'], slowmo: ['t', 'dur', 'speed'] };
const FX_DEF = { burst: { t: 1, x: 3, y: 1, scale: 1.2, dur: 1.1 }, quake: { t: 0.5, dur: 2, amp: 0.05 }, boulder: { t: 1, T: 0.55, x0: 0, y0: 10, x1: 2, y1: 0.05, r: 0.7 }, impact: { t: 1, x: 2, y: 0, scale: 1 }, lightning: { t: 1 }, speed: { t: 1, dur: 1.5 }, embers: { t: 0, dur: 4 }, flash: { t: 1 }, confetti: { t: 1, dur: 2 }, shockwave: { t: 1, x: 2, y: 0, scale: 1 }, slowmo: { t: 1, dur: 0.6, speed: 0.35 } };
const FX_AR = { burst: 'انفجار ضوء', quake: 'زلزال', boulder: 'صخرة نارية', impact: 'ارتطام', lightning: 'برق', speed: 'خطوط سرعة', embers: 'شرر', flash: 'وميض', confetti: 'كونفيتي', shockwave: 'موجة صدمة', slowmo: 'سلو موشن' };
const DEC_AR = { dark_stage: 'مسرح غامق', void_night: 'فراغ مظلم', sunset_field: 'حقل غروب', city_night: 'مدينة ليلًا', factory_gold: 'مصنع الدهب', ice_mountain: 'جبل جليدي' };
const ACCS = ['cape', 'crown', 'tophat', 'cap', 'glasses', 'scarf'];

// ---------------- state ----------------
const DEFAULT = { title: 'my_video', handle: '@Two_PathsStories', fps: 60, characters: { hero: { look: 'hero_white' } }, scenes: [{ id: 'scene1', duration: 6, decor: 'city_night', camera: { follow: 'hero', lead: 0.7, zoom: 280 }, props: [{ type: 'lamp', x: 3, y: 0 }], actors: [{ id: 'hero', char: 'hero', x: -2, steps: [{ act: 'walk', to: 5, speed: 1.4 }] }], fx: [], labels: [] }] };
let story = clone(DEFAULT), si = 0, tab = 'scene', t = 0, playing = false, R = null, lastOk = null, raf = 0, last = 0;
try { const sv = localStorage.getItem('studio_story'); if (sv) story = JSON.parse(sv); } catch { }
const total = () => story.scenes.reduce((a, s) => a + (+s.duration || 0), 0);
const cur = () => story.scenes[Math.min(si, story.scenes.length - 1)];

// ---------------- preview ----------------
function rebuild() {
  try { const pv = clone(story); pv.motionBlur = 1; pv.fadeOut = pv.fadeOut; pv.scenes.forEach(s => s.blur = 1); R = createRenderer(pv, $('#c')); lastOk = null; $('#err').textContent = ''; } catch (e) { $('#err').textContent = e.message; }
  $('#wm span').textContent = story.handle || '@Two_PathsStories'; const T = total(); $('#sk').max = T; $('#tot').textContent = `${T.toFixed(1)} ث` + (T < 35 || T > 50 ? ' — ⚠ المطلوب 35–50' : ' ✓'); $('#tot').className = 'hint' + (T < 35 || T > 50 ? ' warn' : '');
  drawTimeline(); show(); try { localStorage.setItem('studio_story', JSON.stringify(story)); } catch { }
}
function show() { if (!R) return; try { R.frame(Math.min(R.NFRAMES - 1, Math.round(t * 60))); $('#err').textContent = ''; } catch (e) { $('#err').textContent = e.message; } $('#sk').value = t; $('#tt').textContent = t.toFixed(1) + 's'; }
const COLS = ['#ffc85a', '#7fd6ff', '#ff8a9a', '#9bffa8', '#c9a6ff', '#ffa86b'];
function drawTimeline() { const tl = $('#tl'); tl.innerHTML = ''; const T = total() || 1; story.scenes.forEach((s, i) => tl.append(h('div', { style: `width:${(s.duration / T) * 100}%;background:${COLS[i % 6]};opacity:${i === si ? 1 : 0.55}`, title: s.id, on: { click: e => { const r = e.currentTarget.getBoundingClientRect(); si = i; const st = story.scenes.slice(0, i).reduce((a, x) => a + x.duration, 0); t = st + ((e.clientX - r.left) / r.width) * s.duration * 0.999; show(); panel(); drawTimeline(); } } }, s.id))); }
function loop(ts) { if (!playing) return; const dt = (ts - last) / 1000; last = ts; t += dt; if (t >= total()) { t = 0; } const k = R ? R.scenes.findIndex(s => t >= s.t0 && t < s.t1) : -1; if (k >= 0 && k !== si) { si = k; drawTimeline(); if (tab === 'scene') panel(); } show(); raf = requestAnimationFrame(loop); }
$('#pl').onclick = () => { playing = !playing; $('#pl').textContent = playing ? '⏸' : '▶'; if (playing) { last = performance.now(); raf = requestAnimationFrame(loop); } };
$('#sk').oninput = e => { t = +e.target.value; show(); };

// ---------------- form helpers ----------------
const parse = v => { if (v === '') return undefined; if (v === 'true') return true; if (v === 'false') return false; const n = Number(v); return Number.isFinite(n) && /^-?[\d.]+$/.test(v) ? n : v; };
function field(obj, k, label, after) { const v = obj[k]; const isNum = typeof v === 'number' || ['to', 'speed', 'dur', 'h', 'x', 'y', 'x0', 'x1', 'y0', 'y1', 't', 'T', 'r', 'amp', 'scale', 'c', 'n', 'depth', 'fall', 'open', 'glowT', 's', 'w', 'lead', 'flip'].includes(k); const inp = h('input', { type: isNum ? 'number' : 'text', step: 'any', value: v ?? '', on: { change: e => { const p = parse(e.target.value); if (p === undefined) delete obj[k]; else obj[k] = p; rebuild(); after && after(); } } }); return h('span', { class: 'row' }, h('label', {}, label || k), inp); }
const sel = (opts, val, fn, lab = o => o) => h('select', { on: { change: e => fn(e.target.value) } }, opts.map(o => h('option', { value: o, selected: o === val }, lab(o))));
const delBtn = fn => h('button', { class: 'dng', on: { click: fn } }, '✕');
function listEditor(title, arr, kindKey, kinds, fields, defs, arLab = {}) {
  const box = h('div', { class: 'card' }, h('h3', {}, title));
  arr.forEach((it, i) => { const k = it[kindKey]; box.append(h('div', { class: 'item' }, h('b', {}, (arLab[k] ? arLab[k] + ' · ' : '') + k), delBtn(() => { arr.splice(i, 1); rebuild(); panel(); }), h('div', { class: 'row' }, (fields[k] || []).map(f => field(it, f))))); });
  const ad = sel(kinds, kinds[0], () => { }, k => (arLab[k] ? arLab[k] + ' – ' : '') + k); box.append(h('div', { class: 'row' }, ad, h('button', { on: { click: () => { arr.push({ [kindKey]: ad.value, ...clone(defs[ad.value] || {}) }); rebuild(); panel(); } } }, '＋ إضافة'))); return box;
}
function thumbs(items, selected, pick, mk) { const g = h('div', { class: 'grid' }); items.forEach(id => { const c = h('canvas', { width: 135, height: 240 }); g.append(h('div', { class: 'th' + (id === selected ? ' on' : ''), on: { click: () => pick(id) } }, c, h('span', {}, id))); setTimeout(() => { try { const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; const r = createRenderer(mk(id), cv); r.frame(20); c.getContext('2d').drawImage(cv, 0, 0, 135, 240); } catch (e) { } }, 30); }); return g; }
const mini = (decor, look) => ({ fadeOut: false, motionBlur: 1, characters: { h: { look } }, scenes: [{ id: 'a', duration: 2, decor, camera: { x: 0.4, y: 1.3, zoom: 330 }, props: ['void_night', 'ice_mountain'].includes(decor) ? [{ type: 'platform', x0: -3, x1: 3, y: 0 }] : [{ type: 'lamp', x: 1.8, y: 0 }], actors: [{ id: 'h', char: 'h', x: 0, steps: [{ act: 'idle', dur: 2 }] }] }] });

// ---------------- panels ----------------
const TABS = [['scene', '🎬 المشهد'], ['chars', '🧍 الشخصيات'], ['lib', '🖼 المكتبة'], ['json', '{ } JSON']];
function tabs() { const t_ = $('#tabs'); t_.innerHTML = ''; TABS.forEach(([k, l]) => t_.append(h('button', { class: k === tab ? 'on' : '', on: { click: () => { tab = k; tabs(); panel(); } } }, l))); }
function panel() {
  const P = $('#panel'); P.innerHTML = '';
  if (tab === 'scene') {
    const sc = cur();
    P.append(h('div', { class: 'card' }, h('h3', {}, 'المشاهد'), h('div', { class: 'row' }, story.scenes.map((s, i) => h('button', { class: i === si ? 'pri' : '', on: { click: () => { si = i; t = story.scenes.slice(0, i).reduce((a, x) => a + x.duration, 0); show(); drawTimeline(); panel(); } } }, s.id)), h('button', { on: { click: () => { const n = clone(sc); n.id = 'scene' + (story.scenes.length + 1); story.scenes.splice(si + 1, 0, n); si++; rebuild(); panel(); } } }, '＋ نسخ المشهد'), h('button', { on: { click: () => { if (si > 0) { [story.scenes[si - 1], story.scenes[si]] = [story.scenes[si], story.scenes[si - 1]]; si--; rebuild(); panel(); } } } }, '↑'), h('button', { on: { click: () => { if (si < story.scenes.length - 1) { [story.scenes[si + 1], story.scenes[si]] = [story.scenes[si], story.scenes[si + 1]]; si++; rebuild(); panel(); } } } }, '↓'), story.scenes.length > 1 ? delBtn(() => { story.scenes.splice(si, 1); si = Math.max(0, si - 1); rebuild(); panel(); }) : null),
      h('div', { class: 'row' }, field(sc, 'id', 'الاسم', drawTimeline), field(sc, 'duration', 'المدة (ث)'), h('span', { class: 'row' }, h('label', {}, 'انتقال'), sel(['dip', 'flash', 'cut'], sc.transition || 'dip', v => { sc.transition = v; rebuild(); })), field(sc, 'blur', 'تمويه حركة (1-5)'))));
    P.append(h('div', { class: 'card' }, h('h3', {}, 'الديكور'), thumbs(Object.keys(DECORS), sc.decor, id => { sc.decor = id; rebuild(); panel(); }, id => mini(id, 'hero_white')), h('div', { class: 'hint' }, 'الاسم: ' + (DEC_AR[sc.decor] || '') + ' — ' + (DECORS[sc.decor]?.desc || ''))));
    sc.camera ||= {}; const cam = sc.camera;
    P.append(h('div', { class: 'card' }, h('h3', {}, 'الكاميرا'), h('div', { class: 'row' }, h('span', { class: 'row' }, h('label', {}, 'تتبّع'), sel(['', ...(sc.actors || []).map(a => a.id)], cam.follow || '', v => { if (v) cam.follow = v; else delete cam.follow; rebuild(); })), field(cam, 'lead', 'مسافة قدام'), field(cam, 'y', 'ارتفاع'), h('span', { class: 'row' }, h('label', {}, 'زووم (px/م)'), h('input', { type: 'number', value: Array.isArray(cam.zoom) ? cam.zoom[0][1] : (cam.zoom || 260), on: { change: e => { cam.zoom = +e.target.value; rebuild(); } } }))), h('div', { class: 'hint' }, 'زووم متحرك: عدّل JSON → camera.zoom = [[0,300],[5,200]]')));
    // actors
    sc.actors ||= []; const ab = h('div', { class: 'card' }, h('h3', {}, 'الشخصيات في المشهد والحركات'));
    sc.actors.forEach((a, ai) => { const it = h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', {}, a.id), sel(Object.keys(story.characters), a.char, v => { a.char = v; rebuild(); }), field(a, 'x', 'يبدأ من x'), field(a, 'scale', 'حجم'), field(a, 'tag', 'اسم فوق الرأس'), field(a, 'crowd', 'حشد (عدد)'), field(a, 'spacing', 'مسافة الحشد'), delBtn(() => { sc.actors.splice(ai, 1); rebuild(); panel(); })));
      (a.steps ||= []).forEach((s, i) => it.append(h('div', { class: 'row' }, h('span', { class: 'hint' }, (i + 1) + '.'), sel(Object.keys(ACT_FIELDS), s.act, v => { const o = { act: v }; if (ACT_FIELDS[v].includes('to')) o.to = s.to ?? 0; if (ACT_FIELDS[v].includes('dur') && !ACT_FIELDS[v].includes('speed')) o.dur = s.dur || 1; if (v === 'walk' || v === 'run') o.speed = s.speed || (v === 'run' ? 3.4 : 1.4); a.steps[i] = o; rebuild(); panel(); }, k => ACT_AR[k] + ' · ' + k), ACT_FIELDS[s.act].map(f => field(s, f)), field(s, 'at', 'عند ث'), delBtn(() => { a.steps.splice(i, 1); rebuild(); panel(); }))));
      it.append(h('button', { on: { click: () => { const lastStep = a.steps[a.steps.length - 1]; a.steps.push({ act: 'walk', to: (lastStep?.to ?? a.x ?? 0) + 3, speed: 1.4 }); rebuild(); panel(); } } }, '＋ حركة')); ab.append(it); });
    ab.append(h('div', { class: 'row' }, h('button', { on: { click: () => { sc.actors.push({ id: 'actor' + (sc.actors.length + 1), char: Object.keys(story.characters)[0], x: 0, steps: [{ act: 'idle', dur: 2 }] }); rebuild(); panel(); } } }, '＋ شخصية في المشهد'))); P.append(ab);
    P.append(listEditor('عناصر الديكور (Props)', sc.props ||= [], 'type', Object.keys(PROPS), PROP_FIELDS, PROP_DEF));
    P.append(listEditor('المؤثرات', sc.fx ||= [], 'type', Object.keys(FX_FIELDS), FX_FIELDS, FX_DEF, FX_AR));
    const lb = h('div', { class: 'card' }, h('h3', {}, 'النصوص على الشاشة')); (sc.labels ||= []).forEach((l, i) => lb.append(h('div', { class: 'item' }, h('div', { class: 'row' }, field(l, 'text', 'النص'), field(l, 't', 'من ث'), field(l, 'dur', 'مدة'), field(l, 'color', 'لون'), field(l, 'y', 'y px'), delBtn(() => { sc.labels.splice(i, 1); rebuild(); panel(); }))))); lb.append(h('button', { on: { click: () => { sc.labels.push({ t: 0.5, dur: 2, text: 'TEXT', color: '#ffc85a' }); rebuild(); panel(); } } }, '＋ نص')); P.append(lb);
  } else if (tab === 'chars') {
    const box = h('div', { class: 'card' }, h('h3', {}, 'شخصيات القصة (الجسم ثابت، بتختار الشكل والإكسسوار)'));
    Object.entries(story.characters).forEach(([id, c]) => { const look = c.look || 'hero_white'; const eff = (c.acc || LOOKS[look].acc || []); box.append(h('div', { class: 'item' }, h('div', { class: 'row' }, h('b', {}, id), field(c, 'scale', 'حجم'), delBtn(() => { delete story.characters[id]; rebuild(); panel(); })), thumbs(Object.keys(LOOKS), look, v => { c.look = v; delete c.acc; rebuild(); panel(); }, v => mini('void_night', v)), h('div', { class: 'row' }, h('label', {}, 'إكسسوارات:'), ACCS.map(a => h('label', {}, h('input', { type: 'checkbox', checked: eff.includes(a), on: { change: e => { const s = new Set(c.acc || LOOKS[look].acc || []); e.target.checked ? s.add(a) : s.delete(a); c.acc = [...s]; rebuild(); } } }), ' ' + a))))); });
    const idIn = h('input', { type: 'text', value: 'char' + (Object.keys(story.characters).length + 1) }); box.append(h('div', { class: 'row' }, idIn, h('button', { on: { click: () => { if (idIn.value && !story.characters[idIn.value]) { story.characters[idIn.value] = { look: 'worker_navy' }; rebuild(); panel(); } } } }, '＋ شخصية جديدة'))); P.append(box);
  } else if (tab === 'lib') {
    P.append(h('div', { class: 'card' }, h('h3', {}, 'الديكورات'), ...Object.entries(DECORS).map(([k, v]) => h('div', { class: 'item' }, h('b', {}, k), ' ' + (DEC_AR[k] || '') + ' — ' + v.desc))));
    P.append(h('div', { class: 'card' }, h('h3', {}, 'المؤثرات'), ...Object.entries(FX_INFO).map(([k, v]) => h('div', { class: 'item' }, h('b', {}, k), ' ' + (FX_AR[k] || '') + ' — ' + v))));
    P.append(h('div', { class: 'card' }, h('h3', {}, 'ملاحظة'), h('div', { class: 'hint' }, 'مكتبة جديدة (ديكور/شخصية/مؤثر)؟ اطلبها من كلود كود بالأمر /studio-add وهتظهر هنا تلقائيًا.')));
  } else {
    const ta = h('textarea', { spellcheck: 'false' }); ta.value = JSON.stringify(story, null, 1); P.append(h('div', { class: 'card' }, h('h3', {}, 'ملف القصة (JSON) — تعديل مباشر'), ta, h('div', { class: 'row' }, h('button', { class: 'pri', on: { click: () => { try { story = JSON.parse(ta.value); si = 0; t = 0; rebuild(); tab = 'scene'; tabs(); panel(); } catch (e) { $('#err').textContent = 'JSON: ' + e.message; } } } }, 'تطبيق'), h('button', { on: { click: () => { story = clone(DEFAULT); si = 0; t = 0; rebuild(); panel(); } } }, 'قصة جديدة فاضية'))));
  }
}

// ---------------- save / load / render ----------------
const nameOk = () => /^[a-zA-Z0-9_-]{1,60}$/.test($('#nm').value);
async function save() { if (!nameOk()) { alert('الاسم لازم حروف إنجليزي وأرقام و _ - بس'); return false; } story.title = $('#nm').value; const r = await fetch('/api/story/' + $('#nm').value, { method: 'POST', body: JSON.stringify(story) }); if (!r.ok) { alert('فشل الحفظ'); return false; } await refreshList(); return true; }
async function refreshList() { try { const l = await (await fetch('/api/stories')).json(); const s = $('#ld'); s.innerHTML = '<option value="">— فتح قصة محفوظة —</option>'; l.forEach(n => s.append(h('option', { value: n }, n))); } catch { } }
$('#sv').onclick = async () => { if (await save()) $('#rn').textContent = 'اتحفظ ✓'; };
$('#ld').onchange = async e => { if (!e.target.value) return; story = await (await fetch('/api/story/' + e.target.value)).json(); $('#nm').value = e.target.value; si = 0; t = 0; rebuild(); panel(); };
$('#dl').onclick = () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(story, null, 1)], { type: 'application/json' })), download: ($('#nm').value || 'story') + '.json' }); a.click(); };
$('#rd').onclick = async () => { const T = total(); if ((T < 35 || T > 50) && !confirm(`المدة ${T.toFixed(1)} ث (المطلوب 35–50). كمّل؟`)) return; if (!(await save())) return; const nm = $('#nm').value; const r = await fetch('/api/render/' + nm, { method: 'POST' }); if (!r.ok) { alert((await r.json()).error); return; } $('#rd').disabled = true; const iv = setInterval(async () => { const j = await (await fetch('/api/render/' + nm)).json(); $('#rn').textContent = j.state === 'running' ? 'بيرندر… ' + (j.tail.slice(-1)[0] || '') : j.state; if (j.state !== 'running') { clearInterval(iv); $('#rd').disabled = false; if (j.mp4) { $('#rn').innerHTML = ''; $('#rn').append(h('a', { href: j.mp4, target: '_blank', style: 'color:#ffc85a' }, '▶ الفيديو'), ' · ', h('a', { href: j.zip, style: 'color:#ffc85a' }, 'ZIP')); } else if (j.state === 'failed') alert('فشل الرندر:\n' + j.tail.join('\n')); } }, 2000); };

tabs(); panel(); rebuild(); refreshList();
