"""Cinematic channel art (banner 2560x1440, profile 1080x1080). Every limb is a lit 3-D capsule; no outlines, no faces.
usage: python3 channel_art.py banner|avatar out.png font.ttf"""
import sys, math, numpy as np
from scipy.ndimage import gaussian_filter as gf, map_coordinates
from PIL import Image, ImageDraw, ImageFont
F = np.float32; rng = np.random.default_rng(7)
nz = lambda v: np.array(v, F) / np.linalg.norm(v)
class Fig:
    """height field with normals, painted with capsules (px units, y down, z to the viewer)"""
    def __init__(s, w, h): s.w, s.h = w, h; s.Z = np.full((h, w), -1e6, F); s.N = np.zeros((h, w, 3), F); s.A = np.zeros((h, w, 3), F); s.G = np.zeros((h, w), F); s.a = np.zeros((h, w), F)
    def cap(s, a, b, r0, r1=None, col=(.86, .88, .92), gloss=1., fold=0., ph=0.):
        r1 = r0 if r1 is None else r1; a = (*a, 0)[:3]; b = (*b, 0)[:3]; R = max(r0, r1) + 2
        x0, x1 = int(max(0, min(a[0], b[0]) - R)), int(min(s.w, max(a[0], b[0]) + R + 1)); y0, y1 = int(max(0, min(a[1], b[1]) - R)), int(min(s.h, max(a[1], b[1]) + R + 1))
        if x1 <= x0 or y1 <= y0: return
        Y, X = np.mgrid[y0:y1, x0:x1].astype(F); dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy + 1e-6
        t = np.clip(((X - a[0]) * dx + (Y - a[1]) * dy) / L, 0, 1); px, py = X - a[0] - t * dx, Y - a[1] - t * dy; r = r0 + (r1 - r0) * t; d = np.hypot(px, py); cov = np.clip(r - d + .5, 0, 1)
        h = np.sqrt(np.maximum(r * r - d * d, 0)); z = a[2] + t * (b[2] - a[2]) + h; sl = (slice(y0, y1), slice(x0, x1)); m = (cov > 0) & (z > s.Z[sl])
        n = np.stack([px, py, np.maximum(h, r * .02)], -1) / np.maximum(r, 1)[..., None]
        if fold:                                                                                # cloth: soft creases that run along the strip
            q = math.sqrt(L); v = (py * dx - px * dy) / q / np.maximum(r, 1); w = fold * (np.sin(v * 5.2 + ph) + .6 * np.sin(v * 9.5 - 1.7 * ph)); n[..., 0] -= w * dy / q; n[..., 1] += w * dx / q
        n /= np.linalg.norm(n, axis=-1, keepdims=True); full = m & (cov >= 1); s.Z[sl][m] = z[m]; s.N[sl][m] = n[m]; s.A[sl][m] = col; s.G[sl][m] = gloss; s.a[sl] = np.maximum(s.a[sl], cov)
    def path(s, pts, rs, **k):
        for i in range(len(pts) - 1): s.cap(pts[i], pts[i + 1], rs[i], rs[i + 1], **{**k, 'ph': k['ph'][i] if 'ph' in k else 0})
    def shade(s, amb, lights, fres=((0, 0, 0), 3), ao=1., aosize=14):
        """lights: (direction to the light, colour, wrap, spec power, spec amount)"""
        N, m = s.N, s.a > 0; out = s.A * np.array(amb, F); Zc = np.where(m, s.Z, 0); w = gf(m.astype(F), aosize) + 1e-3; occ = np.clip((gf(Zc, aosize) / w - Zc) / (aosize * 2.2), 0, 1) * ao; k = (1 - .75 * occ)[..., None]
        for d, c, wr, p, sp in lights:
            d = nz(d); nl = N @ d; dif = np.clip((nl + wr) / (1 + wr), 0, 1) ** 1.25; H = nz(d + np.array([0, 0, 1], F)); q = np.clip(N @ H, 0, 1) ** p * sp * s.G; out += (s.A * dif[..., None] + q[..., None]) * np.array(c, F)
        f = (1 - np.clip(N[..., 2], 0, 1)) ** fres[1]
        if callable(fres[0]): out += f[..., None] * fres[0](N)
        else: out += f[..., None] * np.array(fres[0], F)
        return out * k
