// Render the story to a real MP4 inside the browser (WebCodecs, H.264). No server needed.
import { createRenderer, drawHandle } from './runtime.js';
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
export async function pickCodec() {
  if (!('VideoEncoder' in self)) return null; const base = { width: 1080, height: 1920, framerate: 60, bitrate: 14e6 };
  for (const [codec, mux] of [['avc1.64002A', 'avc'], ['avc1.4D402A', 'avc'], ['avc1.42E02A', 'avc'], ['avc1.640033', 'avc'], ['vp09.00.51.08', 'vp9']]) { const c = { ...base, codec, ...(mux === 'avc' ? { avc: { format: 'avc' } } : {}) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, mux }; } catch { /* next */ } } return null;
}
export async function exportMP4(story, { onProgress = () => { }, signal, blur } = {}) {
  const k = await pickCodec(); if (!k) throw new Error('no-encoder'); const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; const st = JSON.parse(JSON.stringify(story)); if (blur) { st.motionBlur = blur; st.scenes.forEach(s => delete s.blur); } st.fps = 60;
  const R = createRenderer(st, cv), ctx = cv.getContext('2d'), target = new ArrayBufferTarget(), mux = new Muxer({ target, fastStart: 'in-memory', video: { codec: k.mux, width: 1080, height: 1920, frameRate: 60 } }); let fail = null;
  const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => { fail = e; } }); enc.configure(k.c); const t0 = performance.now();
  try {
    for (let n = 0; n < R.NFRAMES; n++) { if (signal?.aborted) throw new Error('aborted'); if (fail) throw fail; R.frame(n); drawHandle(ctx, story.handle || '@Two_PathsStories'); const f = new VideoFrame(cv, { timestamp: Math.round(n * 1e6 / 60), duration: Math.round(1e6 / 60) }); enc.encode(f, { keyFrame: n % 120 === 0 }); f.close(); if (n % 3 === 0 || enc.encodeQueueSize > 8) { do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 8 && !fail); const u = (n + 1) / R.NFRAMES; onProgress(u, (performance.now() - t0) / u * (1 - u) / 1000); } }
    await enc.flush(); if (fail) throw fail; mux.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), codec: k.mux, frames: R.NFRAMES };
  } finally { if (enc.state !== 'closed') enc.close(); }
}
