#!/usr/bin/env node
// STICKMAN STUDIO CLI  –  node studio/cli.mjs <command> ...
//   serve [port]                 web app -> http://localhost:4173/app.html
//   new [template] [name] k=v..  story from a ready template (no arguments = list them)
//   script <file.txt> <name>     plain-text screenplay (Arabic/English) -> stories/<name>.json
//   catalog [--json]             list looks / decors / props / objects / acts / motion graphics / transitions / fx
//   gallery [set]                pictures of everything -> out/catalog/<set>.png   (decors looks acts objects mg props)
//   check <story.json>           compile + automatic review (length, reading time, off-frame speakers, overlaps, cut actions)
//   stills <story.json> t1 t2..  PNG stills + contact sheet in out/<name>/stills  (ALWAYS do this before rendering)
//   render <story.json>          full render (parallel), ffprobe verify, QA sheet, ZIP + README  -> out/<name>/
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn, spawnSync } from 'child_process'; import os from 'os'; import { fileURLToPath } from 'url';
const self = fileURLToPath(import.meta.url), here = path.dirname(self);
let _pw; function pw() { if (_pw) return _pw; for (const b of [import.meta.url, 'file:///opt/node22/lib/node_modules/x.js']) { try { return (_pw = createRequire(b)('playwright')); } catch { } } console.error('Playwright مش متسطّب. شغّل في مجلد studio:  npm install  ثم  npx playwright install chromium'); process.exit(5); }
const chromium = { launch: o => pw().chromium.launch(o) };
const PY = process.platform === 'win32' ? 'python' : 'python3';
const assets = path.join(here, '..', 'assets');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
async function serve() {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/assets/') ? path.join(assets, u.slice(8)) : path.join(here, u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
  await new Promise(r => s.listen(0, r)); return [s, s.address().port];
}
const [cmd, ...args] = process.argv.slice(2);
const nameOf = f => path.basename(f).replace(/\.json$/, '');
const sizeOf = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')).size || [1080, 1920]; } catch { return [1080, 1920]; } };
async function openPage(port, page, qs = '', [vw, vh] = [1080, 1920]) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n').slice(0, 3).join(' ')));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:${port}/${page}${qs}`);
  try { await p.waitForFunction('window.READY === true || window.BOOTERR', null, { timeout: 90000 }); } catch { /* handled below */ }
  const be = await p.evaluate(() => window.BOOTERR || null); if (be || errs.length) { console.error('STORY ERROR:', be || errs[0]); await b.close(); process.exit(2); }
  await p.evaluate(() => document.fonts.ready); return [b, p];
}
const storyUrl = f => '?story=' + encodeURIComponent('/__story/' + path.basename(f));
async function withStory(file, fn) { // serve user story from any path
  const storyJson = fs.readFileSync(file, 'utf8'); const base = path.basename(file);
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/__story/' + base) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(storyJson); } const f = u.startsWith('/assets/') ? path.join(assets, u.slice(8)) : path.join(here, u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
  await new Promise(r => s.listen(0, r)); try { return await fn(s.address().port); } finally { s.close(); }
}
function sheet(files, out, cols, w = 270, r0 = 16 / 9) { const py = `
from PIL import Image, ImageDraw
import sys, json
fs=json.loads(sys.argv[1]); out=sys.argv[2]; cols=int(sys.argv[3]); w=int(sys.argv[4]); h=int(w*float(sys.argv[5]))
ims=[Image.open(f['p']).convert('RGB').resize((w,h)) for f in fs]; rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims):
    ImageDraw.Draw(im).text((8,44),fs[i]['l'],fill=(255,200,90)); s.paste(im,((i%cols)*w,(i//cols)*h))
s.save(out)`; const r = spawnSync(PY, ['-c', py, JSON.stringify(files), out, String(cols), String(w), String(r0)]); if (r.status || r.error) console.error('(contact sheet skipped: needs python + pillow)'); }