def over(bg, rgb, a): a = a[..., None]; return bg * (1 - a) + rgb * a
def blob(w, h, x, y, r, p=2.): Y, X = np.mgrid[0:h, 0:w].astype(F); return np.exp(-(np.hypot(X - x, Y - y) / r) ** p)[..., None]
def fog(w, h, s, sx=3): n = sum(gf(rng.standard_normal((h // 8 + 1, w // 8 + 1)).astype(F), (q / 8, q * sx / 8)) * q for q in (s, s / 2, s / 4)); n = (n - n.min()) / (np.ptp(n)); return np.asarray(Image.fromarray(n).resize((w, h), Image.BICUBIC))[..., None]
def grade(im, vig=.35, grain=.012):
    h, w = im.shape[:2]; br = np.maximum(im - .75, 0); im = im + .55 * gf(br, (w / 160, w / 160, 0)) + .35 * gf(br, (w / 45, w / 45, 0)); Y, X = np.mgrid[-1:1:h * 1j, -1:1:w * 1j].astype(F); im = im * (1 - vig * np.clip((X * X + Y * Y) / 2, 0, 1) ** 1.3)[..., None]
    im = np.where(im > .7, .7 + .3 * np.tanh((im - .7) / .3), im); im = np.clip(im, 0, 1) ** (1 / 1.12); return np.clip(im + rng.normal(0, grain, (h, w, 1)), 0, 1)
def bend(a, b, l0, l1, s): dx, dy = b[0] - a[0], b[1] - a[1]; D = min(math.hypot(dx, dy), (l0 + l1) * .999); c = (l0 * l0 + D * D - l1 * l1) / (2 * l0 * D); t = math.atan2(dy, dx) + s * math.acos(max(-1, min(1, c))); return (a[0] + l0 * math.cos(t), a[1] + l0 * math.sin(t))
RED = (.80, .045, .055)
def man(f, x, y, k, face=1, lean=0., tilt=0., hands=None, feet=None, col=(.86, .88, .92), scarf=None, knee=(1, 1), foot=(0, 0), elbow=1):
    """same proportions as the locked stickman: shoulder .42k and head .70k over the hip, head radius .155k"""
    R = lambda u, v: (x + face * (u * math.cos(lean) + v * math.sin(lean)) * k, y - (v * math.cos(lean) - u * math.sin(lean)) * k); sh, nk = R(0, .42), R(0, .5); hd = (nk[0] + face * math.sin(lean + tilt) * .2 * k, nk[1] - math.cos(lean + tilt) * .2 * k); o = dict(col=col); w = .047 * k
    for i, z in ((1, -.09), (0, .09)):
        Hp = (x, y, z * k * .5); ft = (feet[i][0], feet[i][1]); kn = bend((x, y), ft, .31 * k, .31 * k, -face * knee[i]); f.cap(Hp, (*kn, z * k), w * 1.12, w * 1.02, **o); f.cap((*kn, z * k), (*ft, z * k), w * 1.02, w * .95, **o); a = foot[i]; f.cap((ft[0] - face * .02 * k, ft[1] + .012 * k, z * k), (ft[0] + face * .12 * k * math.cos(a), ft[1] + .012 * k + .12 * k * math.sin(a), z * k), w * .98, w * .88, **o)
        el = bend(sh, hands[i], .3 * k, .3 * k, face * (elbow if np.isscalar(elbow) else elbow[i])); f.cap((*sh, z * k), (*el, z * k * 1.35), w * .95, w * .88, **o); f.cap((*el, z * k * 1.35), (*hands[i], z * k * 1.35), w * .88, w * .84, **o)
    f.cap((x, y, 0), (*sh, 0), .066 * k, .072 * k, **o); f.cap((*sh, 0), (*hd, 0), .05 * k, **o); f.cap((*hd, .02 * k), (*hd, .02 * k), .155 * k, **o)
    if scarf is not None:
        c = R(0, .47); o = dict(col=RED, gloss=.10); rs = .034 * k
        for q in range(3): f.path([(c[0] + (.104 - .008 * abs(q - 1)) * k * math.cos(t), c[1] - (q - .5) * .03 * k + .03 * k * math.sin(t) + face * lean * .06 * k * math.cos(t), .1 * k * math.sin(t) + .05 * k) for t in np.linspace(-.6, math.pi + .6, 16)], [rs] * 16, **o)
        P = np.array([(c[0] - face * .07 * k, c[1] - .005 * k, .1 * k)] + [(c[0] + u * k, c[1] + v * k, z * k) for u, v, z in scarf]); T = np.linspace(0, len(P) - 1, 40); Q = np.stack([np.interp(T, range(len(P)), P[:, j]) for j in range(3)], 1); Q = np.stack([gf(Q[:, j], 2.2, mode='nearest') for j in range(3)], 1); 
        for j in (-1, 1, 0): nrm = np.stack([-np.gradient(Q[:, 1]), np.gradient(Q[:, 0])], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-6; wd = np.linspace(.012, .034, 40) * k * j * (1 + .25 * np.sin(np.arange(40) * .33)); f.path([(a[0] + n_[0] * v, a[1] + n_[1] * v, a[2] + (3 if j == 0 else 0)) for a, n_, v in zip(Q, nrm, wd)], list(np.linspace(.024, .027, 40) * k), **o)
    return hd, sh
def text(im, s, x, y, size, font, tr, col, glow=0, foot=None):
    h, w = im.shape[:2]; f = ImageFont.truetype(font, size); W = sum(f.getlength(c) for c in s) + tr * (len(s) - 1); M = Image.new('L', (w, h)); d = ImageDraw.Draw(M); X = x - W / 2
    for c in s: d.text((X, y), c, fill=255, font=f, anchor='ls'); X += f.getlength(c) + tr
    m = np.asarray(M, F) / 255; im = im * (1 - .55 * np.clip(gf(m, size * .16) * 1.6, 0, 1))[..., None]; Xs = np.linspace(0, 1, w, dtype=F)[None, :, None]; c = np.array(col[0], F) * (1 - Xs) + np.array(col[1], F) * Xs if len(np.shape(col)) > 1 else np.array(col, F); return over(im, np.broadcast_to(c, im.shape), m) + glow * gf(m, size * .3)[..., None] * c
def banner(font):
    w, h = 2560, 1440; GY = 896; X = np.linspace(0, 1, w, dtype=F)[None, :, None]; Y = np.linspace(0, 1, h, dtype=F)[:, None, None]; sx, sy = 2010, 640
    cold, warm = np.array([.028, .045, .085], F), np.array([.36, .14, .07], F); u = np.clip((X - .42) / .55, 0, 1) ** 1.5; im = cold * (1 - u) + warm * u; im = im * (.45 + .75 * Y / (GY / h)); im = np.broadcast_to(im, (h, w, 3)).copy()
    im += blob(w, h, sx, sy, 720, 1.1) * np.array([1.0, .42, .15], F) * .95 + blob(w, h, sx, sy, 200, 1.5) * np.array([1.2, .85, .5], F) + blob(w, h, 330, 560, 560, 1.4) * np.array([.10, .16, .28], F) * .8
    fg = fog(w, h, 220); im = im * (.72 + .55 * fg)
    for j, (bl, mh, dk) in enumerate(((7, 330, .55), (3.2, 215, .28))):                              # city in haze
        M = np.zeros((h, w), F); x = -20
        while x < w: bw = int(rng.integers(46, 120)); bh = int(mh * (.35 + .65 * rng.random())); M[GY - bh:GY, max(x, 0):x + bw] = 1; x += bw + int(rng.integers(-6, 16))
        M = gf(M, bl); im = im * (1 - M[..., None] * (1 - dk) * (.95 - .35 * blob(w, h, sx, sy, 420, 1.6)))
        P = np.zeros((h, w, 3), F)
        for _ in range(150): a, b = int(rng.integers(0, w)), int(GY - rng.integers(12, mh)); P[b:b + 5, a:a + 4] += (np.array([1, .72, .38], F) if a > 900 or rng.random() > .5 else np.array([.5, .7, 1], F)) * (.4 + rng.random()) * (M[b - 8, a] > .9)
        im += gf(P, (bl * .5, bl * .5, 0)) * 2.2
    im += np.exp(-((Y * h - GY) / 90) ** 2) * (fog(w, h, 130, 5) * .22) * (cold * 5 * (1 - u) + warm * 2.4 * u)
    # the one who waits: a tall shape in the fog, two dim eyes
    k = 336; f = Fig(w, h); hp = (408, GY - .39 * k); hd, _ = man(f, *hp, k, 1, .62, .12, hands=[(668, GY - 206), (545, GY - 60)], feet=[(440, GY - 18), (312, GY - 18)], col=(.03, .03, .042)); r = f.shade((1, 1, 1), [((-.5, -.75, -.2), (1.5, .14, .16), .1, 20, .3), ((.95, .1, -.1), (.8, 1.5, 2.6), .1, 20, .12)], ((.34, .035, .06), 2.6)); im = over(im, r, f.a)
    for e in (.30, .70): ex, ey = hd[0] + (e * .15 + .008) * k, hd[1] + (.02 + .03 * e) * k; im += blob(w, h, ex, ey, 20, 1.2) * np.array([.75, .03, .04], F) + blob(w, h, ex, ey, 5.5, 3) * np.array([1.6, .45, .35], F)
    im = im + .035 * fog(w, h, 90, 4) * np.clip(1 - X * 4, 0, 1) * np.array([.5, .7, 1], F)
    # steps into the light
    st = [(1812 + i * 108, GY - 30 * (i + 1)) for i in range(9)]
    for x, y in st: im[y:GY, x:] = np.array([.050, .024, .022], F) + .10 * np.exp(-np.linspace(0, 1, GY - y, dtype=F)[:, None, None] * 3) * np.array([1, .42, .2], F); im[y:y + 4, x:] = [1.0, .58, .30]; im[y:GY, x:x + 2] = [.30, .13, .08]
    k = 268                                                                                      # one body, twice
    f = Fig(w, h); px, py = 664, GY - 140; bx = 738; f2 = Fig(w, h); f2.cap((bx + 58, GY - 88, -40), (bx - 84, GY - 88, -40), 9, col=(.10, .11, .14), gloss=.5); f2.cap((bx + 44, GY - 82, -40), (bx + 44, GY - 6, -40), 6, col=(.10, .11, .14)); f2.cap((bx - 68, GY - 82, -40), (bx - 68, GY - 6, -40), 6, col=(.10, .11, .14))
    hp = (bx + 4, GY - 106); ph = (hp[0] + 116, hp[1] - 66); hd, sh = man(f, *hp, k, 1, .30, .5, hands=[(ph[0] - 10, ph[1] + 20), (ph[0] - 6, ph[1] + 26)], feet=[(hp[0] + 78, GY - 14), (hp[0] + 54, GY - 14)], scarf=[(-.12, .10, .12), (-.16, .22, .12), (-.14, .35, .12)], elbow=1)
    cool = [((.8, .30, .50), (.50, .82, 1.25), .15, 40, .5), ((.1, -.95, .15), (.13, .17, .28), .3, 30, .3), ((-1, -.2, -.1), (.55, .05, .06), 0, 30, .3)]
    im += blob(w, h, ph[0], ph[1], 150, 1.2) * np.array([.16, .34, .62], F); r = f2.shade((.10, .12, .17), cool); im = over(im, r, f2.a); r = f.shade((.055, .075, .115), cool, ((.10, .16, .28), 2.5), aosize=9); im = over(im, r, f.a)
    for wd, c in ((13, (.012, .014, .02)), (5, (.85, 1.15, 1.6))):                                # the phone, side on, screen to his face
        q = Image.new('L', (w, h)); dx, dy = (0, 0) if wd > 9 else (-4, -2); ImageDraw.Draw(q).line([(ph[0] - 8 + dx, ph[1] + 24 + dy), (ph[0] + 18 + dx, ph[1] - 32 + dy)], fill=255, width=wd); im = over(im, np.broadcast_to(np.array(c, F), im.shape), gf(np.asarray(q, F) / 255, .6))
    f = Fig(w, h); k = 252; hp = (1806, GY - 146); man(f, *hp, k, 1, .20, -.10, hands=[(hp[0] + 104, hp[1] - 84), (hp[0] - 50, hp[1] - 22)], feet=[(1852, GY - 30 - 14), (1748, GY - 18)], foot=(0, .30), scarf=[(-.24, -.05, .1), (-.40, .03, .1), (-.55, -.06, .1), (-.68, .0, .1), (-.76, -.05, .1)], elbow=(1, -1))
    r = f.shade((.12, .085, .095), [((1, -.30, .12), (1.9, 1.05, .52), .12, 45, .9), ((-.6, -.6, .5), (.17, .22, .36), .35, 25, .35), ((.2, -1, .1), (.55, .26, .16), .1, 30, .2)], ((.55, .26, .12), 3), aosize=9); im = over(im, r, f.a)
    # wet ground mirrors all of it
    H = h - GY; src = im[GY - H if GY - H > 0 else 0:GY][::-1]; d = np.linspace(0, 1, H, dtype=F)[:, None, None]; rip = gf(rng.standard_normal((H, w)).astype(F), (1.2, 34)) * 26 * (.25 + d[..., 0]); yy, xx = np.mgrid[0:H, 0:w].astype(F); mir = np.stack([map_coordinates(gf(src[..., c], (3, 1)), [np.clip(yy + rip * 5, 0, H - 1), np.clip(xx + rip * 4, 0, w - 1)], order=1) for c in range(3)], -1); im[GY:] = mir * (.60 - .42 * d) + (cold * .30 * (1 - u) + warm * .12 * u); im[GY:GY + 3] *= .6
    R = Image.new('L', (w, h)); dr = ImageDraw.Draw(R)
    for _ in range(900): x = int(1500 * rng.random() ** 1.3); y = int(rng.integers(-40, h)); l = int(rng.integers(22, 64)); dr.line([(x, y), (x - l * .16, y + l)], fill=int(70 * (1 - x / 1500) * (.4 + rng.random())), width=1 if rng.random() < .8 else 2)
    im += gf(np.asarray(R, F) / 255, .6)[..., None] * np.array([.6, .75, 1], F) * 1.1
    D_ = np.zeros((h, w), F)
    for _ in range(170): D_[int(rng.integers(120, GY)), int(w * (1 - .42 * rng.random() ** 1.2)) - 1] = rng.random() * 26
    im += (gf(D_, 1.6) + gf(D_, 4) * 1.6)[..., None] * np.array([1, .62, .3], F)
    im = grade(im); im = text(im, 'TWO PATHS', 1300, 742, 170, font, 12, ((.80, .88, 1.0), (1.0, .93, .84)), .10); im = text(im, 'SAME START. DIFFERENT CHOICES.', 1300, 820, 43, font, 7, (.84, .82, .84)); return im
def avatar(_):
    w = h = 2160; cx, cy, r = 1080, 900, 660; X = np.linspace(0, 1, w, dtype=F)[None, :, None]; im = np.broadcast_to(np.array([.030, .012, .028], F) * (1 - X) + np.array([.20, .075, .035], F) * X, (h, w, 3)).copy()
    im += blob(w, h, 2020, 560, 1000, 1.3) * np.array([1.15, .50, .15], F) + blob(w, h, 150, 900, 760, 1.4) * np.array([.20, .008, .025], F); im *= .75 + .45 * fog(w, h, 320, 1.5)
    f = Fig(w, h); f.cap((cx, 2250, -260), (cx, 2600, -260), 560, 600); f.cap((cx, cy, 0), (cx, cy, 0), r)
    # scarf: folds wound round the neck, one end down the chest
    o = dict(col=RED, gloss=.06, fold=.42); n = 260; T = np.linspace(-.8, math.pi + .8, n)
    for ry, rr, th, z, tl, p0 in ((1960, 700, 190, 0, -40, 1.), (1610, 560, 165, 60, 46, 3.), (1770, 650, 185, 120, -34, 0.)): f.path([(cx + rr * math.cos(t), ry + 105 * math.sin(t) + tl * math.cos(t), z + 330 * math.sin(t)) for t in T], [th * (1 + .07 * math.sin(2.6 * t + p0)) for t in T], ph=[p0 + 2.2 * math.sin(1.4 * t + p0) for t in T], **o)
    u = np.linspace(0, 1, 160); f.path([(1400 + 150 * a + 26 * math.sin(4 * a), 1700 + 670 * a, 330 + 240 * min(1, a * 4)) for a in u], [128 + 70 * a for a in u], ph=[1.5 + 1.6 * a for a in u], **o)
    edge = lambda N: (np.clip(-N[..., :1], 0, 1) * np.array([2.3, .06, .10], F) + np.clip(N[..., :1], 0, 1) * np.array([1.3, .75, .35], F))
    sh = f.shade((.012, .010, .018), [((.90, -.34, .12), (1.75, 1.45, 1.18), .0, 60, .30), ((.45, -.75, .5), (.10, .09, .09), .0, 260, 5), ((-1, -.05, -.35), (.9, .02, .05), 0, 30, .3)], (edge, 4.2), ao=.8, aosize=40); im = over(im, sh, f.a)
    ex, ey = cx - .40 * r, cy + .02 * r; im += blob(w, h, ex, ey, 170, 1.1) * np.array([.55, .008, .03], F); Y_, X_ = np.mgrid[0:h, 0:w].astype(F); E = np.clip((1 - np.hypot((X_ - ex) / 128, ((Y_ - ey) - .20 * (X_ - ex)) / 46)) * 9, 0, 1)[..., None]; im = im * (1 - E) + E * np.array([1.7, .34, .30], F)
    im = grade(im, .25, .008); return np.asarray(Image.fromarray((im * 255).astype(np.uint8)).resize((1080, 1080), Image.LANCZOS), F) / 255
if __name__ == '__main__': Image.fromarray((np.clip({'banner': banner, 'avatar': avatar}[sys.argv[1]](sys.argv[3]), 0, 1) * 255).astype(np.uint8)).save(sys.argv[2])
