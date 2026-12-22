#!/usr/bin/env node
// STICKMAN STUDIO CLI  –  node studio/cli.mjs <command> ...
//   catalog                      list decors / looks / props / fx / acts   (JSON with --json)
//   validate <story.json>        static + runtime check (loads every scene)
//   stills <story.json> t1 t2..  PNG stills + contact sheet in out/<name>/stills  (ALWAYS do this before rendering)
//   render <story.json>          full render (parallel), ffprobe verify, QA sheet, ZIP + README  -> out/<name>/
//   gallery                      render PNG thumbnails of every decor and look -> out/catalog/
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn, spawnSync } from 'child_process'; import os from 'os';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const here = path.dirname(new URL(import.meta.url).pathname), assets = path.join(here, '..', 'assets');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png' };
async function serve() {
  const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/assets/') ? path.join(assets, u.slice(8)) : path.join(here, u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
  await new Promise(r => s.listen(0, r)); return [s, s.address().port];
}
const [cmd, ...args] = process.argv.slice(2);
const nameOf = f => path.basename(f).replace(/\.json$/, '');
async function openPage(port, page, qs = '') {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }); const errs = [];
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
function sheet(files, out, cols, w = 270) { const py = `
from PIL import Image, ImageDraw
import sys, json
fs=json.loads(sys.argv[1]); out=sys.argv[2]; cols=int(sys.argv[3]); w=int(sys.argv[4]); h=int(w*16/9)
ims=[Image.open(f['p']).convert('RGB').resize((w,h)) for f in fs]; rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims):
    ImageDraw.Draw(im).text((8,44),fs[i]['l'],fill=(255,200,90)); s.paste(im,((i%cols)*w,(i//cols)*h))
s.save(out)`; const r = spawnSync('python3', ['-c', py, JSON.stringify(files), out, String(cols), String(w)]); if (r.status) console.error(String(r.stderr)); }

