// Usage: node render.mjs test OUT_DIR t1 t2 ...   |   node render.mjs video OUT.mp4 [startFrame endFrame]
import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
const root = path.dirname(new URL(import.meta.url).pathname);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.mjs': 'text/javascript' };
const server = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); });
await new Promise(r => server.listen(0, r)); const port = server.address().port;
async function open() {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('PAGEERR', e.message, (e.stack||'').split('\n').slice(0,4).join(' | '))); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await p.goto(`http://localhost:${port}/web/${process.env.PAGE||'index.html'}`); await p.waitForFunction('window.READY === true', null, { timeout: 120000 });
  await p.evaluate(() => document.fonts.ready); return [b, p];
}
const mode = process.argv[2];
if (mode === 'json') { const [b, p] = await open(); console.log(JSON.stringify(await p.evaluate(() => window.EVENTS))); await b.close(); }
else if (mode === 'test') {
  const [b, p] = await open(); fs.mkdirSync(process.argv[3], { recursive: true });
  for (const ts of process.argv.slice(4)) {
    const n = Math.round(parseFloat(ts)*60); const t0 = Date.now();
    await p.evaluate((n) => window.setFrame(n), n);
    await p.screenshot({ path: path.join(process.argv[3], `t${parseFloat(ts).toFixed(2).padStart(5, '0')}.png`) });
    console.log('frame', n, (Date.now()-t0)+'ms');
  }
  await b.close();
} else if (mode === 'video') {
  const out = process.argv[3]; const [b, p] = await open(); const N = await p.evaluate(() => window.NFRAMES);
  const f0 = +(process.argv[4] ?? 0), f1 = +(process.argv[5] ?? N);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-g', '60', '-r', '60', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let n = f0; n < f1; n++) {
    await p.evaluate((n) => window.setFrame(n), n);
    const buf = await p.screenshot({ type: 'jpeg', quality: 96 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((n-f0) % 60 === 0) console.log('seg', f0, 'frame', n, ((Date.now()-t0)/1000/(n-f0+1)).toFixed(2)+'s/frame');
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close();
}
server.close();
