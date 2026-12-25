"""Sound track of The White Ghost: every sound is synthesised here (no samples, no licences).
usage: python3 white_ghost_mix.py out.wav     shot times come from white_ghost_events.json (logged from the drawing code)"""
import json, os, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 48000; DUR = 147.85; N = int(SR * DUR) + SR * 3; R = np.random.default_rng(7)
fx, amb, mus, wet = (np.zeros((2, N)) for _ in range(4))
T = lambda d: np.arange(int(SR * d)) / SR
noise = lambda d: R.standard_normal(int(SR * d))
def bp(x, lo=None, hi=None, o=2):
    if lo and hi: return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
    return sosfilt(butter(o, lo or hi, 'high' if lo else 'low', fs=SR, output='sos'), x)
norm = lambda x: x / (np.abs(x).max() + 1e-9)
def put(bus, x, t, v=1.0, pan=0.0, rev=0.0):
    i = int(t * SR)
    if i < 0 or i >= N: return
    n = min(len(x), N - i); a = (pan + 1) * np.pi / 4; s = x[:n] * v
    bus[0, i:i + n] += s * np.cos(a) * 1.2; bus[1, i:i + n] += s * np.sin(a) * 1.2
    if rev: wet[0, i:i + n] += s * rev * np.cos(a); wet[1, i:i + n] += s * rev * np.sin(a)
def fade(x, a=0.02, b=0.05):
    x = x.copy(); na, nb = max(1, int(a * SR)), max(1, int(b * SR)); x[:na] *= np.linspace(0, 1, na); x[-nb:] *= np.linspace(1, 0, nb); return x
def sweep(f0, f1, d, k=1.0): t = T(d); f = f1 + (f0 - f1) * np.exp(-t * k); return np.sin(2 * np.pi * np.cumsum(f) / SR)

# ---- one-shots ----
def rifle(): t = T(0.7); return norm(1.1 * bp(noise(0.7), 900, 7000) * np.exp(-t * 55) + 0.8 * bp(noise(0.7), 180, 1600) * np.exp(-t * 16) * 1.5 + 0.9 * sweep(190, 55, 0.7, 30) * np.exp(-t * 17))
def auto(low=0): t = T(0.16); return fade(norm(bp(noise(0.16), 500 - low, 5200 - 5 * low) * np.exp(-t * 48) + 0.8 * sweep(170 - low / 5, 70, 0.16, 40) * np.exp(-t * 34)), 0.0005, 0.03)
def boom(d=2.6, f=95): t = T(d); return norm(1.4 * sweep(f, 26, d, 6) * np.exp(-t * 2.6) + 2.2 * bp(noise(d), None, 420) * np.exp(-t * 2.9) + 0.5 * bp(noise(d), 700, 5000) * np.exp(-t * 11) + 0.16 * bp(noise(d), 1500, 6000) * np.exp(-((t - 0.5) / 0.35) ** 2))
def cannon(): t = T(2.0); return norm(1.5 * sweep(140, 32, 2.0, 11) * np.exp(-t * 4) + 1.6 * bp(noise(2.0), 60, 900) * np.exp(-t * 6) + 0.9 * bp(noise(2.0), 1200, 8000) * np.exp(-t * 38))
def clang(fs, d=1.2, k=5): t = T(d); return norm(sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * k * (1 + 0.35 * i)) / (1 + 0.4 * i) for i, f in enumerate(fs)) + 0.5 * bp(noise(d), 2500, 9000) * np.exp(-t * 90))
def click(f=2600): t = T(0.06); return norm(bp(noise(0.06), f * 0.6, min(f * 1.8, 20000)) * np.exp(-t * 110) + 0.4 * np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t * 90))
def whizz(): d = 0.32; t = T(d); return norm(bp(noise(d), 2200, 5200) * np.exp(-((t - 0.13) / 0.05) ** 2) + 0.4 * sweep(3600, 1500, d, 7) * np.exp(-((t - 0.14) / 0.06) ** 2))
def crunch(d=0.17): t = T(d); return norm(bp(bp(noise(d), 900, 6500) * (R.random(len(t)) > 0.6), None, 5200) * np.exp(-((t - 0.05) / 0.045) ** 2) + 0.5 * bp(noise(d), 150, 700) * np.exp(-((t - 0.03) / 0.03) ** 2))
def thud(): t = T(0.4); return norm(sweep(120, 45, 0.4, 20) * np.exp(-t * 13) + bp(noise(0.4), 200, 1800) * np.exp(-t * 22))
def swish(d=0.4, lo=700, hi=5000, c=0.4): t = T(d); return norm(bp(noise(d), lo, hi) * np.exp(-((t - c * d) / (0.22 * d)) ** 2))
def glass(d=1.3):
    t = T(d); x = bp(noise(d), 3500, 14000) * np.exp(-t * 26)
    for _ in range(26):
        a = 0.45 * R.random() ** 2; f = R.uniform(2800, 9500); q = np.clip(t - a, 0, None); x += 0.22 * np.sin(2 * np.pi * f * q) * np.exp(-q * R.uniform(18, 45)) * (t >= a)
    return norm(x)
