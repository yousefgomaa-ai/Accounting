// Render the story to a real MP4 inside the browser (WebCodecs, H.264). No server needed.
import { createRenderer, drawHandle } from './runtime.js';
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
export async function pickCodec(size = [1080, 1920]) {
  if (!('VideoEncoder' in self)) return null; const base = { width: size[0], height: size[1], framerate: 60, bitrate: 14e6 };
  for (const [codec, mux] of [['avc1.64002A', 'avc'], ['avc1.4D402A', 'avc'], ['avc1.42E02A', 'avc'], ['avc1.640033', 'avc'], ['vp09.00.51.08', 'vp9']]) { const c = { ...base, codec, ...(mux === 'avc' ? { avc: { format: 'avc' } } : {}) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, mux }; } catch { /* next */ } } return null;
}
export async function pickAudio() {
  if (!('AudioEncoder' in self)) return null; for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) return { c, mux }; } catch { /* next */ } } return null;
}
// audio: a stereo 48 kHz AudioBuffer, or nothing for a silent video
export async function exportMP4(story, { onProgress = () => { }, signal, blur, audio } = {}) {
  const size = story.size || [1080, 1920], k = await pickCodec(size); if (!k) throw new Error('no-encoder'); const cv = document.createElement('canvas'); cv.width = size[0]; cv.height = size[1]; const st = JSON.parse(JSON.stringify(story)); if (blur) { st.motionBlur = blur; st.scenes.forEach(s => delete s.blur); } st.fps = 60;
  const A = audio ? await pickAudio() : null; if (audio && !A) throw new Error('no-audio-encoder'); const R = createRenderer(st, cv), ctx = cv.getContext('2d'), target = new ArrayBufferTarget(), mux = new Muxer({ target, fastStart: 'in-memory', video: { codec: k.mux, width: size[0], height: size[1], frameRate: 60 }, ...(A ? { audio: { codec: A.mux, numberOfChannels: 2, sampleRate: 48000 } } : {}) }); let fail = null;
  const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => { fail = e; } }); enc.configure(k.c); const t0 = performance.now();
  try {
    if (A) { const ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: e => { fail = e; } }); ae.configure(A.c); const L = audio.getChannelData(0), Q = audio.getChannelData(1), N = Math.min(audio.length, Math.round(R.NFRAMES / 60 * 48000)); for (let i = 0; i < N; i += 4800) { const m = Math.min(4800, N - i), d = new Float32Array(m * 2); d.set(L.subarray(i, i + m)); d.set(Q.subarray(i, i + m), m); const q = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); ae.encode(q); q.close(); } await ae.flush(); ae.close(); if (fail) throw fail; }
    for (let n = 0; n < R.NFRAMES; n++) { if (signal?.aborted) throw new Error('aborted'); if (fail) throw fail; R.frame(n); drawHandle(ctx, story.handle || '@Two_PathsStories'); const f = new VideoFrame(cv, { timestamp: Math.round(n * 1e6 / 60), duration: Math.round(1e6 / 60) }); enc.encode(f, { keyFrame: n % 120 === 0 }); f.close(); if (n % 3 === 0 || enc.encodeQueueSize > 8) { do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 8 && !fail); const u = (n + 1) / R.NFRAMES; onProgress(u, (performance.now() - t0) / u * (1 - u) / 1000); } }
    await enc.flush(); if (fail) throw fail; mux.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), codec: k.mux, sound: A?.mux, frames: R.NFRAMES };
  } finally { if (enc.state !== 'closed') enc.close(); }
}
