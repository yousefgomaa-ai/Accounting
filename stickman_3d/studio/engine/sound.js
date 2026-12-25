// Sound track made by the browser itself: no files, no licences, no server. Optional (story.sound); without it the video stays silent.
//   story.sound = { music: 'epic', vol: 0.7, sfx: true, sfxVol: 0.8, fx: [{ t: 3.2, type: 'boom' }], off: 0 }     music 'file' = the user's own clip
import { HITS } from '../library/kits.js';
export const RATE = 48000;
export const MUSIC = {
  epic: { ar: 'حماسي ملحمي', bpm: 100, ch: [[45, 60, 64, 69], [41, 57, 60, 65], [48, 55, 60, 64], [43, 59, 62, 67]], drums: 1, arp: 1, lead: 0 },
  hope: { ar: 'أمل ونجاح', bpm: 92, ch: [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 57, 60, 65]], drums: 0.6, arp: 1, lead: 1 },
  sad: { ar: 'حزين هادي', bpm: 66, ch: [[45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]], drums: 0, arp: 0.7, lead: 1 },
  tense: { ar: 'توتر وتشويق', bpm: 84, ch: [[38, 50, 53, 57], [38, 50, 53, 58], [36, 48, 51, 55], [37, 49, 52, 55]], drums: 0.45, arp: 0.35, pulse: 1, lead: 0 },
  calm: { ar: 'هادي مريح', bpm: 72, ch: [[41, 57, 60, 64], [43, 59, 62, 65], [40, 55, 59, 64], [45, 57, 60, 67]], drums: 0.25, arp: 0.8, lead: 0 },
  beat: { ar: 'إيقاع سريع', bpm: 124, ch: [[45, 57, 60, 64], [48, 55, 60, 64], [43, 55, 59, 62], [41, 57, 60, 65]], drums: 1.2, arp: 0.9, pulse: 1, lead: 0 },
};
export const SFX = { pop: 'بوب', whoosh: 'هوا سريع', hit: 'خبطة', metal: 'خبطة معدن', boom: 'انفجار', riser: 'تصاعد', ding: 'جرس نجاح', tick: 'تكّة', heart: 'دقة قلب' };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
let nz = null; const noise = ac => { if (nz) return nz; nz = ac.createBuffer(1, RATE * 2, RATE); const d = nz.getChannelData(0); let s = 11; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } return nz; };
// one voice: oscillator or noise -> filter -> envelope [attack, hold, release]
function tone(ac, out, t, f, type, v, env, o = {}) { if (t < 0) return; const n = ac.createOscillator(), a = ac.createGain(), end = t + env[0] + env[1] + env[2]; n.type = type; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + (o.gl || end - t)); if (o.det) n.detune.value = o.det; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(v, t + env[0]); a.gain.setValueAtTime(v, t + env[0] + env[1]); a.gain.exponentialRampToValueAtTime(0.0001, end); let h = n; if (o.lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; h.connect(q); h = q; } h.connect(a); a.connect(out); n.start(t); n.stop(end + 0.02); }
function hiss(ac, out, t, v, env, type, f, to, Q = 0.8) { if (t < 0) return; const n = ac.createBufferSource(), a = ac.createGain(), q = ac.createBiquadFilter(), end = t + env[0] + env[1] + env[2]; n.buffer = noise(ac); n.loop = true; q.type = type; q.Q.value = Q; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, end); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(v, t + env[0]); a.gain.setValueAtTime(v, t + env[0] + env[1]); a.gain.exponentialRampToValueAtTime(0.0001, end); n.connect(q); q.connect(a); a.connect(out); n.start(t, (t * 0.37) % 1.5); n.stop(end + 0.02); }
export function playFx(ac, out, type, t, v = 1) {
  const T = (f, ty, g, e, o) => tone(ac, out, t, f, ty, g * v, e, o), N = (g, e, ty, f, to, Q) => hiss(ac, out, t, g * v, e, ty, f, to, Q);
  if (type === 'pop') { T(420, 'sine', 0.35, [0.004, 0.01, 0.09], { to: 880, gl: 0.06 }); } else if (type === 'whoosh') N(0.4, [0.12, 0.02, 0.22], 'bandpass', 500, 2600, 1.2);
  else if (type === 'hit') { T(150, 'sine', 0.8, [0.003, 0.02, 0.2], { to: 48, gl: 0.12 }); N(0.35, [0.002, 0.01, 0.08], 'lowpass', 1800); } else if (type === 'metal') { for (const [f, g, d] of [[1240, 0.16, 0.5], [2090, 0.12, 0.36], [3310, 0.08, 0.24], [540, 0.14, 0.18]]) T(f, 'triangle', g, [0.002, 0, d]); N(0.3, [0.001, 0.005, 0.05], 'highpass', 3000); }
  else if (type === 'boom') { T(95, 'sine', 1, [0.004, 0.08, 1.1], { to: 32, gl: 0.6 }); N(0.6, [0.004, 0.06, 0.9], 'lowpass', 2600, 160); N(0.2, [0.01, 0.05, 0.5], 'highpass', 4000); } else if (type === 'riser') { N(0.35, [1.0, 0.02, 0.06], 'bandpass', 300, 5200, 1.5); T(110, 'sawtooth', 0.1, [1.0, 0.02, 0.06], { to: 440, lp: 1800 }); }
  else if (type === 'ding') { T(1046, 'sine', 0.3, [0.003, 0.02, 0.7]); tone(ac, out, t + 0.09, 1568, 'sine', 0.26 * v, [0.003, 0.02, 0.9]); } else if (type === 'tick') N(0.4, [0.001, 0.004, 0.03], 'bandpass', 2600, 0, 4); else if (type === 'heart') { T(62, 'sine', 0.9, [0.01, 0.03, 0.14], { to: 42 }); tone(ac, out, t + 0.22, 56, 'sine', 0.65 * v, [0.01, 0.03, 0.16], { to: 40 }); }
}
function music(ac, out, M, dur) {
  const beat = 60 / M.bpm, bar = beat * 4, bars = Math.ceil(dur / bar) + 1;
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar, C = M.ch[b % M.ch.length], u = Math.min(1, t0 / Math.max(1, dur * 0.72)), E = 0.35 + 0.65 * u; if (t0 >= dur) break;
    for (const m of C.slice(1)) for (const d of [-7, 7]) tone(ac, out, t0, hz(m), 'sawtooth', 0.028 * (0.7 + 0.5 * u), [0.35, bar - 0.4, 0.7], { det: d, lp: 520 + 1100 * u });
    tone(ac, out, t0, hz(C[0] - 12), 'sine', 0.2 * E, [0.03, bar - 0.25, 0.3]); if (M.pulse) for (let i = 0; i < 8; i++) tone(ac, out, t0 + i * beat / 2, hz(C[0]), 'sawtooth', 0.085 * E, [0.005, 0.06, 0.12], { lp: 420 + 500 * u });
    if (M.arp) for (let i = 0; i < 8; i++) { const m = C[1 + [0, 1, 2, 1, 0, 2, 1, 2][i]] + 12; tone(ac, out, t0 + i * beat / 2, hz(m), 'triangle', 0.075 * M.arp * E, [0.004, 0.02, 0.5]); }
    if (M.lead && b > 0) { const L = [C[3] + 12, C[2] + 12]; L.forEach((m, i) => tone(ac, out, t0 + i * beat * 2, hz(m), 'sine', 0.075 * E, [0.03, beat * 1.3, 0.7])); }
    const D = M.drums * (u > 0.12 ? 1 : 0); if (D) for (let i = 0; i < 4; i++) { const t = t0 + i * beat; if (i % 2 === 0 || M.bpm > 110) tone(ac, out, t, 130, 'sine', 0.42 * D * E, [0.003, 0.02, 0.2], { to: 44, gl: 0.1 }); if (i % 2) hiss(ac, out, t, 0.16 * D * E, [0.002, 0.02, 0.14], 'bandpass', 1700, 0, 0.6); if (u > 0.4) for (const q of [0, 0.5]) hiss(ac, out, t + q * beat, 0.05 * D * E, [0.001, 0.005, 0.04], 'highpass', 7000); }
  }
}
// everything that deserves a sound, read from the compiled story
export function autoEvents(story, R, texts) {
  const E = []; R.scenes.forEach((s, i) => { const sc = story.scenes[i]; if (i && (sc.transition || 'dip') !== 'cut') E.push({ t: s.t0 - 0.12, type: 'whoosh', v: 0.7 }); for (const [h, type, v] of HITS[sc.decor] || []) { const t = s.t0 + h / R.speed; if (t < s.t1) E.push({ t, type, v: v ?? 0.8 }); } });
  for (const q of texts) E.push({ t: q.t, type: 'pop', v: 0.5 }); return E.filter(e => e.t >= 0 && e.t < R.total).sort((a, b) => a.t - b.t);
}
export const hasSound = s => !!(s && ((s.music && s.music !== 'none') || s.sfx || s.fx?.length));
export async function renderSound(snd, total, events, file) {
  const ac = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE), master = ac.createGain(), lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15; master.connect(lim); lim.connect(ac.destination); master.gain.setValueAtTime(1, Math.max(0, total - 0.7)); master.gain.linearRampToValueAtTime(0.0001, total);
  const mus = ac.createGain(); mus.gain.value = snd.vol ?? 0.7; mus.connect(master);
  if (snd.music === 'file' && file) { const n = ac.createBufferSource(); n.buffer = file; n.loop = file.duration - (snd.off || 0) < total; n.connect(mus); n.start(0, Math.min(snd.off || 0, Math.max(0, file.duration - 0.1))); } else if (MUSIC[snd.music]) music(ac, mus, MUSIC[snd.music], total);
  const fx = ac.createGain(); fx.gain.value = snd.sfxVol ?? 0.8; fx.connect(master); for (const e of [...(snd.sfx ? events : []), ...(snd.fx || [])]) if (SFX[e.type]) playFx(ac, fx, e.type, Math.max(0, e.t), e.v ?? 1);
  const b = await ac.startRendering(); let pk = 0; for (const c of [0, 1]) for (const v of b.getChannelData(c)) if (Math.abs(v) > pk) pk = Math.abs(v); if (pk > 0.9) for (const c of [0, 1]) { const d = b.getChannelData(c), k = 0.9 / pk; for (let i = 0; i < d.length; i++) d[i] *= k; } return b;   // never clips
}
export function toWav(b) { const n = b.length, v = new DataView(new ArrayBuffer(44 + n * 4)), s = (o, x) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))), L = b.getChannelData(0), Q = b.getChannelData(1); s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, Q[i])) * 32767, true); } return new Blob([v], { type: 'audio/wav' }); }