def bolt_action(): x = np.zeros(int(SR * 0.62)); [x.__setitem__(slice(int(a * SR), int(a * SR) + int(.06 * SR)), x[int(a * SR):int(a * SR) + int(.06 * SR)] + v * click(f)) for a, f, v in ((0, 2400, .8), (.13, 1700, .7), (.36, 2100, .9), (.48, 3000, 1))]; return x

# ---- loops ----
def loop(t0, t1, x, v, pan=0, bus=None, a=0.15, b=0.2): put(fx if bus is None else bus, fade(x, a, b), t0, v, pan)
def engine(d, f=24, heavy=1): t = T(d); w = f * (1 + 0.03 * np.sin(t * 5)); ph = 2 * np.pi * np.cumsum(w) / SR; s = sum(np.sin(ph * k + k * k) / k for k in range(1, 12)); s *= 0.7 + 0.3 * np.sin(ph * 0.5); return norm(bp(s, None, 320) + 0.7 * bp(noise(d), 60, 260) * (0.6 + 0.4 * np.sin(ph)) + 0.22 * heavy * bp(noise(d), 900, 3600) * np.clip(np.sin(2 * np.pi * 9 * t), 0, 1) ** 6)
def fire(d):
    t = T(d); x = 0.5 * bp(noise(d), 90, 700) * (0.8 + 0.2 * np.sin(t * 9)); 
    for _ in range(int(d * 14)):
        i = int(R.random() * (len(x) - 900)); x[i:i + 800] += R.uniform(0.3, 1.6) * R.standard_normal(800) * np.exp(-np.arange(800) / 90)
    return norm(bp(x, None, 6500)) 
def wind(d, seed=0): t = T(d); g = 0.55 + 0.25 * np.sin(t * 0.5 + seed) + 0.2 * np.sin(t * 1.23 + 2 * seed); x = bp(noise(d), 180, 750); y = bp(noise(d), 700, 1500); return norm(x * g + 0.55 * y * g ** 3)

# ---- the scenes ----
S = dict(zip('convoy truck ridge lead bail ambush turret gun retreat trench advance mortar field fall vow sled hit answer dodge ski jump raid log bottle throw cap dark camp nightaim campfall ghost dawn hunter decoy stalk scope ping irons still bullet lens case end'.split(), [0, 4, 9, 13.2, 16.9, 20.8, 24.1, 27.5, 30.1, 33.8, 38.2, 41.5, 45.2, 49.2, 56.8, 60.5, 63.9, 67.2, 70.3, 72.5, 75.5, 78.9, 81.5, 84.5, 87.1, 90.1, 93.2, 96, 99, 102.3, 105.3, 107.9, 110.7, 114.4, 119.6, 122.2, 126.6, 128.8, 131.8, 133.6, 136.2, 138.1, 140.2]))
for q, bus in ((1, 0), (4, 1)): amb[bus, :int(DUR * SR)] += wind(DUR, q)[:int(DUR * SR)] * 0.2
# logged shots, shells, tank guns
for t, sc, k, x in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'white_ghost_events.json'))):
    p = float(np.clip(x / 4.5, -0.8, 0.8)); k = k.split('|'); far = 0.55 if sc in ('field', 'raid') else 1
    if k[0] == 'shot' and k[1] == 'bolt': put(fx, rifle(), t, 0.42 * far * (1.25 if 'hero' in k[2] or 'mate' in k[2] else 0.8), p, 0.35)
    elif k[0] == 'shot': put(fx, auto(150 if k[1] == 'lmg' else 0), t, 0.25 * far * (0.55 if sc == 'raid' else 1), p, 0.16)
    elif k[0] == 'burst': put(fx, boom(), t, 0.8, p * 0.7, 0.3)
    elif k[0] == 'tankfire': put(fx, cannon(), t, 0.85, 0.2, 0.4)
