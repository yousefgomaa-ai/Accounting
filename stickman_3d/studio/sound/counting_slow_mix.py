"""Sound track of Counting Slow: own piano / strings / effects, synthesised here; voices from counting_slow_voices.py.
usage: python3 counting_slow_mix.py <voices folder> out.wav [stem]      stem = voice | music | fx"""
import os, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 29.9; N = int(SR * (DUR + 4)); R = np.random.default_rng(11); V, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]; ONLY = sys.argv[3] if len(sys.argv) > 3 else ''
bus = {k: np.zeros((2, N)) for k in ('vox', 'mus', 'fx', 'hall', 'room')}; T = lambda d: np.arange(int(SR * d)) / SR; noise = lambda d: R.standard_normal(int(SR * d)); norm = lambda x: x / (abs(x).max() + 1e-9); tau = 2 * np.pi
def bp(x, lo=None, hi=None, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos') if lo and hi else butter(o, lo or hi, 'high' if lo else 'low', fs=SR, output='sos'), x)
def put(b, x, t, v=1, pan=0, hall=0, room=0):
    i = int(t * SR); x = x[max(0, -i):]; i = max(0, i); n = min(len(x), N - i); s = x[:n] * v; a = (pan + 1) * np.pi / 4; L, Q = s * np.cos(a) * 1.41, s * np.sin(a) * 1.41
    for k, w in ((b, 1), ('hall', hall), ('room', room)):
        if w: bus[k][0, i:i + n] += L * w; bus[k][1, i:i + n] += Q * w
def fade(x, a=.02, b=.05): x = x.copy(); na, nb = max(1, int(a * SR)), max(1, int(b * SR)); x[:na] *= np.sin(np.linspace(0, np.pi / 2, na)) ** 2; x[-nb:] *= np.sin(np.linspace(np.pi / 2, 0, nb)) ** 2; return x
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
# scene starts
C = dict(zip('shadow loom ask turn one seven rain peek groom dad grave autumn bloomed bed86 look found hand tear rest away end'.split(), np.cumsum([0, 1.3, 1.3, 2.25, 1.35, 1.75, 1.4, 1.6, .8, 1.2, 1.2, 1.8, 1.7, .7, 2.7, 1.3, 1.55, 1.95, .75, .8, 2.5])))
# ---- voices ----
def voice(n, t, v, pan=0, hall=.12, room=.1): f = V + n + '.wav'; x = wavfile.read(f)[1] / 32768.; x = bp(x, 70); x = x * np.interp(np.arange(len(x)) / len(x), [0, .4, .6, 1], [1, 1, 2.6, 2.6]) if n == 'found' else x; r = np.sqrt((x[abs(x) > .05] ** 2).mean()); x = np.tanh(x / r * .16 * 1.6) / 1.6; put('vox', x, t, v, pan, hall, room); return t + len(x) / SR
LINES = [('hide', C['ask'] + .08, .95), ('count', C['ask'] + 1.05, .95), ('n1', C['one'] + .1, 1.1), ('n7', C['seven'] + .12, 1), ('n17', C['rain'] + .12, 1.05), ('n28', C['groom'] + .08, 1), ('n31', C['dad'] + .1, 1), ('n54', C['grave'] + .15, 1.0), ('n70', C['autumn'] + .15, 1), ('n86', C['bed86'] + .1, .95), ('half', C['bed86'] + 1.3, .92), ('look', C['look'] + .28, .95), ('found', C['found'] + .55, 1.0), ('thank', C['hand'] + .3, 1.0)]
for n, t, v in LINES: d = n[0] == 'n' or n in ('half', 'found'); print(n, round(t, 2), '->', round(voice(n, t, v, -.12 if d else .08, .16 if n == 'found' else .3 if d else .14, .12), 2))
# ---- instruments ----
def piano(m, d=3.2, v=1.):          # soft felt piano: stretched partials, dull hammer
    t = T(d); f = hz(m); x = sum(np.sin(tau * f * k * np.sqrt(1 + .0004 * k * k) * t * (1 + .0006 * q)) * np.exp(-t * (.75 + .42 * k) * (f / 262) ** .35) * np.exp(-k * (.62 + f / 1500)) for k in range(1, 9) for q in (-1, 1)); return fade(norm(x) + .035 * bp(noise(d), 250, 1400) * np.exp(-t * 70), .004, .5) * v
def bow(notes, vib=1, bright=1, air=.05):   # one legato string line: [(midi, seconds)], glides between notes
    d = sum(q for _, q in notes); n = int(SR * d); f = np.concatenate([np.full(int(SR * q), hz(m)) for m, q in notes]); f = np.pad(f, (0, max(0, n - len(f))), 'edge')[:n]; k = int(.09 * SR); f = np.convolve(np.pad(f, k, 'edge'), np.hanning(k) / np.hanning(k).sum(), 'same')[k:-k][:n]; t = np.arange(n) / SR; out = 0
    for det, r in ((1, 5.1), (1.0035, 5.6), (.9968, 4.7), (1.0015, 5.3)): ph = tau * np.cumsum(f * det * (1 + .0035 * vib * np.clip(t * 1.4, 0, 1) * np.sin(tau * r * t + r))) / SR; out = out + sum(np.sin(ph * h + h * r) / h ** 1.25 * np.exp(-h * .13 / bright) for h in range(1, 13))
    out = norm(out); e = np.ones(n); p = 0
    for _, q in notes: u = (t - p) / q; e *= np.where((u >= 0) & (u < 1), .72 + .28 * np.sin(np.pi * np.clip(u, 0, 1)), 1); p += q
    return fade(bp(out * e + air * bp(noise(d), 1200, 5000)[:n] * e, None, 3600 * bright), min(.5, d * .3), min(.7, d * .35))
def pad(ms, t0, t1, v, br=.55, a=.6, b=.9):
    for i, m in enumerate(ms): x = bow([(m, t1 - t0 + b)], .7, br, .03); put('mus', fade(x, a, b), t0, v / len(ms) ** .5, (-.6, .6, -.25, .3)[i % 4], .5)
# 1 the shadow: low dark swell, nothing sweet yet
t = T(3.4); put('mus', fade(norm(np.sin(tau * 41.2 * t) + .6 * np.sin(tau * 43.65 * t) + .35 * np.sin(tau * 82 * t + np.sin(t * 3))), .5, 1.1), 0, .42, 0, .3)
pad([40, 47, 52, 53], 0, 2.5, .2, .4, .5, .7); t = T(1.7); put('fx', fade(bp(noise(1.7), 90, 520) * np.sin(np.pi * np.clip(t / 1.7, 0, 1)) ** 2, .1, .3), 0, .3, .3, .4)
for q, v in ((1.3, .5), (2.05, .3)): t = T(1.4); put('fx', norm(np.sin(tau * np.cumsum(34 + 48 * np.exp(-t * 9)) / SR) * np.exp(-t * 3.6)), q, v, 0, .35)
# 2 the promise: D major, bare piano, then the string tune (own melody) grows with the years
chords = [(C['ask'], [50, 57, 62, 66]), (C['ask'] + 1.15, [47, 54, 59, 66]), (C['turn'], [43, 50, 59, 62]), (C['one'], [50, 57, 62, 66]), (C['seven'], [55, 59, 62, 66]), (C['rain'], [47, 54, 59, 62]), (C['peek'], [52, 55, 59, 66]), (C['groom'], [50, 57, 62, 69]), (C['dad'], [54, 57, 61, 66]), (C['grave'], [47, 54, 59, 62]), (C['grave'] + .95, [43, 50, 55, 59]), (C['autumn'], [50, 54, 57, 62]), (C['autumn'] + 1.0, [45, 52, 57, 61]), (C['bed86'], [47, 54, 62])]
for i, (q, ch) in enumerate(chords):
    e = chords[i + 1][0] if i + 1 < len(chords) else q + 1.6; g = .8 if q < C['one'] else 1.05 if q < C['grave'] else .95; put('mus', piano(ch[0] - (0 if ch[0] < 48 else 12), 3.4), q, .2 * g, -.2, .3); order = [1, 2, 3, 2, 1, 2]
    for j in range(6):
        s = q + .02 + (j + .5) * .3
        if s < e - .06: put('mus', piano(ch[order[j] % len(ch)] + (12 if j % 3 == 1 else 0), 2.6), s + R.uniform(-.012, .012), (.14 + .03 * R.random()) * g, -.25 + .12 * j, .35)
    if C['one'] <= q < C['bed86']: pad([ch[1], ch[2]], q, e, .11 if q < C['grave'] else .14, .6, .35, .5)
mel = [(74, .62), (73, .5), (69, .63), (71, .6), (74, .8), (78, .85), (76, .75), (74, .8), (73, .6), (76, .6), (81, .62), (78, .58), (74, .9), (71, .9), (69, .75), (74, .55), (73, 1.1)]; put('mus', bow(mel, 1.1, .95), C['one'] + .05, .15, .18, .55); put('mus', bow([(m - 12, q) for m, q in mel], .9, .7), C['one'] + .05, .09, -.3, .5)
# 3 the last count: almost nothing, single notes, the room and a slow heart
for q, m, v in ((C['bed86'] + .95, 66, .12), (C['bed86'] + 1.75, 64, .1), (C['look'] + .02, 62, .12), (C['look'] + .8, 69, .1)): put('mus', piano(m, 3.6), q, v, .1, .5)
for q in (C['bed86'] + .15, C['bed86'] + 1.2, C['bed86'] + 2.4, C['look'] + 1.15):
    for o, v in ((0, .28), (.24, .18)): t = T(.4); put('fx', norm(np.sin(tau * np.cumsum(42 + 30 * np.exp(-t * 26)) / SR) * np.exp(-t * 13)), q + o, v)
# 4 found you: everything opens, then thins into light
pad([38, 45, 50, 54], C['found'] + .05, C['hand'] - .1, .24, .7, .9, .9); pad([43, 50, 59, 62], C['hand'], C['tear'], .2, .7, .5, .8); pad([45, 52, 57, 61], C['tear'], C['away'], .17, .7, .4, .8); pad([50, 57, 62, 66, 69], C['away'], DUR - .5, .24, .75, .6, 1.0)
mel2 = [(66, .75), (69, .8), (74, 1.1), (73, .85), (71, .75), (69, .8), (66, 1.0), (69, .6), (74, 2.2)]; put('mus', bow(mel2, 1.2, 1.0), C['found'] + .15, .17, .15, .6)
for q, m in ((C['found'] + .1, 50), (C['found'] + .4, 57), (C['found'] + .7, 62), (C['found'] + 1.0, 66), (C['hand'], 43), (C['hand'] + .4, 59), (C['hand'] + .9, 62), (C['hand'] + 1.4, 66), (C['tear'], 45), (C['tear'] + .4, 64), (C['rest'], 57), (C['rest'] + .4, 61), (C['away'], 38), (C['away'] + .3, 57), (C['away'] + .65, 62), (C['away'] + 1.0, 66), (C['away'] + 1.4, 69), (C['away'] + 1.9, 74), (C['away'] + 2.3, 78)): put('mus', piano(m, 3.8), q, .16, -.2 + (m - 50) / 60, .5)
# ---- effects ----
def amb(x, a, b, v, pan=0, h=0): put('fx', fade(norm(x), .12, .22), a, v, pan, h)
def cloth(d=.4, c=.4): t = T(d); return norm(bp(noise(d), 500, 3200) * np.exp(-((t - c * d) / (.2 * d)) ** 2) * (1 + .5 * np.sin(t * 90)))
def step(lo=250, hi=1500): t = T(.14); return norm(bp(noise(.14), lo, hi) * np.exp(-t * 45) + .6 * np.sin(tau * 85 * t) * np.exp(-t * 40))
def bird(f): d = .32; t = T(d); return fade(np.sin(tau * np.cumsum(f * (1 + .16 * np.sin(tau * 11 * t + 1))) / SR) * np.sin(np.pi * t / d) ** 2, .02, .05)
put('fx', cloth(.5), .15, .1, .4, .3); put('fx', cloth(.6), 1.35, .12, .4, .3); put('fx', cloth(.35), C['ask'] + .55, .07); put('fx', cloth(.45), C['turn'] + .8, .15, 0, .2); put('fx', cloth(.3), C['one'] + .1, .1, .2)
for i in range(7): put('fx', step(), C['one'] + .45 + i * .15, .13 * (1 - i * .09), .2 + i * .08, .15)
t = T(.6); put('fx', fade(norm(np.sin(tau * np.cumsum(420 + 120 * np.sin(t * 9) + 60 * np.sin(t * 31)) / SR) * bp(noise(.6), None, 60)), .05, .2), C['one'] + .75, .035, .6, .3)
d = C['rain'] - C['seven']; amb(bp(noise(d + .3), 300, 1600), C['seven'] - .05, 0, .022)
for i, q in enumerate((.1, .42, .7, 1.05, 1.25)): put('fx', bird(3100 + 420 * (i % 3)), C['seven'] + q, .035, (-1) ** i * .6, .25)
for i, q in enumerate((.02, .4, .75)): x = wavfile.read(V + f'laugh{i}.wav')[1] / 32768.; put('fx', bp(x, 350), C['seven'] + q, .11, .15 + .25 * i, .35)
for i in range(11): put('fx', step(400, 2200), C['seven'] + .08 + i * .12, .035, R.uniform(0, .8))
d = C['groom'] - C['rain']; x = bp(noise(d + .3), 900, 9000) * (1 + .15 * np.sin(T(d + .3) * 3)) + .8 * bp(noise(d + .3), 200, 900)
for _ in range(120): i = int(R.random() * (len(x) - 1500)); x[i:i + 1200] += R.uniform(1, 3.5) * np.sin(tau * R.uniform(900, 2600) * T(.025)) * np.exp(-T(.025) * 260)
amb(x, C['rain'] - .08, 0, .085); t = T(2.2); put('fx', fade(bp(noise(2.2), 35, 170) * np.exp(-((t - .5) / .5) ** 2), .1, .5) * 3, C['rain'], .12, -.4, .4); put('fx', cloth(.25), C['peek'] + .15, .1); put('fx', cloth(.18), C['peek'] + .58, .12)
for i in range(9): put('fx', norm(np.sin(tau * hz(86 + [0, 2, 5, 7, 9][i % 5]) * T(.9)) * np.exp(-T(.9) * 6)), C['groom'] + .05 + i * .12, .022, R.uniform(-.7, .7), .6)
for i, m in enumerate((86, 90, 93, 90, 88)): t = T(1.1); put('fx', norm((np.sin(tau * hz(m) * t) + .4 * np.sin(tau * hz(m) * 4.02 * t) * np.exp(-t * 18)) * np.exp(-t * 4.5)), C['dad'] + .1 + i * .22, .05, .3, .4)
def wind(d, s=0): t = T(d); g = .6 + .4 * np.sin(t * 1.3 + s); return bp(noise(d), 220, 700) * g + .5 * bp(noise(d), 700, 1500) * g ** 2
amb(wind(2.1), C['grave'] - .1, 0, .1, -.2, .2); put('fx', cloth(.6), C['grave'] + .4, .12, -.1, .2)
for q in (1.12, 1.5): put('fx', step(180, 900), C['grave'] + q, .09, .1)
amb(wind(2.6, 2), C['autumn'] - .1, 0, .06, .2); 
for i in range(9): put('fx', norm(bp(noise(.12), 2200, 8000) * (R.random(int(SR * .12)) > .85) * np.exp(-T(.12) * 25)), C['autumn'] + .1 + i * .26, .035, R.uniform(-.7, .7))
put('fx', cloth(.5), C['autumn'] + .3, .12); put('fx', cloth(.3), C['autumn'] + 1.0, .08)
amb(bp(noise(3.9), 80, 380), C['bed86'], 0, .022)
for q in (C['bed86'] + 1.62, C['found'] + 1.02, C['tear'] + .35): t = T(.8); put('fx', norm(np.sin(tau * np.cumsum(1250 + 500 * np.exp(-t * 40)) / SR) * np.exp(-t * 13)), q, .07, .1, .6)
put('fx', cloth(.6), C['found'] + .1, .14, 0, .2); put('fx', cloth(.3), C['hand'] + .4, .07); amb(bp(noise(3.6), 1500, 7000) * np.sin(np.pi * T(3.6) / 3.6), C['rest'] + .3, 0, .018, 0, .5)
for i in range(5): put('fx', step(200, 800), C['away'] + .3 + i * .42, .035 * (1 - i * .15), .1, .4)
# ---- rooms, ducking, master ----
def ir(d, hi, seed): r = np.random.default_rng(seed); n = int(SR * d); e = np.exp(-6.9 * np.arange(n) / n); x = np.stack([bp(r.standard_normal(n), 180, hi) * e for _ in range(2)]); x[:, :int(.018 * SR)] *= .1; return x / np.sqrt((x ** 2).sum(1, keepdims=True))
hall, room = ir(2.8, 5200, 1), ir(.5, 6500, 2); rv = lambda b, h, g: np.stack([fftconvolve(bus[b][c], h[c])[:N] for c in (0, 1)]) * g
env = np.convolve(abs(bus['vox']).max(0), np.hanning(9600) / 4800, 'same'); duck = 1 - .5 * np.clip(env / .09, 0, 1); q = np.arange(N) / SR - C['found']; duck *= 1 - .45 * np.clip((q - .45) / .15, 0, 1) * np.clip((1.75 - q) / .35, 0, 1)
parts = {'voice': bus['vox'] * 2.0, 'music': bus['mus'] * duck, 'fx': bus['fx'] * (1 - .3 * (1 - duck)), 'verb': rv('hall', hall, .75) + rv('room', room, .5)}
mix = parts[ONLY] if ONLY else sum(parts.values()); m = mix[:, :int(SR * DUR)]; m[:, -int(.9 * SR):] *= np.cos(np.linspace(0, np.pi / 2, int(.9 * SR))) ** 1.2; m = m / abs(m).max(); m = np.tanh(m * 1.05) / np.tanh(1.05) * .9
wavfile.write(OUT, SR, (m.T * 32767).astype(np.int16))
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
if not ONLY:
    for n, q, _ in LINES: a, b = int(q * SR), int((q + .8) * SR); print(n, f"voice {db(parts['voice'][:, a:b]):.1f}  bed {db((parts['music'] + parts['fx'] + parts['verb'])[:, a:b]):.1f}")
