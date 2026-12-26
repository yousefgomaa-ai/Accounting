"""Sound track of Just A Box: own score and effects, synthesised here; voices from just_a_box_voices.py.
usage: python3 just_a_box_mix.py <voices folder> out.wav [voice|music|fx]"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 29.8; N = int(SR * (DUR + 4)); R = np.random.default_rng(5); V, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]; ONLY = sys.argv[3] if len(sys.argv) > 3 else ''
bus = {k: np.zeros((2, N)) for k in ('vox', 'mus', 'fx', 'hall', 'room')}; T = lambda d: np.arange(int(SR * d)) / SR; noise = lambda d: R.standard_normal(int(SR * d)); norm = lambda x: x / (abs(x).max() + 1e-9); tau = 2 * np.pi; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def bp(x, lo=None, hi=None, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos') if lo and hi else butter(o, lo or hi, 'high' if lo else 'low', fs=SR, output='sos'), x)
def put(b, x, t, v=1, pan=0, hall=0, room=0):
    i = int(t * SR); x = x[max(0, -i):]; i = max(0, i); n = min(len(x), N - i); s = x[:n] * v; a = (pan + 1) * np.pi / 4; L, Q = s * np.cos(a) * 1.41, s * np.sin(a) * 1.41
    for k, w in ((b, 1), ('hall', hall), ('room', room)):
        if w: bus[k][0, i:i + n] += L * w; bus[k][1, i:i + n] += Q * w
def fade(x, a=.02, b=.05): x = x.copy(); na, nb = max(1, int(a * SR)), max(1, int(b * SR)); x[:na] *= np.sin(np.linspace(0, np.pi / 2, na)) ** 2; x[-nb:] *= np.sin(np.linspace(np.pi / 2, 0, nb)) ** 2; return x
C = dict(zip('count flop laugh pocket tries mop car boom quit suit pad lift street moon end'.split(), np.cumsum([0, 2, 1.45, 2.1, 2.2, 3.5, 1.6, 1.75, 2, 2.1, .9, 2.4, 2, 1.6, 4.2])))
env = lambda d, *k: np.interp(T(d), [a for a, _ in k], [b for _, b in k])
# ---- voices ----
def vo(n, t, v, pan=0, hall=.05, room=.1, lo=90, hi=None): x = wavfile.read(V + n + '.wav')[1] / 32768.; x = bp(x, lo, hi); x = x / np.sqrt((x[abs(x) > .05 * abs(x).max()] ** 2).mean()) * .14; put('vox', np.tanh(x * 1.5) / 1.5, t, v, pan, hall, room)
for w, t in (('three', .02), ('two', .6), ('one', 1.25)):
    for i in range(6): vo(f'{w}{i}', t + .012 * i, .62, -.8 + .32 * i, .12, .25, 160)
for i in range(6): vo(f'ooh{i}', 2.12 + .02 * i, .30, .8 - .32 * i, .15, .25, 200)
for j, t in enumerate((2.82, 3.3, 4.1, 4.75)):
    for i in range(6): vo(f'laugh{i}', t + .07 * ((i * 5 + j) % 6), (.42, .46, .20, .34)[j], -.85 + .34 * i, .14, .25, 200)
vo('box', C['laugh'] + .5, 1.15, .2, .06, .12); vo('still', C['car'] + .46, 1.15, .1, .1, .1); vo('heh', C['car'] + 1.42, .5, .3, .15, .1)
for w, t in (('three', .1), ('two', .84), ('one', 1.64)): vo('radio_' + w, C['pad'] + t, .85, 0, .35, .1, 380, 3200)
vo('look', C['street'] + .18, 1.5, -.1, .05, .08, 160)
# ---- instruments ----
def piano(m, d=3.0): t = T(d); f = hz(m); x = sum(np.sin(tau * f * k * np.sqrt(1 + .0004 * k * k) * t * (1 + .0006 * q)) * np.exp(-t * (.75 + .42 * k) * (f / 262) ** .35) * np.exp(-k * (.55 + f / 1700)) for k in range(1, 9) for q in (-1, 1)); return fade(norm(x) + .03 * bp(noise(d), 250, 1400) * np.exp(-t * 70), .003, .4)
def bow(notes, vib=1, bright=1, air=.04):
    d = sum(q for _, q in notes); n = int(SR * d); f = np.concatenate([np.full(int(SR * q) + 1, hz(m)) for m, q in notes])[:n]; k = int(.07 * SR); f = np.convolve(np.pad(f, k, 'edge'), np.hanning(k) / np.hanning(k).sum(), 'same')[k:-k][:n]; t = np.arange(n) / SR; out = 0
    for det, r in ((1, 5.1), (1.004, 5.6), (.9963, 4.7), (1.0018, 5.3)): ph = tau * np.cumsum(f * det * (1 + .0035 * vib * np.clip(t * 1.4, 0, 1) * np.sin(tau * r * t + r))) / SR; out = out + sum(np.sin(ph * h + h * r) / h ** 1.2 * np.exp(-h * .13 / bright) for h in range(1, 14))
    return fade(bp(norm(out) + air * bp(noise(d + .01), 1200, 5000)[:n], None, 3800 * bright), min(.35, d * .25), min(.6, d * .3))
def horn(m, d): t = T(d); f = hz(m); b = 1 - np.exp(-t * 7); return fade(norm(sum(np.sin(tau * f * h * t * (1 + .0015 * q) + q) / h * np.exp(-h * .34 / (.25 + b)) for h in range(1, 12) for q in (-1, 0, 1))), .05, .35)
def pad(ms, a, b, v, br=.6, at=.5, rl=.7): [put('mus', fade(bow([(m, b - a + rl)], .7, br, .03), at, rl), a, v / len(ms) ** .5, (-.6, .6, -.25, .3, 0)[i % 5], .5) for i, m in enumerate(ms)]
def sub(d=.9, f0=38, f1=70, k=6): t = T(d); return norm(np.sin(tau * np.cumsum(f0 + f1 * np.exp(-t * 14)) / SR) * np.exp(-t * k))
def drum(v=1): t = T(.8); return norm(np.sin(tau * np.cumsum(58 + 70 * np.exp(-t * 30)) / SR) * np.exp(-t * 7) + .28 * bp(noise(.8), 120, 1100) * np.exp(-t * 24)) * v
def tick(f=2600): t = T(.05); return norm(bp(noise(.05), f * .7, f * 1.5) * np.exp(-t * 110))
def click(lo=1400, hi=6000, k=90): t = T(.09); return norm(bp(noise(.09), lo, hi) * np.exp(-t * k))
# 1 the count: ticking, rising
for i in range(8): put('mus', tick(2600 if i % 2 else 3300), i * .25, .10 + .015 * i, (-1) ** i * .3, .1)
pad([45, 52, 57], 0, 2.05, .13, .5, .15, .12); t = T(2.05); put('mus', fade(norm(np.sin(tau * np.cumsum(110 * 2 ** (t / 2.05)) / SR) + .5 * np.sin(tau * np.cumsum(165 * 2 ** (t / 2.05)) / SR)) * (t / 2.05) ** 2, .1, .03), 0, .13, 0, .2)
# 3 the pocket: the theme (own tune, C major), alone
TH = [(64, .0), (67, .42), (72, .84), (71, 1.4)]
for m, q in TH: put('mus', piano(m, 3.4), C['pocket'] + .1 + q, .30, .1, .5)
for m, q in ((48, .1), (55, .5), (45, 1.4), (52, 1.6)): put('mus', piano(m, 3.4), C['pocket'] + q, .2, -.2, .4)
pad([48, 55, 64], C['pocket'], C['tries'], .10, .5, .6, .5)
# 4 the years: a pulse that gains a layer with every try, on through the cleaning night
CH = [(45, [57, 60, 64]), (41, [57, 60, 65]), (48, [55, 60, 64]), (43, [55, 59, 62]), (45, [57, 60, 64]), (41, [57, 60, 65])]; st = .875 / 6
for i, (b, ch) in enumerate(CH):
    q = C['tries'] + i * .875; L = min(i, 3); put('mus', piano(b - 12 if b > 44 else b, 2), q, .22, -.2, .25)
    for j in range(6): put('mus', piano(ch[(0, 1, 2, 1, 2, 1)[j]] + (12 if j % 2 else 0), 1.6), q + j * st, .13 + .012 * L, -.2 + .09 * j, .3)
    if L > 0: put('mus', drum(), q, .22, 0, .1); put('mus', drum(), q + 3 * st, .13, 0, .1)
    if L > 1: [put('mus', tick(5200), q + j * st, .05, .35, .05) for j in range(6)]
    if L > 0: put('mus', bow([(ch[0], .29), (ch[1], .29), (ch[2], .295)], .4, .8), q, .10, .3, .3)
put('mus', bow([(76, .875), (77, .875), (79, .875), (74, .875), (76, 1.7)], 1, .95), C['tries'] + .875, .10, .1, .5)
# 5 the car, 6 the test: minor, then the bottom falls out
pad([45, 52, 60, 64], C['mop'] + 1.5, C['boom'], .13, .45, .2, .3); pad([44, 52, 59, 64], C['boom'], C['boom'] + .97, .15, .8, .2, .04)
for i in range(7): put('mus', drum(), C['boom'] + .08 + i * .13, .08 + .025 * i, 0, .15)
# 7 ashes: heart, two low notes, then the first two notes of the theme when he touches the pocket
for q, m, v in ((.35, 33, .3), (.4, 57, .13), (1.0, 64, .24), (1.42, 67, .26)): put('mus', piano(m, 3.4), C['quit'] + q, v, .05, .55)
pad([45, 52], C['quit'] + .2, C['suit'], .09, .4, .6, .4)
def heart(t, v=1): put('fx', sub(.4, 42, 30, 14), t, .55 * v); put('fx', sub(.4, 40, 24, 15), t + .2, .36 * v)
for q in (.85, 1.55): heart(C['quit'] + q, .7)
# 8 suit and pad: only a held breath, the heart, the voice on the radio
pad([48, 55], C['suit'], C['pad'] + 1.0, .08, .4, .3, .8); put('mus', piano(72, 3), C['suit'] + .05, .22, .1, .5); put('mus', piano(71, 3), C['suit'] + .5, .18, .1, .5)
for i in range(4): heart(C['pad'] + .02 + i * .6, .75 + .13 * i)
t = T(1.0); put('mus', fade(bp(noise(1.0), 300, 5000) * (t / 1.0) ** 3, .1, .02), C['lift'] - .95, .16, 0, .3)
# 9 lift-off: the whole theme, everybody plays
q0 = C['lift'] + .05; put('mus', sub(2.2, 32, 60, 2.2), q0, .55, 0, .2); BAR = .875
for i, (b, ch) in enumerate(((36, [60, 64, 67, 72]), (41, [60, 65, 69, 72]), (45, [60, 64, 69, 76]), (43, [59, 62, 67, 74]))):
    q = q0 + i * BAR; pad([b + 12, *ch], q, q + BAR, .30 if i < 2 else .24, 1.05, .05, .2); put('mus', horn(b + 12, BAR + .2), q, .16, -.3, .4); put('mus', horn(ch[0], BAR + .2), q, .11, .3, .4)
    for j, v in ((0, .5), (2, .22), (3, .34), (5, .24)): put('mus', drum(), q + j * st, v * (1 if i < 2 else .6), 0, .3)
    for j in range(6): put('mus', bow([(ch[j % 4] + 12, st * 1.3)], 0, 1.1), q + j * st, .06, .4, .3)
mel = [(76, .44), (79, .44), (84, .87), (83, .44), (81, .43), (79, .88)]; put('mus', bow(mel, 1.2, 1.2), q0, .27, .1, .55); put('mus', bow([(m - 12, d) for m, d in mel], 1, 1), q0, .17, -.2, .5)
# 10 the moon: silence, the theme on the piano again, and this time it comes home
m0 = C['moon']; pad([48, 55, 60], m0, m0 + 1.2, .10, .5, .5, .5)
for m, q in ((64, .3), (67, .68), (72, 1.06), (71, 1.5), (74, 1.9), (72, 2.36), (76, 2.75), (79, 3.1), (84, 3.45)): put('mus', piano(m, 3.6), m0 + q, .27, .1, .55)
for m, q in ((48, 1.06), (43, 1.5), (55, 1.9), (36, 2.36), (48, 2.4), (55, 2.75)): put('mus', piano(m, 3.6), m0 + q, .22, -.2, .45)
pad([53, 60, 65, 69], m0 + 1.1, m0 + 1.75, .15, .7, .3, .4); pad([43, 55, 59, 65], m0 + 1.7, m0 + 2.36, .19, .8, .3, .3); pad([36, 48, 55, 60, 64, 67], m0 + 2.36, DUR + .3, .36, .95, .2, 1); put('mus', bow([(76, .7), (79, .75), (84, 1.0)], 1.2, 1.0), m0 + 2.36, .15, .2, .6); put('mus', sub(1.6, 33, 40, 3), m0 + 2.36, .3)
# ---- effects ----
def whoosh(d, f0, f1, k=1.): t = T(d); u = t / d; a, b, c = bp(noise(d), 120, 700), bp(noise(d), 500, 2400), bp(noise(d), 1800, 7000); p = f0 + (f1 - f0) * u; return norm((a * (1 - p) + b + c * p) * np.sin(np.pi * u) ** k)
def boom(d=3., hi=900): t = T(d); return norm(1.2 * np.sin(tau * np.cumsum(30 + 70 * np.exp(-t * 9)) / SR) * np.exp(-t * 2.6) + bp(noise(d), None, hi) * np.exp(-t * 3.2) * 1.4 + .5 * bp(noise(d), 900, 6000) * np.exp(-t * 11))
def paper(d=.4, n=26): x = np.zeros(int(SR * d)); [x.__setitem__(slice(i, i + 900), x[i:i + 900] + R.uniform(.2, 1) * bp(noise(900 / SR), 1800, 9000) * np.exp(-np.arange(900) / 160)) for i in (R.random(n) * (len(x) - 1000)).astype(int)]; return norm(x)
def cloth(d=.35): t = T(d); return norm(bp(noise(d), 400, 2600) * np.sin(np.pi * t / d) ** 2)
def card(): t = T(.45); return norm(bp(noise(.45), 180, 1500) * np.exp(-t * 16) + .8 * np.sin(tau * 120 * t) * np.exp(-t * 26))
def crackle(d, n): x = np.zeros(int(SR * d)); [x.__setitem__(slice(i, i + 700), x[i:i + 700] + R.uniform(.1, 1) ** 2 * bp(noise(700 / SR), 900, 7000) * np.exp(-np.arange(700) / 90)) for i in (R.random(n) * (len(x) - 800)).astype(int)]; return norm(x + .10 * bp(noise(d), 80, 500))
def loop(x, a, v, i=.1, o=.15, pan=0, h=0): put('fx', fade(norm(x), i, o), a, v, pan, h)
# yard
loop(bp(noise(2.5), 2500, 11000) * env(2.5, (0, .25), (1.9, 1), (2.45, .8)), 0, .13, .02, .1); loop(bp(noise(2), 200, 900) * (1 + .6 * np.sin(tau * 23 * T(2))), 0, .07, .3, .02)
put('fx', norm(bp(noise(.8), 500, 6000) * np.exp(-T(.8) * 4.5) + .7 * sub(.8, 60, 120, 7)), 2.0, .5, 0, .1, .2); put('fx', whoosh(.4, .7, .1), 2.4, .22)
for q, v in ((2.76, .75), (2.83, .4), (2.95, .35), (3.12, .2)): put('fx', card(), q, v, R.uniform(-.4, .4), 0, .3)
put('fx', sub(.5, 50, 60, 9), 2.76, .5)
put('fx', card(), C['laugh'] + .42, .9, .2, 0, .3); put('fx', sub(.4, 55, 60, 11), C['laugh'] + .42, .45)
for q in (.2, .95, 1.6): put('fx', click(2500, 9000, 70), C['laugh'] + q, .12, -.5)
# pocket
loop(bp(noise(2.4), 200, 700) * (.6 + .4 * np.sin(T(2.4) * 2)), C['pocket'] - .05, .055, .3, .3); put('fx', paper(.5, 30), C['pocket'] + .42, .22, .1, .1); put('fx', paper(.4, 34), C['pocket'] + 1.22, .30, 0, 0, .1); put('fx', cloth(.4), C['pocket'] + 1.28, .26); put('fx', sub(.18, 90, 40, 30), C['pocket'] + 1.8, .4); put('fx', cloth(.14), C['pocket'] + 1.78, .25)
# tries
q = C['tries']; loop(bp(noise(.32), 300, 5000), q, .10, .05, .02, .3); put('fx', norm(boom(.8, 700) * np.exp(-T(.8) * 4)), q + .3, .55, .3, .1, .2)
q += .875; put('fx', whoosh(.34, .2, 1, .6), q + .03, .4, .3); put('fx', card(), q + .32, .5, .3, 0, .2)
for f in (3100, 4300, 5250, 6800, 7900): put('fx', norm(np.sin(tau * f * T(.6)) * np.exp(-T(.6) * R.uniform(9, 20))), q + .33 + R.random() * .07, .06, .3, .25)
put('fx', norm(bp(noise(.4), 3500, 12000) * np.exp(-T(.4) * 14)), q + .32, .28, .3, .1)
q += .875; loop(crackle(.875, 60), q, .3, .03, .04, .3); loop(bp(noise(.85), 1800, 9000), q + .08, .24, .06, .08, .1)
q += .875; loop(bp(noise(.9), 150, 2600) * env(.9, (0, .5), (.9, 1)), q, .18, .05, .08, .3)
for i in range(4): put('fx', click(2000, 8000, 60), C['tries'] + i * .875 + .02, .13, -.3)
# cleaner
for i in range(4): put('fx', norm(bp(noise(.36), 500, 3400) * np.sin(np.pi * T(.36) / .36)), C['mop'] + .06 + i * .449, .13, (-1) ** i * .25, .2)
loop(np.sin(tau * 60 * T(1.7)) + .4 * np.sin(tau * 120 * T(1.7)) + .2 * bp(noise(1.7), 100, 300), C['mop'] - .05, .025, .1, .1)
# rain, car
q = C['car']; x = bp(noise(1.85), 900, 9000) + .8 * bp(noise(1.85), 200, 900); loop(x, q - .05, .12, .06, .06); t = T(1.8); rev = 60 + 55 * np.exp(-((t - .1) / .25) ** 2); loop(sum(np.sin(tau * np.cumsum(rev * h) / SR + h) / h for h in range(1, 9)) * env(1.8, (0, .5), (.25, 1), (.5, .3), (1.8, .22)), q - .02, .17, .04, .1, .15)
put('fx', norm(bp(noise(.9), 400, 7000) * env(.9, (0, 0), (.06, 1), (.25, .6), (.9, 0))), q + .24, .55, -.1, .1, .1); put('fx', norm(bp(noise(2), 35, 170)) * env(2, (0, 0), (.3, 1), (2, 0)), q + .1, .22, -.4, .3)
# test
q = C['boom']; loop(bp(noise(.95), 40, 1600) * env(.95, (0, .2), (.3, 1), (.95, 1)), q + .02, .33, .05, .02, .2, .1)
for i in range(3): put('fx', norm(np.sin(tau * 880 * T(.09))), q + .5 + i * .15, .08, -.5)
put('fx', boom(3.2, 1000), q + .95, 1.15, .15, .35, .1); put('fx', norm(np.sin(tau * 3150 * T(2.2)) * np.exp(-T(2.2) * 1.7)), q + 1.05, .045)
for i in range(7): put('fx', card(), q + 1.35 + i * .1 + R.random() * .05, .18, R.uniform(-.8, .8), .1)
loop(crackle(3.0, 130), C['boom'] + 1.3, .16, .4, .4, .4); put('fx', cloth(.3), C['quit'] + .8, .2); put('fx', paper(.2, 10), C['quit'] + 1.02, .14)
t = T(1.0); put('fx', norm(bp(noise(1.0), 500, 2600) * np.sin(np.pi * t) ** 2), C['quit'] + 1.1, .07)
# suit
put('fx', paper(.35, 26), C['suit'] + .06, .24); put('fx', cloth(.35), C['suit'] + .12, .2); put('fx', sub(.18, 90, 40, 30), C['suit'] + .64, .4)
# pad: vapour; lift-off
loop(bp(noise(2.4), 2500, 9000), C['pad'], .035, .3, .05, .3); [put('fx', norm(np.sin(tau * 1050 * T(.07))), C['pad'] + q, .06, 0, .1) for q in (.0, .74, 1.54)]
d = 3.6; t = T(d); r = bp(noise(d), 28, 260) * 1.5 + .7 * bp(noise(d), 200, 1800) * (1 + .5 * bp(noise(d), None, 24) * 6) + .16 * bp(noise(d), 1800, 8000); loop(r * env(d, (0, .1), (.15, 1), (1.5, .9), (1.95, .42), (3.6, 0)), C['lift'] + .04, .62, .04, .5, 0, .15); put('fx', boom(2.2, 700), C['lift'] + .05, .6, 0, .2)
for i in range(6): vo(f'ooh{i}', C['lift'] + .5 + .06 * i, .16, -.8 + .32 * i, .5, .2, 250, 3500)
# moon: his own breath in the helmet, paper
for q in (.12, 1.35): put('fx', norm(bp(noise(.75), 350, 1700) * np.sin(np.pi * T(.75) / .75) ** 1.6), C['moon'] + q, .06); 
put('fx', paper(.4, 26), C['moon'] + .3, .15); put('fx', paper(.45, 44), C['moon'] + .56, .27); put('fx', whoosh(.3, .3, .5), C['moon'] + 1.02, .10, 0, .3)
for i in range(12): put('fx', norm(np.sin(tau * hz(84 + (0, 4, 7, 12, 16, 19)[i % 6]) * T(1)) * np.exp(-T(1) * 5)), C['moon'] + 2.3 + i * .055, .025, R.uniform(-.8, .8), .6)
# ---- rooms, ducking, master ----
def ir(d, hi, seed): r = np.random.default_rng(seed); n = int(SR * d); e = np.exp(-6.9 * np.arange(n) / n); x = np.stack([bp(r.standard_normal(n), 180, hi) * e for _ in range(2)]); x[:, :int(.018 * SR)] *= .1; return x / np.sqrt((x ** 2).sum(1, keepdims=True))
rv = lambda b, h, g: np.stack([fftconvolve(bus[b][c], h[c])[:N] for c in (0, 1)]) * g
e = np.convolve(abs(bus['vox']).max(0), np.hanning(9600) / 4800, 'same'); duck = 1 - .5 * np.clip(e / .09, 0, 1); q = np.arange(N) / SR; gap = 1 - np.clip((q - 15.62) / .5, 0, 1) * np.clip((16.9 - q) / .3, 0, 1) * .3
parts = {'voice': bus['vox'] * 1.75, 'music': bus['mus'] * duck * 1.05, 'fx': bus['fx'] * (1 - .55 * (1 - duck)) * gap, 'verb': rv('hall', ir(2.6, 5200, 1), .7) + rv('room', ir(.5, 6500, 2), .5)}
ride = np.interp(q, [0, 5.4, 5.6, 7.7, 7.8, 11.2, 11.3, 14.6, 16.55, 16.9, 18.7, 19.6, 21.9, 22.0, 24.0, 24.05, 25.4, 25.6, 25.8, 27.6, 28.0, 30], [.8, .8, .5, .5, .62, .72, .55, .7, .9, .42, .4, .36, .42, 1.15, .95, .55, .55, .7, .42, .5, .85, .85])
for n in ('music', 'fx', 'verb'): parts[n] = parts[n] * ride
parts['voice'] = parts['voice'] * np.clip(ride, .6, .85)
mix = (parts[ONLY] if ONLY else sum(parts.values()))[:, :int(SR * DUR)]; k = int(.35 * SR); mix[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)); mix = np.stack([bp(c, 28) for c in mix])
f = 3 * SR // 1000; lvl = np.sqrt(fftconvolve((mix ** 2).mean(0), np.hanning(int(.12 * SR)) / np.hanning(int(.12 * SR)).sum(), 'same').clip(0)); g = np.minimum(1, (.3 / (lvl + 1e-6)) ** .5); m = mix * g; m = m / np.percentile(abs(m), 99.97) * .95; m = m * .78; m = np.where(abs(m) > .55, np.sign(m) * (.55 + .3 * np.tanh((abs(m) - .55) / .3)), m)   # soft knee, never above .85
wavfile.write(OUT, SR, (m.T * 32767).astype(np.int16)); db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); S = lambda p, a, b: p[:, int(a * SR):int(b * SR)]
if not ONLY:
    for n, a, b in (('3', 0, .5), ('2', .6, 1.1), ('1', 1.25, 1.7), ('box', C['laugh'] + .5, C['laugh'] + 1.5), ('still', C['car'] + .5, C['car'] + 1.5), ('r3', C['pad'] + .1, C['pad'] + .5), ('look', C['street'] + .25, C['street'] + .8)): print(n, f"voice {db(S(parts['voice'], a, b)):.1f} bed {db(S(parts['music'] + parts['fx'] + parts['verb'], a, b)):.1f}")
    print('level per scene', {n: round(float(db(S(m, C[n], C[z]))), 1) for n, z in zip(list(C)[:-1], list(C)[1:])})