put(fx, cannon(), 26.45, 0.85, 0.2, 0.4) if not any(abs(e[0] - 26.45) < 0.05 for e in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'white_ghost_events.json')))) else None
for a, b, r, v, low in ((27.5, 28.85, 10, 0.4, 150), (37.42, 38.2, 9, 0.4, 200)):
    for q in np.arange(a, b, 1 / r): put(fx, auto(low), q, v, -0.2, 0.2)
for a, b, n in ((16.9, 24, 13), (24.1, 27.4, 7), (30.1, 37.4, 13), (45.2, 51, 12), (79, 81.3, 5)):
    for q in np.sort(R.uniform(a, b, n)): put(fx, whizz(), q, 0.13, R.uniform(-0.8, 0.8), 0.1)
# far battle under the trench scenes
for q in np.sort(R.uniform(30.5, 49, 34)): put(fx, bp(rifle(), None, 900), q, 0.1, R.uniform(-1, 1), 0.5)
for q in (38.9, 39.7, 40.6): put(fx, boom(2.0, 80), q, 0.55, 0.3, 0.3)
# engines
loop(0, 4.1, engine(4.1, 26), 0.2); loop(4, 9.1, bp(engine(5.1, 21, 0), None, 500), 0.28); loop(9, 13.3, bp(engine(4.3, 24), None, 300), 0.12); loop(13.2, 14.95, engine(1.75, 25), 0.34, b=0.4); loop(14.8, 16.9, engine(2.1, 19, 0), 0.18); loop(24.1, 27.5, engine(3.4, 22), 0.24); loop(38.2, 41.5, engine(3.3, 25), 0.24); loop(45.2, 49.2, engine(4, 25), 0.28); loop(63.9, 65.0, engine(1.1, 25), 0.3); loop(67.2, 70.3, engine(3.1, 20, 0), 0.24); loop(81.5, 83.12, engine(1.62, 26), 0.36, b=0.05); loop(83.1, 84.5, engine(1.4, 15, 0), 0.24)
t = T(1.35); put(fx, fade(norm(np.sin(2 * np.pi * np.cumsum(150 + 60 * np.clip(t * 3, 0, 1)) / SR) + 0.6 * bp(noise(1.35), 400, 1600)), 0.05, 0.1), 67.55, 0.12)
put(fx, clang((880, 1410, 2230), 0.6, 9), 4.5, 0.03); put(fx, swish(0.5, 900, 3500), 7.0, 0.05); put(fx, swish(0.5, 900, 3500), 7.9, 0.05); put(fx, thud(), 10.45, 0.16)
put(fx, whizz(), 14.62, 0.4, 0.5, 0.3)
# steps
def walk(t0, t1, st, v, pan0=0, pan1=0):
    n = np.arange(t0, t1, st)
    for i, q in enumerate(n): put(fx, crunch(), q + R.uniform(-0.01, 0.01), v * R.uniform(0.8, 1.1), pan0 + (pan1 - pan0) * i / max(1, len(n) - 1))