if (cmd === 'catalog') {
  const { LOOKS } = await import('./library/characters.js'); await import('./library/decors2.js'); await import('./library/life.js'); await import('./library/race.js'); await import('./library/climb.js'); await import('./library/mom.js'); await import('./library/chains.js'); await import('./library/rescue.js'); await import('./library/squad.js'); await import('./library/winter1.js'); await import('./library/winter2.js'); await import('./library/reaper.js'); await import('./library/rocket.js'); await import('./library/thumbs.js');
  const { DECORS } = await import('./library/decors.js'), { PROPS } = await import('./library/props.js'), { FX_INFO } = await import('./library/fx.js'), { OBJECTS } = await import('./library/objects.js'), { ACTS2, MOODS, CATS } = await import('./engine/acts.js'), { MG, THEMES } = await import('./library/mg.js'), { TRANSITIONS } = await import('./engine/runtime.js'), { SHOTS } = await import('./engine/stage.js'), { TEMPLATES } = await import('./library/templates.js');
  const m = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])), data = { templates: m(TEMPLATES, v => `${v.ar} (${v.fields.map(q => q.k).join(', ')})`), looks: m(LOOKS, v => v.name), decors: m(DECORS, v => v.ar || v.name), props: m(PROPS, v => `${v.ar || v.name}  (${v.args || 'x'})`), objects: m(OBJECTS, v => v.ar), acts: m(ACTS2, v => `${v.ar}  [${CATS[v.cat] || v.cat}]`), moods: m(MOODS, v => v.ar), mg: m(MG, v => `${v.ar}  (${Object.keys(v.f).join(', ')})`), themes: m(THEMES, v => v.ar), shots: m(SHOTS, v => v.ar), transitions: TRANSITIONS, fx: FX_INFO };
  if (args.includes('--json')) console.log(JSON.stringify(data, null, 1)); else for (const [k, v] of Object.entries(data)) { console.log(`\n== ${k.toUpperCase()} (${Object.keys(v).length})`); for (const [a, b] of Object.entries(v)) console.log('  ' + a.padEnd(16) + b); }
} else if (cmd === 'validate' || cmd === 'check') {
  const f = args[0]; JSON.parse(fs.readFileSync(f, 'utf8')); await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f), sizeOf(f)); const ev = await p.evaluate(() => ({ n: window.NFRAMES, e: window.EVENTS, r: window.review(), sp: window.STUDIO.R.speed })); console.log('OK', nameOf(f), '|', ev.e.total.toFixed(2) + 's', '|', ev.n + ' frames | speed x' + ev.sp.toFixed(2) + ' |', ev.e.scenes.map(s => `${s.id}@${s.t0.toFixed(1)}`).join(' ')); for (const r of ev.r) console.log(`  [${r.level}] ${r.scene} ${r.t}s  ${r.msg}`); if (ev.r.some(r => r.level === 'error')) process.exitCode = 1; await b.close(); });
} else if (cmd === 'words') {
  // words                                       sentences drawn inside the hand-made decors -> library/words.js (run after adding a story to kits.js)
  const { KITS } = await import('./library/kits.js'); const all = {}; await Promise.all(KITS.map(({ id }) => { const f = path.join(here, 'stories', id + '.json'); return withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f), sizeOf(f)); const r = await p.evaluate(async () => { const { WORDS } = await import('./engine/custom.js'), { createRenderer } = await import('./engine/runtime.js'), st = JSON.parse(JSON.stringify(window.STUDIO.story)); st.motionBlur = 1; st.scenes.forEach(s => delete s.blur); const R = createRenderer(st, document.getElementById('c')), out = {}; for (let n = 0; n < R.NFRAMES; n += 5) { const t = n / 60, i = R.scenes.findIndex(s => t >= s.t0 && t < s.t1); if (i < 0) continue; const d = st.scenes[i].decor, L = out[d] ||= []; WORDS.seen = s => { if (/[A-Za-z\u0600-\u06FF]/.test(s) && !L.some(q => q[1] === s)) L.push([+((t - R.scenes[i].t0) * R.speed).toFixed(2), s]); }; R.frame(n); } WORDS.seen = null; return out; }); Object.assign(all, r); await b.close(); }); }));
  for (const k in all) if (!all[k].length) delete all[k]; fs.writeFileSync(path.join(here, 'library', 'words.js'), '// Generated by "node cli.mjs words": sentences drawn inside hand-made decors, [seconds inside the scene, text].\nexport const DECOR_WORDS = ' + JSON.stringify(all, null, 1) + ';\n'); console.log(Object.entries(all).map(([k, v]) => k + ': ' + v.map(q => q.join(' ')).join(' / ')).join('\n'));
} else if (cmd === 'new') {
  // new <template> <name> [key=value ...]      ready template -> stories/<name>.json
  const { TEMPLATES, buildTemplate } = await import('./library/templates.js'); const [tpl, nm, ...kv] = args; if (!tpl || !nm) { for (const [k, v] of Object.entries(TEMPLATES)) console.log(k.padEnd(10), v.ar, '| fields:', v.fields.map(q => q.k).join(', ')); process.exit(0); }
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(nm)) { console.error('bad name'); process.exit(1); } const out = path.join(here, 'stories', nm + '.json'); if (fs.existsSync(out)) { console.error('already exists:', out); process.exit(1); }
  const st = buildTemplate(tpl, Object.fromEntries(kv.map(q => [q.slice(0, q.indexOf('=')), q.slice(q.indexOf('=') + 1).replace(/\\n/g, '\n')]))); st.title = nm; fs.writeFileSync(out, JSON.stringify(st, null, 1)); console.log('->', out);
} else if (cmd === 'script') {
  // script <file.txt> <name>                    plain-text screenplay -> stories/<name>.json
  await import('./library/decors2.js'); await import('./library/life.js'); await import('./library/race.js'); await import('./library/climb.js'); await import('./library/mom.js'); await import('./library/chains.js'); await import('./library/rescue.js'); await import('./library/squad.js'); await import('./library/winter1.js'); await import('./library/winter2.js'); await import('./library/reaper.js'); await import('./library/rocket.js'); await import('./library/thumbs.js'); const { parseScript } = await import('./engine/script.js'); const { story, errors } = parseScript(fs.readFileSync(args[0], 'utf8')); if (errors.length) { console.error(errors.join('\n')); process.exit(1); } if (!/^[a-zA-Z0-9_-]{1,60}$/.test(args[1] || '')) { console.error('bad name'); process.exit(1); } const out = path.join(here, 'stories', args[1] + '.json'); if (fs.existsSync(out)) { console.error('already exists:', out); process.exit(1); } story.title = args[1]; fs.writeFileSync(out, JSON.stringify(story, null, 1)); console.log('->', out);
} else if (cmd === 'stills') {
  const f = args[0], ts = args.slice(1).map(Number), dir = path.join(here, 'out', nameOf(f), 'stills'); fs.mkdirSync(dir, { recursive: true });
  await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f), sizeOf(f)); const files = []; for (const t of ts) { await p.evaluate(n => window.setFrame(n), Math.round(t * 60)); const fp = path.join(dir, `t${t.toFixed(2).padStart(5, '0')}.png`); await p.screenshot({ path: fp }); files.push({ p: fp, l: t.toFixed(2) + 's' }); } sheet(files, path.join(dir, 'sheet.png'), Math.min(6, files.length), 300, sizeOf(f)[1] / sizeOf(f)[0]); console.log('stills ->', dir, '\nsheet  ->', path.join(dir, 'sheet.png')); await b.close(); });
} else if (cmd === '_seg') {
  const [f, outp, f0, f1] = args; await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f), sizeOf(f)); const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-g', '60', '-r', '60', outp], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let n = +f0; n < +f1; n++) { await p.evaluate(n => window.setFrame(n), n); const buf = await p.screenshot({ type: 'jpeg', quality: 96 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if ((n - f0) % 120 === 0) console.log(`seg ${f0} frame ${n}/${f1}`); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); });
} else if (cmd === 'render') {
  const f = path.resolve(args[0]), nm = nameOf(f), dir = path.join(here, 'out', nm), N = Math.max(1, Math.min(os.cpus().length, +(process.env.JOBS || 4))); fs.mkdirSync(path.join(dir, 'seg'), { recursive: true });
  let nf; await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f), sizeOf(f)); nf = await p.evaluate(() => window.NFRAMES); await b.close(); });
  // short chunks, a fresh browser each (memory cannot pile up), spread over the film so a heavy scene never runs in every worker at once; a chunk that dies is retried once
  const per = Math.min(Math.ceil(nf / N), +(process.env.CHUNK || (nf > 3600 ? 75 : 1e9))), list = []; for (let i = 0; i * per < nf; i++) list.push([i, i * per, Math.min(nf, (i + 1) * per), path.join(dir, 'seg', `s${String(i).padStart(3, '0')}.mp4`)]);
  const stride = Math.ceil(list.length / N), todo = [...list].sort((p, q) => p[0] % stride - q[0] % stride || p[0] - q[0]), done = list.map(l => [1, l[3]]); console.log(`${nm}: ${nf} frames (${(nf / 60).toFixed(1)}s) in ${list.length} chunks, ${N} workers`); let fin = 0;
  const seg = l => new Promise(res => { const c = spawn('node', [self, '_seg', f, l[3], String(l[1]), String(l[2])], { stdio: list.length > N ? ['ignore', 'ignore', 'inherit'] : 'inherit' }); c.on('close', code => res(code ?? 1)); });
  await Promise.all(Array.from({ length: N }, async () => { for (let l; (l = todo.shift());) { if (process.env.RESUME && fs.existsSync(l[3] + '.ok')) { done[l[0]][0] = 0; fin++; continue; } let c = await seg(l); if (c) c = await seg(l); done[l[0]][0] = c; if (!c && list.length > N) fs.writeFileSync(l[3] + '.ok', ''); console.log(`chunk ${l[0]} ${c ? 'FAILED' : 'ok'}  ${++fin}/${list.length}`); } }));
  if (done.some(d => d[0])) { console.error('a segment failed'); process.exit(3); }
  fs.writeFileSync(path.join(dir, 'seg', 'list.txt'), done.map(d => `file '${d[1]}'`).join('\n')); const dim = sizeOf(f).join('x'), mp4 = path.join(dir, `${nm}_${dim}_60fps.mp4`);
  const cc = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'seg', 'list.txt'), '-an', '-c:v', 'copy', mp4]); if (cc.status) { console.error(String(cc.stderr)); process.exit(4); }
  const pr = JSON.parse(String(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,pix_fmt,nb_frames:format=duration', '-of', 'json', mp4]).stdout)); console.log('ffprobe:', JSON.stringify({ ...pr.streams[0], duration: pr.format.duration }));
  const qa = path.join(dir, 'qa_sheet.png'); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', `fps=${Math.min(1, 20 / (nf / 60))},scale=216:-1,tile=10x2`, '-frames:v', '1', qa]);
  fs.writeFileSync(path.join(dir, 'README.txt'), `${nm}\n\nVideo : ${path.basename(mp4)} (${dim}, 60 fps, H.264 yuv420p, CRF 18, silent)\nStory : ${path.basename(f)} (re-render: node studio/cli.mjs render ${path.basename(f)})\nQA    : qa_sheet.png (20 evenly spaced frames of the final file). Frame-by-frame foot/hand QA NOT performed.\nEngine: Stickman Studio — locked character body, 2D canvas.\n`);
  fs.copyFileSync(f, path.join(dir, path.basename(f))); const zip = path.join(dir, nm + '_package.zip'); { const fl = [mp4, qa, path.join(dir, 'README.txt'), f]; const z = spawnSync('zip', ['-j', '-q', zip, ...fl]); if (z.error || z.status) spawnSync('tar', ['-a', '-c', '-f', zip, ...fl.flatMap(x => ['-C', path.dirname(x), path.basename(x)])]); } console.log('MP4 :', mp4, '\nQA  :', qa, '\nZIP :', zip);
} else if (cmd === 'gallery') {
  // gallery [decors|looks|acts|objects|mg|props]   (no argument = everything)
  const { LOOKS } = await import('./library/characters.js'), { DECORS } = await import('./library/decors.js'); await import('./library/decors2.js'); await import('./library/life.js'); await import('./library/race.js'); await import('./library/climb.js'); await import('./library/mom.js'); await import('./library/chains.js'); await import('./library/rescue.js'); await import('./library/squad.js'); await import('./library/winter1.js'); await import('./library/winter2.js'); await import('./library/reaper.js'); await import('./library/rocket.js'); await import('./library/thumbs.js'); const { PROPS } = await import('./library/props.js'), { OBJECTS } = await import('./library/objects.js'), { ACTS2 } = await import('./engine/acts.js'), { MG } = await import('./library/mg.js');
  const { sample } = await import('./library/samples.js'), dir = path.join(here, 'out', 'catalog'); fs.mkdirSync(dir, { recursive: true }); const want = args[0];
  const sets = { decors: Object.keys(DECORS).filter(k => !DECORS[k].special), looks: Object.keys(LOOKS), acts: Object.keys(ACTS2), objects: Object.keys(OBJECTS), mg: Object.keys(MG), props: Object.keys(PROPS).filter(k => PROPS[k].ar) };
  const seed = path.join(os.tmpdir(), 'studio_seed.json'); fs.writeFileSync(seed, JSON.stringify(sample('looks', 'hero_white').story));
  await withStory(seed, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(seed)); for (const [set, ids] of Object.entries(sets)) { if (want && want !== set) continue; const shots = []; for (const id of ids) { const { story, at } = sample(set, id); await p.evaluate(async ([s, t]) => { await window.loadStory(s); window.setFrame(Math.round(t * 60)); }, [story, at]); const o = path.join(dir, `${set}_${id}.png`); await p.screenshot({ path: o }); shots.push({ p: o, l: id }); } sheet(shots, path.join(dir, set + '.png'), 9, 200); console.log(set, ids.length, '->', path.join(dir, set + '.png')); } await b.close(); });
} else if (cmd === 'serve') {
  // Local web app:  node studio/cli.mjs serve [port]   ->  http://localhost:4173/app.html
  const port = +(args[0] || process.env.PORT || 4173), storiesDir = path.join(here, 'stories'), jobs = {}; fs.mkdirSync(storiesDir, { recursive: true });
  const okName = n => /^[a-zA-Z0-9_-]{1,60}$/.test(n), send = (r, code, obj) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(JSON.stringify(obj)); };
  const body = q => new Promise(res => { let d = ''; q.on('data', c => { d += c; if (d.length > 2e6) q.destroy(); }); q.on('end', () => res(d)); });
  http.createServer(async (q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), m = u.match(/^\/api\/(stories|story|render)(?:\/([^/]*))?$/);
    try {
      if (m) {
        const [, kind, nm] = m;
        if (kind === 'stories') return send(r, 200, fs.readdirSync(storiesDir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)));
        if (!okName(nm || '')) return send(r, 400, { error: 'bad name' });
        const sf = path.join(storiesDir, nm + '.json');
        if (kind === 'story' && q.method === 'GET') return fs.existsSync(sf) ? (r.writeHead(200, { 'content-type': 'application/json' }), r.end(fs.readFileSync(sf))) : send(r, 404, { error: 'not found' });
        if (kind === 'story' && q.method === 'POST') { const j = JSON.parse(await body(q)); if (!Array.isArray(j.scenes)) return send(r, 400, { error: 'no scenes' }); fs.writeFileSync(sf, JSON.stringify(j, null, 1)); return send(r, 200, { ok: true }); }
        if (kind === 'render' && q.method === 'POST') { if (!fs.existsSync(sf)) return send(r, 404, { error: 'save first' }); if (jobs[nm]?.state === 'running') return send(r, 409, { error: 'already running' }); const log = []; const c = spawn('node', [self, 'render', sf]); jobs[nm] = { state: 'running', log }; c.stdout.on('data', d => log.push(String(d))); c.stderr.on('data', d => log.push(String(d))); c.on('close', code => { jobs[nm].state = code ? 'failed' : 'done'; }); return send(r, 200, { ok: true }); }
        if (kind === 'render' && q.method === 'GET') { const j = jobs[nm] || { state: 'idle', log: [] }, dir = path.join(here, 'out', nm), dim = sizeOf(path.join(storiesDir, nm + '.json')).join('x'), mp4 = path.join(dir, `${nm}_${dim}_60fps.mp4`); const last = j.log.join('').split('\n').filter(Boolean).slice(-4); const frac = (() => { const t = j.log.join('').match(/seg (\d+) frame (\d+)\/(\d+)/g); return t ? t.length : 0; })(); return send(r, 200, { state: j.state, tail: last, ticks: frac, mp4: j.state === 'done' && fs.existsSync(mp4) ? `/out/${nm}/${nm}_${dim}_60fps.mp4` : null, zip: j.state === 'done' ? `/out/${nm}/${nm}_package.zip` : null }); }
        return send(r, 405, { error: 'method' });
      }
      const f = u.startsWith('/assets/') ? path.join(assets, u.slice(8)) : path.join(here, u === '/' ? 'app.html' : u); if (!path.resolve(f).startsWith(path.resolve(here)) && !path.resolve(f).startsWith(path.resolve(assets))) { r.writeHead(403); return r.end(); }
      fs.stat(f, (e, st) => { if (e || !st.isFile()) { r.writeHead(404); return r.end(); } const range = q.headers.range; if (range && /\.mp4$/.test(f)) { const [a, b] = range.replace('bytes=', '').split('-'), s0 = +a, e0 = b ? +b : st.size - 1; r.writeHead(206, { 'content-type': 'video/mp4', 'content-range': `bytes ${s0}-${e0}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': e0 - s0 + 1 }); return fs.createReadStream(f, { start: s0, end: e0 }).pipe(r); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || (f.endsWith('.mp4') ? 'video/mp4' : f.endsWith('.zip') ? 'application/zip' : 'application/octet-stream') }); fs.createReadStream(f).pipe(r); });
    } catch (e) { send(r, 500, { error: String(e.message || e) }); }
  }).listen(port, () => console.log(`Stickman Studio app: http://localhost:${port}/app.html`));
  await new Promise(() => {});
} else console.log(fs.readFileSync(self, 'utf8').split('\n').slice(1, 9).join('\n'));