if (cmd === 'catalog') {
  const { LOOKS } = await import('./library/characters.js'), { DECORS } = await import('./library/decors.js'), { PROPS } = await import('./library/props.js'), { FX_INFO } = await import('./library/fx.js');
  const data = { looks: Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v.name])), decors: Object.fromEntries(Object.entries(DECORS).map(([k, v]) => [k, v.name + ' — ' + v.desc])), props: Object.fromEntries(Object.entries(PROPS).map(([k, v]) => [k, v.name + '  (' + v.args + ')'])), fx: FX_INFO, acts: { walk: 'to,speed|dur', run: 'to,speed|dur', jump: 'to,dur,h,flip', land: 'to,dur  (super-hero landing)', kneel: 'dur', crouch: 'dur', sit: 'dur', slip: 'dur', celebrate: 'dur', wave: 'dur', point: 'dur', think: 'dur', hold: 'dur', idle: 'dur' }, accessories: ['cape', 'crown', 'tophat', 'cap', 'glasses', 'scarf'] };
  if (args.includes('--json')) console.log(JSON.stringify(data, null, 1)); else for (const [k, v] of Object.entries(data)) { console.log('\n== ' + k.toUpperCase()); if (Array.isArray(v)) console.log('  ' + v.join(', ')); else for (const [a, b] of Object.entries(v)) console.log('  ' + a.padEnd(14) + b); }
} else if (cmd === 'validate') {
  const f = args[0]; JSON.parse(fs.readFileSync(f, 'utf8')); await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f)); const ev = await p.evaluate(() => ({ n: window.NFRAMES, e: window.EVENTS })); console.log('OK', nameOf(f), '|', ev.e.total + 's', '|', ev.n + ' frames |', ev.e.scenes.map(s => `${s.id}@${s.t0.toFixed(1)}`).join(' ')); if (ev.e.total < 35 || ev.e.total > 50) console.log('WARN: Master Prompt wants 35–50 s; this is ' + ev.e.total + ' s'); await b.close(); });
} else if (cmd === 'stills') {
  const f = args[0], ts = args.slice(1).map(Number), dir = path.join(here, 'out', nameOf(f), 'stills'); fs.mkdirSync(dir, { recursive: true });
  await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f)); const files = []; for (const t of ts) { await p.evaluate(n => window.setFrame(n), Math.round(t * 60)); const fp = path.join(dir, `t${t.toFixed(2).padStart(5, '0')}.png`); await p.screenshot({ path: fp }); files.push({ p: fp, l: t.toFixed(2) + 's' }); } sheet(files, path.join(dir, 'sheet.png'), Math.min(6, files.length), 300); console.log('stills ->', dir, '\nsheet  ->', path.join(dir, 'sheet.png')); await b.close(); });
} else if (cmd === '_seg') {
  const [f, outp, f0, f1] = args; await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f)); const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-g', '60', '-r', '60', outp], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let n = +f0; n < +f1; n++) { await p.evaluate(n => window.setFrame(n), n); const buf = await p.screenshot({ type: 'jpeg', quality: 96 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if ((n - f0) % 120 === 0) console.log(`seg ${f0} frame ${n}/${f1}`); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); });
} else if (cmd === 'render') {
  const f = path.resolve(args[0]), nm = nameOf(f), dir = path.join(here, 'out', nm), N = Math.max(1, Math.min(os.cpus().length, +(process.env.JOBS || 4))); fs.mkdirSync(path.join(dir, 'seg'), { recursive: true });
  let nf; await withStory(f, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(f)); nf = await p.evaluate(() => window.NFRAMES); await b.close(); });
  const per = Math.ceil(nf / N), jobs = []; console.log(`${nm}: ${nf} frames (${(nf / 60).toFixed(1)}s) in ${N} jobs`);
  for (let i = 0; i < N; i++) { const a = i * per, z = Math.min(nf, a + per); if (a >= z) break; const o = path.join(dir, 'seg', `s${i}.mp4`); jobs.push(new Promise(res => { const c = spawn('node', [new URL(import.meta.url).pathname, '_seg', f, o, String(a), String(z)], { stdio: 'inherit' }); c.on('close', code => res([code, o])); })); }
  const done = await Promise.all(jobs); if (done.some(d => d[0])) { console.error('a segment failed'); process.exit(3); }
  fs.writeFileSync(path.join(dir, 'seg', 'list.txt'), done.map(d => `file '${d[1]}'`).join('\n')); const mp4 = path.join(dir, nm + '_1080x1920_60fps.mp4');
  const cc = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'seg', 'list.txt'), '-an', '-c:v', 'copy', mp4]); if (cc.status) { console.error(String(cc.stderr)); process.exit(4); }
  const pr = JSON.parse(String(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,pix_fmt,nb_frames:format=duration', '-of', 'json', mp4]).stdout)); console.log('ffprobe:', JSON.stringify({ ...pr.streams[0], duration: pr.format.duration }));
  const qa = path.join(dir, 'qa_sheet.png'); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', `fps=${Math.min(1, 20 / (nf / 60))},scale=216:-1,tile=10x2`, '-frames:v', '1', qa]);
  fs.writeFileSync(path.join(dir, 'README.txt'), `${nm}\n\nVideo : ${path.basename(mp4)} (1080x1920, 60 fps, H.264 yuv420p, CRF 18, silent)\nStory : ${path.basename(f)} (re-render: node studio/cli.mjs render ${path.basename(f)})\nQA    : qa_sheet.png (20 evenly spaced frames of the final file). Frame-by-frame foot/hand QA NOT performed.\nEngine: Stickman Studio — locked character body, 2D canvas.\n`);
  fs.copyFileSync(f, path.join(dir, path.basename(f))); const zip = path.join(dir, nm + '_package.zip'); spawnSync('zip', ['-j', '-q', zip, mp4, qa, path.join(dir, 'README.txt'), f]); console.log('MP4 :', mp4, '\nQA  :', qa, '\nZIP :', zip);
} else if (cmd === 'gallery') {
  const { LOOKS } = await import('./library/characters.js'), { DECORS } = await import('./library/decors.js'); const dir = path.join(here, 'out', 'catalog'); fs.mkdirSync(dir, { recursive: true });
  const dec = Object.keys(DECORS), looks = Object.keys(LOOKS);
  const mini = (decor, look) => ({ title: 'cat', handle: '@Two_PathsStories', fadeOut: false, motionBlur: 1, characters: { h: { look } }, scenes: [{ id: 'a', duration: 2, decor, camera: { x: 0.4, y: 1.3, zoom: 330 }, props: decor === 'void_night' || decor === 'ice_mountain' ? [{ type: 'platform', x0: -3, x1: 3, y: 0 }] : [{ type: 'lamp', x: 1.8, y: 0 }], actors: [{ id: 'h', char: 'h', x: 0, steps: [{ act: 'idle', dur: 2 }] }] }] });
  const shots = []; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cat-'));
  for (const d of dec) { const fp = path.join(tmp, 'd_' + d + '.json'); fs.writeFileSync(fp, JSON.stringify(mini(d, 'hero_white'))); await withStory(fp, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(fp)); await p.evaluate(() => window.setFrame(20)); const o = path.join(dir, 'decor_' + d + '.png'); await p.screenshot({ path: o }); shots.push({ p: o, l: 'DECOR ' + d }); await b.close(); }); }
  for (const l of looks) { const fp = path.join(tmp, 'l_' + l + '.json'); fs.writeFileSync(fp, JSON.stringify(mini('void_night', l))); await withStory(fp, async port => { const [b, p] = await openPage(port, 'player.html', storyUrl(fp)); await p.evaluate(() => window.setFrame(20)); const o = path.join(dir, 'look_' + l + '.png'); await p.screenshot({ path: o }); shots.push({ p: o, l: 'LOOK ' + l }); await b.close(); }); }
  sheet(shots, path.join(dir, 'gallery.png'), 8, 240); console.log('gallery ->', path.join(dir, 'gallery.png'));
} else console.log(fs.readFileSync(new URL(import.meta.url).pathname, 'utf8').split('\n').slice(1, 9).join('\n'));