walk(17.4, 20.7, 0.13, 0.1); walk(28.8, 30.1, 0.15, 0.12); walk(30.1, 33.8, 0.12, 0.16); walk(33.8, 35.5, 0.17, 0.16, -0.7, -0.2); put(fx, thud(), 35.37, 0.36); put(fx, thud(), 36.22, 0.38); walk(45.2, 47.4, 0.11, 0.1); walk(65.9, 67.2, 0.14, 0.12, -0.3, -0.8); walk(90.1, 93, 0.13, 0.13, 0, -0.8); walk(105.3, 107.6, 0.42, 0.24, -0.2, 0.4); walk(144.25, 147.0, 0.42, 0.24, 0.1, 0.5)
# bail-out, gun, mortar
put(fx, bolt_action(), 29.0, 0.22); put(fx, swish(0.3), 29.5, 0.12); put(fx, clang((300, 610, 1130), 0.5, 14), 43.02, 0.25)
t = T(0.9); put(fx, norm(sweep(240, 60, 0.9, 16) * np.exp(-t * 9) + 0.9 * bp(noise(0.9), 150, 1500) * np.exp(-t * 15)), 43.5, 0.85, 0, 0.35); put(fx, swish(1.2, 900, 3200, 0.3), 43.6, 0.12)
# the friend falls
put(fx, whizz(), 50.78, 0.3); put(fx, thud(), 50.9, 0.65); put(fx, thud(), 51.5, 0.34); put(fx, clang((420, 900, 1500), 0.4, 16), 51.75, 0.12)
t = T(2.6); put(fx, np.sin(2 * np.pi * 3100 * t) * np.exp(-t * 1.5) * np.clip(t * 8, 0, 1), 50.95, 0.035)
put(fx, swish(0.6, 700, 3500), 54.0, 0.1); put(fx, swish(0.5, 700, 3500), 55.9, 0.1); put(fx, bolt_action(), 58.55, 0.45, 0, 0.2); put(fx, clang((3900, 6100), 0.5, 14), 59.35, 0.06)
# anti-tank rifle and the first tank
for q in (61.75, 63.1): put(fx, cannon(), q, 0.62, -0.2, 0.4); put(fx, clang((3300, 5200), 0.5, 13), q + 0.62, 0.09)
put(fx, clang((230, 390, 640, 1080), 1.4, 5), 64.65, 0.55, 0.2, 0.3); put(fx, boom(1.6), 64.65, 0.5, 0.2, 0.3); loop(64.7, 67.2, fire(2.5), 0.17); put(fx, clang((310, 700), 0.4, 16), 65.35, 0.25); put(fx, thud(), 66.35, 0.32, -0.5); put(fx, thud(), 66.95, 0.3, -0.5)
loop(67.2, 70.3, fire(3.1), 0.07, -0.5); put(fx, swish(0.35), 70.9, 0.2); put(fx, whizz(), 71.22, 0.4)
# skis
def ski(t0, t1, v): d = t1 - t0; t = T(d); loop(t0, t1, norm(bp(noise(d), 1100, 5200) * (0.62 + 0.38 * np.sin(t * 7)) + 0.4 * bp(noise(d), 250, 900)), v, a=0.08, b=0.1)
ski(72.5, 75.5, 0.2); ski(75.5, 76.05, 0.24); put(fx, swish(1.6, 300, 1800, 0.45), 76.05, 0.22); put(fx, thud(), 77.85, 0.32); ski(77.85, 78.9, 0.24); ski(78.9, 81.5, 0.15); ski(81.5, 83.0, 0.17); ski(83.3, 84.5, 0.15)
for q in np.arange(72.7, 75.4, 0.9): put(fx, swish(0.28, 1500, 7000), q, 0.1)
# the log in the track
put(fx, clang((95, 160, 270, 420), 1.0, 6), 83.05, 0.6, 0.1, 0.2); t = T(0.5); put(fx, norm(bp(noise(0.5), 500, 5000) * (R.random(len(t)) > 0.985)), 83.06, 0.5); put(fx, norm(bp(noise(1.0), 1500, 4200) * np.exp(-T(1.0) * 3) * (1 + np.sin(2 * np.pi * 38 * T(1.0)))), 83.1, 0.16)
# the bottles
loop(84.5, 87.1, fire(2.6), 0.13); put(fx, swish(0.45, 300, 2600, 0.3), 85.66, 0.26)
for a, b in ((87.68, 88.4), (88.03, 88.7)): put(fx, swish(0.6, 500, 3500), a, 0.2); put(fx, glass(), b, 0.7, -0.2, 0.3); put(fx, norm(bp(noise(1.6), 80, 1100) * np.exp(-((T(1.6) - 0.25) / 0.35) ** 2)), b, 0.95, -0.2, 0.2)
loop(88.4, 90.1, fire(1.7), 0.34, -0.2); loop(90.1, 93.2, fire(3.1), 0.17, 0.5, b=0.6); put(fx, thud(), 90.85, 0.18)
# night
loop(96, 99, fire(3), 0.24); loop(99, 102.3, bp(fire(3.3), None, 900), 0.03); loop(102.3, 105.3, fire(3), 0.22); put(fx, bolt_action(), 101.0, 0.3, 0, 0.3)
for q in (100.6, 102.0): put(fx, rifle(), q, 0.7, -0.1, 0.8)
for q in (102.72, 103.72): put(fx, whizz(), q - 0.1, 0.25, 0.3); put(fx, thud(), q, 0.4); put(fx, bp(rifle(), None, 1400), q + 0.12, 0.25, 0.4, 0.9)
put(fx, clang((1900, 2900, 4300), 0.5, 11), 103.2, 0.12); walk(104.0, 105.3, 0.13, 0.17, 0.1, 0.8)
def owl(t0, v):
    for a, d in ((0, 0.35), (0.55, 0.22), (0.85, 0.6)): t = T(d); put(fx, np.sin(2 * np.pi * (365 - 25 * t / d) * t) * np.sin(np.pi * t / d) ** 0.7, t0 + a, v, 0.6, 0.9)
owl(94.4, 0.06); owl(106.0, 0.04)
def bird(t0, v, pan):
    for i in range(4): d = 0.09; t = T(d); put(fx, np.sin(2 * np.pi * (3300 + 900 * np.sin(t * 60 + i)) * t) * np.sin(np.pi * t / d), t0 + i * 0.14, v, pan, 0.6)
bird(108.6, 0.035, -0.5); bird(109.8, 0.03, 0.6); bird(119.9, 0.02, 0.7)
# the duel
put(fx, swish(0.3), 112.7, 0.1); put(fx, bolt_action(), 113.4, 0.4, 0.2, 0.15); put(fx, thud(), 115.42, 0.16); put(fx, clang((520, 1240), 0.3, 22), 115.42, 0.1)
for q in np.arange(116.1, 117.6, 0.24): put(fx, swish(0.22, 500, 3800), q, 0.11)
put(fx, crunch(0.25), 118.0, 0.24); put(fx, crunch(0.2), 118.75, 0.13); put(fx, swish(0.5, 700, 3000), 120.1, 0.1); put(fx, click(2300), 121.0, 0.12)
def breath(t0, v): put(fx, bp(swish(1.0, 400, 1500), None, 1400), t0, v); put(fx, bp(swish(1.1, 300, 1000), None, 1000), t0 + 1.2, v * 0.8)
breath(122.4, 0.13); breath(124.6, 0.13)
put(fx, click(3000), 126.2, 0.2); put(fx, clang((1250, 2050, 3380, 5100), 2.0, 3.2), 127.15, 0.55, -0.1, 0.5); put(fx, rifle(), 127.19, 0.62, -0.3, 0.8); put(fx, clang((900, 1700), 0.4, 14), 128.1, 0.1)
t = T(1.2); put(fx, sum(np.sin(2 * np.pi * f * t) for f in (2637, 3951, 5274)) * np.exp(-t * 4) * np.clip(t * 30, 0, 1) / 3, 130.2, 0.07, 0, 0.8)
def heart(t0, t1, st, v):
    for q in np.arange(t0, t1, st):
        for a, w in ((0, 1), (0.2, 0.65)): t = T(0.25); put(fx, sweep(75, 42, 0.25, 20) * np.exp(-t * 17), q + a, v * w)
heart(122.3, 126.8, 0.95, 0.42); heart(128.9, 131.7, 0.85, 0.48); heart(131.8, 133.2, 0.7, 0.62)
put(fx, rifle(), 133.42, 0.95, 0, 0.9); put(fx, boom(1.5, 70), 133.42, 0.35)
t = T(2.75); put(fx, fade(norm(bp(noise(2.75), 60, 420) * (0.45 + 0.55 * np.sin(np.pi * t / 2.75)) + 0.55 * np.sin(2 * np.pi * np.cumsum(62 + 26 * t / 2.75) / SR)), 0.1, 0.03), 133.65, 0.5)
for q in (134.35, 135.0, 135.75): put(fx, swish(0.7, 1200, 7000, 0.25), q - 0.15, 0.14, 0, 0.3)
put(fx, glass(1.6), 136.48, 0.75, 0.1, 0.5); put(fx, thud(), 136.5, 0.6); put(fx, thud(), 137.28, 0.4, -0.5); put(fx, clang((260, 540), 0.4, 14), 137.0, 0.14)
put(fx, clang((3700, 5900, 8100), 0.7, 9), 138.64, 0.16, 0, 0.5); put(fx, crunch(0.15), 138.65, 0.1)
put(fx, swish(0.7, 600, 3000), 141.0, 0.12); put(fx, swish(0.4, 700, 3500), 142.1, 0.12); put(fx, clang((480, 1130), 0.25, 26), 143.1, 0.06)
loop(143.8, 147.85, wind(4.05, 9), 0.24, a=1.5, b=0.6, bus=amb)

# ---- the score: D minor, strings, low drum, a few piano notes ----
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def strings(ms, d, cut=900, a=0.8, b=0.9):
    t = T(d); x = np.zeros((2, len(t)))
    for m in ms:
        for c in range(2):
            for de in (-0.07, 0.03, 0.08):
                f = hz(m + de + R.uniform(-.02, .02)); ph = 2 * np.pi * f * t + 0.05 * f / 100 * np.sin(2 * np.pi * 5.1 * t + m) + R.uniform(0, 6); x[c] += sum(np.sin(ph * k) / k for k in range(1, 9) if f * k < 9000)
    return np.array([fade(bp(q, None, cut), min(a, d / 2), min(b, d / 2)) for q in x]) / (4.2 * len(ms) ** 0.6)
def put2(x, t, v): i = int(t * SR); n = min(x.shape[1], N - i); mus[:, i:i + n] += x[:, :n] * v; wet[:, i:i + n] += x[:, :n] * v * 0.35
def piano(m, t0, v, d=3.2): t = T(d); f = hz(m); x = sum(np.sin(2 * np.pi * f * k * (1 + 0.0004 * k * k) * t) * np.exp(-t * (1.1 + 0.75 * k)) / k ** 1.5 for k in range(1, 8)); put(mus, fade(x, 0.004, 0.3), t0, v * 0.55, (m - 66) / 40, 0.6)
def drum(t0, v, f=88): t = T(1.1); put(mus, norm(sweep(f, 38, 1.1, 14) * np.exp(-t * 5.5) + 0.3 * bp(noise(1.1), 100, 900) * np.exp(-t * 26)), t0, v, 0, 0.35)
Dm, Bb, Gm, A, F, C = (38, 50, 57, 62, 65), (34, 50, 58, 62, 65), (31, 50, 55, 58, 62), (33, 49, 57, 61, 64), (29, 53, 57, 60, 65), (36, 48, 55, 60, 64)
def battle(t0, t1, prog, beat, v, oct_=0, cut=1500):
    i = 0; t = t0
    while t < t1 - 0.05:
        ch = prog[(i // 8) % len(prog)]
        if i % 8 == 0: put2(strings(ch, min(beat * 8, t1 - t) + 0.3, cut * 0.75, 0.15, 0.4), t, v * 0.55)
        put2(strings((ch[0] + 12, [ch[1], ch[2], ch[3], ch[2]][i % 4] + 12 * oct_), beat * 0.8, cut, 0.008, beat * 0.35), t, v * (0.75 if i % 4 else 1))
        if i % 8 in (0, 3, 6): drum(t, v * (1.0 if i % 8 == 0 else 0.6))
        t += beat; i += 1
put2(strings((38, 45, 50), 9.4, 420, 2.5, 1.5), 0, 0.42); put2(strings((38, 50, 57, 58), 5.4, 700, 1.5, 0.3), 9, 0.36)
for q in np.arange(0.6, 13, 1.24): drum(q, 0.22, 70)
battle(14.9, 24.1, (Dm, Bb, Gm, A), 0.29, 0.42); battle(24.1, 33.8, (Dm, Dm, Bb, A), 0.27, 0.42); battle(33.8, 50.85, (Gm, Dm, Bb, A), 0.27, 0.42, 0)
drum(50.9, 0.9, 60)
for q, ms, d in ((51.6, (38, 57, 62, 65), 3.4), (54.6, (34, 58, 62, 65), 2.5), (56.8, (31, 55, 58, 62), 1.9), (58.5, (33, 57, 61, 64), 2.1)): put2(strings(ms, d + 0.4, 850, 0.7, 0.8), q, 0.4)
for q, m in ((52.0, 74), (52.8, 77), (53.6, 76), (54.6, 74), (55.6, 70), (56.4, 69), (57.4, 67), (58.4, 69)): piano(m, q, 0.5)
for q in (58.75, 59.3, 59.75, 60.1): drum(q, 0.35 + 0.1 * (q - 58.7))
battle(60.5, 71.3, (Dm, Bb, Dm, A), 0.27, 0.4); battle(72.5, 90.1, (Dm, Bb, F, C), 0.245, 0.46, 1, 2200)
for q, ms, d in ((90.1, (38, 57, 62, 66), 3.4), (93.2, (26, 38, 45), 6.0), (99, (26, 38, 45, 46), 6.4)): put2(strings(ms, d, 480, 0.8, 1.4), q, 0.42)
for q, m in ((96.6, 62), (97.8, 65), (99.4, 61), (105.6, 62), (106.6, 58)): piano(m, q, 0.32)
for q, ms, d in ((107.9, (38, 50, 57, 62, 66), 3.4), (110.7, (38, 45, 50, 51), 4.2), (114.4, (31, 43, 50, 58), 5.6), (119.6, (38, 44, 50), 7.6), (127.2, (38, 39, 50), 6.3)): put2(strings(ms, d, 600, 1.0, 0.6), q, 0.36)
for q, m in ((108.3, 69), (109.1, 74), (109.9, 78), (114.8, 62), (116.0, 67), (117.4, 70), (118.6, 69)): piano(m, q, 0.36)
put2(strings((74, 75), 4.3, 2600, 4.0, 0.03), 129.0, 0.13); drum(136.48, 0.9, 60)
for q, ms, d in ((138.3, (38, 50, 57), 2.4), (140.2, (34, 53, 58, 62, 65), 2.0), (142.1, (29, 53, 57, 60, 65), 2.0), (143.9, (36, 52, 55, 60, 64), 1.7), (145.4, (38, 50, 57, 62, 66), 2.6)): put2(strings(ms, d + 0.5, 1100, 0.6, 0.9), q, 0.44)
for q, m in ((140.4, 74), (141.1, 77), (141.8, 76), (142.6, 72), (143.3, 69), (144.1, 67), (144.8, 72), (145.5, 74), (146.3, 78)): piano(m, q, 0.52)

# ---- mix: valley reverb, music ducks under the loud effects, soft limit ----
t = T(2.4); ir = np.array([bp(R.standard_normal(len(t)) * np.exp(-t * 2.9), 200, 3800) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
rev = np.array([fftconvolve(wet[c], ir[c])[:N] for c in range(2)])
env = np.abs(fx).max(0); k = int(0.25 * SR); env = fftconvolve(env, np.hanning(k) / np.hanning(k).sum(), 'same'); duck = 1 / (1 + 2.2 * np.clip(env, 0, None))
tt = np.arange(N) / SR; mus *= np.interp(tt, [0, 14, 15, 50.8, 51.5, 60, 60.5, 90, 91, 107, 110, 122, 123, 133.4, 136.4, 138.3, 140, 148], [.85, .85, .8, .8, .95, .95, .8, .85, .7, .7, .75, .6, .5, .5, .5, .7, 1.05, 1.05])
mix = fx * 1.15 + amb + rev * 0.55 + mus * 0.62 * duck; mix = np.tanh(mix * 1.15) ; mix = mix[:, :int(DUR * SR)]; n = int(0.5 * SR); mix[:, -n:] *= np.linspace(1, 0, n)
if __name__ == '__main__':
    wavfile.write(sys.argv[1], SR, (mix.T / np.abs(mix).max() * 0.86 * 32767).astype(np.int16))
    for nm, b in (('fx', fx), ('amb', amb), ('mus', mus * 0.62 * duck), ('rev', rev * 0.55)): print(nm, ' '.join(f'{np.sqrt((b[:, int(a * SR):int((a + 5) * SR)] ** 2).mean()):.3f}' for a in range(0, 145, 5)))
