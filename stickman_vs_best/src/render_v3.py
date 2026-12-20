#!/usr/bin/env python3
"""
WHO BECOMES THE BEST?  --  Talent vs Hard Work vs Consistency
Cinematic stick-figure VS animation, procedurally rendered (Pycairo + OpenCV + NumPy + FFmpeg).
1080x1920 @ 60 fps, 44 s, silent H.264.
v3: full visual redesign (Anton + Barlow Condensed, glass lane cards, neon floor, live ranking bars replacing the line graph, glass day pill).
v2: Bebas Neue font, 3-sample motion blur, floor shadow + reflection, shorts/sneakers/deltoid.
Usage:
  python3 render.py keyframes OUTDIR t1 t2 ...     # PNG previews
  python3 render.py video OUT.mp4                  # full render
"""
import math, os, sys, subprocess, random
import numpy as np, cairo, cv2

W, H, FPS, DUR = 1080, 1920, 60, 44.0

# ---------------------------------------------------------------- palette
WHITE = (0.9608, 0.9647, 0.9804)      # #F5F6FA
BG    = (0.0196, 0.0196, 0.0314)      # #050508
GOLD  = (0.96, 0.74, 0.27)
AMBER = (1.00, 0.64, 0.24)
RED   = (0.92, 0.13, 0.17)
GREY  = (0.40, 0.41, 0.46)
INK   = (0.05, 0.05, 0.08)
BALL  = (0.86, 0.50, 0.17)

# ---------------------------------------------------------------- helpers
def clamp(x, a=0.0, b=1.0): return a if x < a else b if x > b else x
def lerp(a, b, t): return a + (b - a) * t
def lerp2(a, b, t): return (a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t)
def ss(x): x = clamp(x); return x*x*(3-2*x)                       # smoothstep
def eio(x): x = clamp(x); return -(math.cos(math.pi*x)-1)/2         # easeInOutSine
def eoc(x): x = clamp(x); return 1-(1-x)**3                         # easeOutCubic
def eic(x): x = clamp(x); return x**3                               # easeInCubic
def mix(c1, c2, t): return tuple(lerp(a, b, t) for a, b in zip(c1, c2))
def hash01(i): return (math.sin(i*127.1+311.7)*43758.5453) % 1.0

def kf(t, pts):
    if t <= pts[0][0]: return pts[0][1]
    for (t0, v0), (t1, v1) in zip(pts, pts[1:]):
        if t < t1: return lerp(v0, v1, eio((t-t0)/(t1-t0)))
    return pts[-1][1]

HANDLE = "@Two_PathsStories"   # channel watermark (added to every video)

# ---------------------------------------------------------------- story timing
DAY_PTS = [(0, 1), (8.0, 1), (18.3, 60), (26.6, 150), (31.0, 200), (38.5, 365), (DUR, 365)]
def day_of(t):
    for (t0, d0), (t1, d1) in zip(DAY_PTS, DAY_PTS[1:]):
        if t < t1: return lerp(d0, d1, (t-t0)/(t1-t0)) if t > t0 else d0
    return DAY_PTS[-1][1]

def skill_T(d): return 40 + 15*(1-math.exp(-min(d, 60)/25))
def skill_H(d): dd = min(d, 150); return 8 + 72*(1-(1-dd/150)**1.5)
def skill_C(d): return 5 + 94/(1+math.exp(-(d-138)/45))

T_QUIT_TALENT, T_BURN, T_CROSS = 17.6, 26.5, 31.0
SLOW_A, SLOW_B, SLOW_K = 36.0, 40.6, 0.35         # slow-motion window on Consistency lane
T_END_CARD = 40.9

# ---------------------------------------------------------------- 2-bone IK (y-up)
def ik2(root, target, l1, l2, pref):
    rx, ry = root; dx, dy = target[0]-rx, target[1]-ry
    d = math.hypot(dx, dy); dmax = (l1+l2)*0.998
    if d > dmax: dx, dy, d = dx*dmax/d, dy*dmax/d, dmax
    d = max(d, abs(l1-l2)+1e-3)
    a = (l1*l1 - l2*l2 + d*d)/(2*d); h = math.sqrt(max(l1*l1-a*a, 0))
    ux, uy = dx/d, dy/d; mx, my = rx+ux*a, ry+uy*a
    c1 = (mx-uy*h, my+ux*h); c2 = (mx+uy*h, my-ux*h)
    if pref == 'fwd':  c = c1 if c1[0] > c2[0] else c2
    elif pref == 'down': c = c1 if c1[1] < c2[1] else c2
    else: c = c1 if c1[0] < c2[0] else c2
    return c, (rx+dx, ry+dy)

# ---------------------------------------------------------------- characters
LT, TH, SH, UA, FA, NECK = 55.0, 40.0, 40.0, 30.0, 28.0, 7.0
HANG_N, HANG_F = (8, -54), (-6, -52)
FOOT_N, FOOT_F = (16, 0), (-12, 0)
RIM_X, RIM_Y, RIM_R, BALL_R = 397.0, 250.0, 21.0, 13.0
GRAV, T_AIM = 1900.0, 0.78

STYLE = {
    'talent': dict(crouch=64, lc=0.16, sc=1.07, wf=0.88, hr=13.5, ht0=-0.18),
    'hard':   dict(crouch=47, lc=0.44, sc=0.97, wf=1.22, hr=15.0, ht0=0.05),
    'cons':   dict(crouch=57, lc=0.30, sc=1.00, wf=1.00, hr=14.0, ht0=0.0),
}

def shoulder(p):
    return (p['hx'] + LT*math.sin(p['lean']), p['hy'] + LT*math.cos(p['lean']))

def base_pose(style):
    return dict(hx=0.0, hy=75.0, lean=0.04, ht=STYLE[style]['ht0'], nh=HANG_N, fh=HANG_F,
                nf=FOOT_N, ff=FOOT_F, ball=None)

S0 = shoulder(dict(hx=0, hy=75, lean=0.10))
B_PEAK_REL = (40 - S0[0], 109 - S0[1])
B_CHEST = (24, -20)
B_REL = (28, 38)

def cycle_pose(style, tau, t, tremor=0.0):
    st = STYLE[style]; p = base_pose(style); crouch, lc = st['crouch'], st['lc']
    tau = clamp(tau, 0, 2.0)
    if tau < 0.35:
        ball = (lerp(-380, 40, eoc(tau/0.35)), 13.0)
        w = ss((tau-0.27)/0.08)
        p['lean'] = lerp(0.04, 0.10, w)
        S = shoulder(p); tgt = (38 - S[0], 124 - S[1])
        p['nh'] = lerp2(HANG_N, tgt, w); p['ball'] = ball
    elif tau < 1.10:
        u = (tau-0.35)/0.3; f = u-int(u)
        cy = 13 + 96*(1-(2*f-1)**2); p['lean'] = 0.10
        S = shoulder(p); hy = max(cy+13+2, 112)
        p['nh'] = (38 - S[0], hy - S[1]); p['ball'] = (40.0, cy)
        w2 = ss((tau-0.92)/0.18)
        if style != 'talent':
            p['fh'] = lerp2(HANG_F, (40-S[0]+7, 109-S[1]-2), w2)
        else:
            p['fh'] = lerp2(HANG_F, (12, -48), w2)
    elif tau < 1.32:
        e = eio((tau-1.10)/0.22)
        p['hy'] = lerp(75, crouch, e); p['lean'] = lerp(0.10, lc, e); p['hx'] = -6*e
        S = shoulder(p); br = lerp2(B_PEAK_REL, B_CHEST, e)
        p['ball'] = (S[0]+br[0], S[1]+br[1])
        if style == 'talent':
            p['nh'] = (br[0]-3, br[1]-11); p['fh'] = (12, -48)
        else:
            p['nh'] = (br[0]-8, br[1]-6); p['fh'] = (br[0]+6, br[1]-3)
    elif tau < 1.62:
        u = (tau-1.32)/0.30; e = u**1.4
        p['hy'] = lerp(crouch, 80, e); p['lean'] = lerp(lc, 0.03, e); p['hx'] = lerp(-6, 0, e)
        S = shoulder(p); br = lerp2(B_CHEST, B_REL, e)
        p['ball'] = (S[0]+br[0], S[1]+br[1])
        if style == 'talent':
            p['nh'] = (br[0]-3, br[1]-11); p['fh'] = (12, -48)
        else:
            p['nh'] = (br[0]-8, br[1]-6); p['fh'] = (br[0]+6, br[1]-3)
    else:
        v = (tau-1.62)/0.38
        p['hy'] = lerp(80, 75, eio(v)); p['lean'] = lerp(0.03, 0.04, v); p['hx'] = 0
        e1 = eoc(v/0.22); e2 = eio((v-0.45)/0.55)
        reach = lerp2((20, 32), (37, 50), e1)
        p['nh'] = lerp2(reach, HANG_N, e2)
        g = eio(v/0.7)
        if style == 'talent':
            p['fh'] = (12, -48)
        else:
            p['fh'] = lerp2((34, 35), HANG_F, g)
        if style == 'talent': p['ht'] = lerp(st['ht0'], -0.32, ss(v/0.3)*(1-ss((v-0.7)/0.3)*0.5))
    # breathing
    p['hy'] += 0.8*math.sin(2*math.pi*0.55*t)
    if tremor > 0:
        k = tremor
        p['hy'] += 0.5*k*math.sin(2*math.pi*13*t)
        p['nh'] = (p['nh'][0] + k*math.sin(2*math.pi*11*t+1), p['nh'][1] + k*math.sin(2*math.pi*9*t))
        p['fh'] = (p['fh'][0] + k*math.sin(2*math.pi*10*t+2), p['fh'][1] + k*math.sin(2*math.pi*12*t))
        p['ht'] += 0.02*k*math.sin(2*math.pi*8*t)
    return p

def sit_pose(kind):
    if kind == 'proud':
        p = dict(hx=-34, hy=10, lean=-0.12, ht=-0.28, nf=FOOT_N, ff=FOOT_F, ball=None)
        S = shoulder(p); p['nh'] = (-62-S[0], 2-S[1]); p['fh'] = (-70-S[0], 1-S[1]); return p
    if kind == 'shrug':
        p = base_pose('talent'); p['nh'] = (14, -34); p['fh'] = (-2, -36); p['ht'] = -0.12; p['hy'] = 73; return p
    if kind == 'bent':
        p = dict(hx=-4, hy=62, lean=0.85, ht=0.6, nf=FOOT_N, ff=FOOT_F, ball=None)
        S = shoulder(p); p['nh'] = (24-S[0], 40-S[1]); p['fh'] = (18-S[0], 38-S[1]); return p
    p = dict(hx=-30, hy=9, lean=0.75, ht=0.85, nf=FOOT_N, ff=FOOT_F, ball=None)       # slump
    S = shoulder(p); p['nh'] = (36-S[0], 12-S[1]); p['fh'] = (28-S[0], 9-S[1]); return p

def blend(a, b, w):
    o = dict(b)
    for k in ('hx', 'hy', 'lean', 'ht'): o[k] = lerp(a[k], b[k], w)
    for k in ('nh', 'fh', 'nf', 'ff'): o[k] = lerp2(a[k], b[k], w)
    o['ball'] = None
    return o

# ---------------------------------------------------------------- ball flight simulation
def sim_flight(rx, ry, vx, vy, dt=1/960.0, tmax=4.6):
    x, y = rx, ry; t = 0.0; pts = []; events = []; made = None; k = 0
    rim = [(RIM_X-RIM_R, RIM_Y), (RIM_X+RIM_R, RIM_Y)]; xb = RIM_X+RIM_R+8
    prev_y = y; n = int(tmax/dt)
    for i in range(n):
        if i % 8 == 0: pts.append((x, y))
        vy -= GRAV*dt; x += vx*dt; y += vy*dt; t += dt
        for (px, py) in rim:
            dx, dy = x-px, y-py; d = math.hypot(dx, dy)
            if d < BALL_R+3.5:
                nx, ny = dx/max(d, 1e-6), dy/max(d, 1e-6)
                x, y = px+nx*(BALL_R+3.5), py+ny*(BALL_R+3.5)
                vn = vx*nx+vy*ny
                if vn < 0:
                    vx -= 1.5*vn*nx; vy -= 1.5*vn*ny; vx *= 0.97
                    events.append((t, 'rim', px, py))
        if x+BALL_R > xb and RIM_Y-32 < y < RIM_Y+82 and vx > 0:
            x = xb-BALL_R; vx = -vx*0.55; vy *= 0.9; events.append((t, 'board', xb, y))
        if made is None and prev_y > RIM_Y >= y and abs(x-RIM_X) < RIM_R-4 and vy < 0:
            made = t
        if made is not None and RIM_Y-52 < y < RIM_Y:
            vx *= math.exp(-14*dt); vy *= math.exp(-1.6*dt); vx += -(x-RIM_X)*90*dt
        if y <= BALL_R:
            y = BALL_R
            if vy < 0:
                vy = -vy*0.62; vx *= 0.82
                if abs(vy) < 45: vy = 0
        if y <= BALL_R+0.5 and vy == 0: vx *= math.exp(-1.2*dt)
        prev_y = y
    swish = made is not None and not any(e[1] in ('rim', 'board') and e[0] < made+0.05 for e in events)
    return dict(pts=pts, made=made, events=events, swish=swish)

def plan_shot(rx, ry, want, rng):
    for _ in range(400):
        if want == 'swish':      ex, ey = rng.gauss(0, 2.0), rng.gauss(0, 2.5)
        elif want == 'make':     ex, ey = rng.gauss(0, 6), rng.gauss(0, 7)
        elif want == 'miss_rim': ex, ey = rng.gauss(0, 14), rng.gauss(0, 12)
        else:                    ex, ey = rng.gauss(-48, 8), rng.gauss(-34, 8)
        tx, ty = RIM_X+ex, RIM_Y+ey
        vx = (tx-rx)/T_AIM; vy = ((ty-ry)+0.5*GRAV*T_AIM**2)/T_AIM
        s = sim_flight(rx, ry, vx, vy)
        ev = bool(s['events'])
        ok = {'swish': s['swish'], 'make': s['made'] is not None and not s['swish'] or (s['made'] is not None),
              'miss_rim': s['made'] is None and any(e[1] in ('rim', 'board') for e in s['events']),
              'miss_short': s['made'] is None}[want]
        if want == 'make' and s['swish']: ok = False
        if ok: return s
    return s

# ---------------------------------------------------------------- lanes
class Lane:
    def __init__(s, idx, name, style, base, Lc, N, cx, outcomes):
        s.idx, s.name, s.style = idx, name, style
        s.base, s.Lc, s.N, s.cx = base, Lc, N, cx
        s.T = 270 + 390*idx; s.G = s.T + 345
        s.speed = 2.0/Lc; s.sc = STYLE[style]['sc']; s.outcomes = outcomes
        rng = random.Random(1000+idx*77)
        p = cycle_pose(style, 1.619, 0)
        rel = (p['ball'][0]*s.sc, p['ball'][1]*s.sc)
        s.release_local = rel
        s.cycles = []
        for n in range(N):
            c0 = base + n*Lc
            s.cycles.append(dict(c0=c0, rel_c=c0+1.62/s.speed, sim=plan_shot(rel[0], rel[1], outcomes[n], rng)))
    # lane clock (slow-mo on Consistency)
    def clock(s, t):
        if s.style != 'cons': return t
        if t < SLOW_A: return t
        if t < SLOW_B: return SLOW_A + SLOW_K*(t-SLOW_A)
        return SLOW_A + SLOW_K*(SLOW_B-SLOW_A) + (t-SLOW_B)
    def real_of_clock(s, c):
        if s.style != 'cons': return c
        c1 = SLOW_A + SLOW_K*(SLOW_B-SLOW_A)
        if c < SLOW_A: return c
        if c < c1: return SLOW_A + (c-SLOW_A)/SLOW_K
        return SLOW_B + (c-c1)

def build_lanes():
    talent_out = ['make', 'make', 'miss_rim', 'make', 'miss_rim', 'make', 'swish', 'miss_rim', 'make', 'miss_rim']
    r = random.Random(5)
    hard_out = []
    for n in range(19):
        d = day_of(max(0, (-0.2+n*1.4)))
        sk = skill_H(max(1, 1 + (n/18)*149))
        hard_out.append('make' if r.random() < 0.12+0.82*(sk/100)**1.3 else r.choice(['miss_rim', 'miss_short']))
    hard_out[0] = 'miss_short'; hard_out[1] = 'miss_rim'; hard_out[18] = 'miss_short'
    cons_out = []
    for n in range(19):
        dd = 1 + (n/18)*364
        sk = skill_C(dd)
        cons_out.append('make' if r.random() < 0.15+0.82*(sk/100)**1.1 else r.choice(['miss_rim', 'miss_short']))
    cons_out[0] = 'swish'; cons_out[18] = 'swish'; cons_out[17] = 'swish'
    return [Lane(0, 'TALENT', 'talent', -0.4, 1.8, 10, 340, talent_out),
            Lane(1, 'HARD WORK', 'hard', -0.2, 1.4, 19, 340, hard_out),
            Lane(2, 'CONSISTENCY', 'cons', -1.1, 2.0, 19, 340, cons_out)]
LANES = build_lanes()

def lane_pose(L, t):
    """returns pose dict (unscaled local) for lane at real time t"""
    c = L.clock(t)
    n = int(math.floor((c-L.base)/L.Lc)); n = max(0, min(L.N-1, n))
    c0 = L.base + n*L.Lc; tau = (c-c0)*L.speed
    tr = 0.0
    if L.style == 'hard':
        tr = 0.5 + 3.0*ss((day_of(t)-20)/130)
    p = cycle_pose(L.style, tau, t, tr)
    if L.style == 'talent' and t >= T_QUIT_TALENT:
        q = t - T_QUIT_TALENT; idle = cycle_pose('talent', 2.0, t)
        shr = sit_pose('shrug'); sit = sit_pose('proud')
        if q < 0.5:   p = blend(idle, shr, eio(q/0.5))
        elif q < 1.0: p = shr
        else:         p = blend(shr, sit, eio((q-1.0)/1.0))
        p['hy'] += 0.5*math.sin(2*math.pi*0.4*t)
    if L.style == 'hard' and t >= T_BURN:
        q = t - T_BURN; idle = cycle_pose('hard', 2.0, t, 3.5)
        bent = sit_pose('bent'); slump = sit_pose('slump')
        if q < 0.6: p = blend(idle, bent, eio(q/0.6))
        elif q < 1.0: p = bent
        else: p = blend(bent, slump, eio((q-1.0)/1.0))
        if q > 2.0: p['hy'] += 0.9*math.sin(2*math.pi*0.9*t)
    if L.style == 'cons' and t > 38.6:
        p['ht'] -= 0.14*ss((t-38.6)/1.2)
    return p

def solve(L, p):
    sc = L.sc; cx, G = L.cx, L.G
    def W(x, y): return (cx + x*sc, G - y*sc)
    S = shoulder(p); hip = (p['hx'], p['hy'])
    th = p['lean']*0.4 + p['ht']
    Nk = (S[0]+NECK*math.sin(p['lean']*0.5+p['ht']*0.3), S[1]+NECK*math.cos(p['lean']*0.5+p['ht']*0.3))
    hr = STYLE[L.style]['hr']
    Hc = (Nk[0]+(hr+1)*math.sin(th), Nk[1]+(hr+1)*math.cos(th))
    J = dict(hip=W(*hip), S=W(*S), N=W(*Nk), Hc=W(*Hc), th=th, hr=hr)
    for key, hk, ft in (('n', 'nh', 'nf'), ('f', 'fh', 'ff')):
        tgt = (S[0]+p[hk][0], S[1]+p[hk][1])
        e, h = ik2(S, tgt, UA, FA, 'down'); J[key+'_arm'] = (W(*S), W(*e), W(*h))
        ank = (p[ft][0], p[ft][1]+6)
        k, a = ik2(hip, ank, TH, SH, 'fwd'); J[key+'_leg'] = (W(*hip), W(*k), W(*a))
        J[key+'_toe'] = W(ank[0]+15, 3)
    J['ball_hold'] = W(*p['ball']) if p['ball'] else None
    return J

# ---------------------------------------------------------------- text
FONT = "Bebas Neue"      # install assets/fonts/BebasNeue-Regular.ttf (fc-cache); falls back to default sans if missing
FONT_SCALE = 1.12
# ---------------------------------------------------------------- drawing primitives
def limb(ctx, p0, p1, w0, w1, col):
    dx, dy = p1[0]-p0[0], p1[1]-p0[1]; Ln = math.hypot(dx, dy)
    ctx.set_source_rgb(*col)
    if Ln > 1e-6:
        nx, ny = -dy/Ln, dx/Ln
        ctx.move_to(p0[0]+nx*w0/2, p0[1]+ny*w0/2); ctx.line_to(p1[0]+nx*w1/2, p1[1]+ny*w1/2)
        ctx.line_to(p1[0]-nx*w1/2, p1[1]-ny*w1/2); ctx.line_to(p0[0]-nx*w0/2, p0[1]-ny*w0/2); ctx.close_path(); ctx.fill()
    ctx.arc(p0[0], p0[1], w0/2, 0, 6.2832); ctx.fill()
    ctx.arc(p1[0], p1[1], w1/2, 0, 6.2832); ctx.fill()

def draw_figure(ctx, L, J, gry):
    st = L.style; wf = STYLE[st]['wf']*1.2; sc = L.sc
    base = mix(WHITE, GREY, gry); shade = tuple(c*0.72 for c in base); dark = tuple(c*0.84 for c in base)
    if L.style == 'cons':
        base = mix(base, (1.0, 0.93, 0.93), 0.0)
    def leg(key, col):
        h, k, a = J[key+'_leg']; toe = J[key+'_toe']
        limb(ctx, h, k, 14*wf*sc, 10.5*wf*sc, col); limb(ctx, k, a, 10.5*wf*sc, 7.5*wf*sc, col)
        limb(ctx, a, toe, 9*sc, 7.5*sc, col)
        limb(ctx, (a[0]-1, a[1]+3.6*sc), (toe[0], toe[1]+3.2*sc), 3.2*sc, 3.2*sc, (0.16, 0.17, 0.22) if gry < 0.5 else (0.14, 0.14, 0.17))
        short_c = mix((0.13, 0.14, 0.19), (0.25, 0.26, 0.30), gry)
        limb(ctx, h, lerp2(h, k, 0.46), 15.5*wf*sc, 13.5*wf*sc, short_c)
    def arm(key, col, band=False):
        s, e, h = J[key+'_arm']
        limb(ctx, s, e, 10*wf*sc, 8*wf*sc, col); limb(ctx, e, h, 8*wf*sc, 6*wf*sc, col)
        if band:
            dx, dy = h[0]-e[0], h[1]-e[1]; Ln = math.hypot(dx, dy) or 1
            ux, uy = dx/Ln, dy/Ln
            limb(ctx, (h[0]-ux*9, h[1]-uy*9), (h[0]-ux*3, h[1]-uy*3), 9.5*sc, 9.5*sc, (0.20, 0.22, 0.28))
    leg('f', shade); arm('f', shade, st == 'hard')
    # torso (shaded back, lit front)
    hip, S = J['hip'], J['S']
    limb(ctx, (hip[0]-1.6, hip[1]), (S[0]-1.6, S[1]), 15*wf*sc, 24*wf*sc, dark)
    limb(ctx, hip, S, 14*wf*sc, 22.5*wf*sc, base)
    limb(ctx, hip, lerp2(hip, S, 0.16), 16*wf*sc, 15*wf*sc, mix((0.13, 0.14, 0.19), (0.25, 0.26, 0.30), gry))
    ctx.set_source_rgb(*base); ctx.arc(S[0]-1.0, S[1]+1.5, 8.2*wf*sc, 0, 6.2832); ctx.fill()
    leg('n', base)
    # neck + head
    N, Hc, hr = J['N'], J['Hc'], J['hr']
    limb(ctx, S, N, 7.5*sc, 6.5*sc, base)
    ctx.set_source_rgb(*dark); ctx.arc(Hc[0]-1.8, Hc[1], hr, 0, 6.2832); ctx.fill()
    ctx.set_source_rgb(*base); ctx.arc(Hc[0]+0.8, Hc[1], hr-0.8, 0, 6.2832); ctx.fill()
    th = J['th']
    ux, uy = math.sin(th), -math.cos(th)         # head 'up' in screen coords
    rx, ry = math.cos(th), math.sin(th)          # head 'right'
    if st == 'talent':
        hh = 5.0; half = math.sqrt(max(hr*hr-hh*hh, 1))
        c0 = (Hc[0]+ux*hh, Hc[1]+uy*hh)
        gcol = mix(GOLD, GREY, gry)
        ctx.set_source_rgb(*gcol); ctx.set_line_width(4.6); ctx.set_line_cap(cairo.LineCap.ROUND)
        ctx.move_to(c0[0]-rx*half, c0[1]-ry*half); ctx.line_to(c0[0]+rx*half, c0[1]+ry*half); ctx.stroke()
        for k in (0, 1):
            ctx.set_line_width(3.0)
            ctx.move_to(c0[0]-rx*half, c0[1]-ry*half)
            ctx.line_to(c0[0]-rx*(half+10+k*4)-ux*(3-k*7)+ 0, c0[1]-ry*(half+10+k*4)-uy*(3-k*7)+2*k)
            ctx.stroke()
    if st == 'cons':
        capc = mix((0.16, 0.17, 0.21), GREY, gry*0.5); R = hr+1.6
        base_c = (Hc[0]+ux*2.5, Hc[1]+uy*2.5)
        ctx.set_source_rgb(*capc)
        ctx.new_path()
        for i in range(0, 19):
            a = math.pi*i/18
            px = base_c[0] + rx*math.cos(a)*R + ux*math.sin(a)*R*0.95
            py = base_c[1] + ry*math.cos(a)*R + uy*math.sin(a)*R*0.95
            (ctx.move_to if i == 0 else ctx.line_to)(px, py)
        ctx.close_path(); ctx.fill_preserve(); ctx.set_source_rgba(*WHITE, 0.55); ctx.set_line_width(1.2); ctx.stroke()
        ctx.set_source_rgb(*capc); ctx.set_line_width(4.4); ctx.set_line_cap(cairo.LineCap.ROUND)
        ctx.move_to(base_c[0]+rx*R*0.7, base_c[1]+ry*R*0.7); ctx.line_to(base_c[0]+rx*(R+10), base_c[1]+ry*(R+10)); ctx.stroke()
    arm('n', base, st == 'hard')

def draw_ball(ctx, x, y, rot, alpha=1.0, r=BALL_R):
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot)
    ctx.set_source_rgba(*BALL, alpha); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill()
    ctx.set_source_rgba(0.12, 0.06, 0.02, alpha*0.9); ctx.set_line_width(1.5)
    ctx.arc(0, 0, r-0.7, 0, 6.2832); ctx.stroke()
    ctx.move_to(-r, 0); ctx.line_to(r, 0); ctx.stroke(); ctx.move_to(0, -r); ctx.line_to(0, r); ctx.stroke()
    ctx.arc(-r*1.15, 0, r*0.85, -0.9, 0.9); ctx.stroke(); ctx.arc(r*1.15, 0, r*0.85, math.pi-0.9, math.pi+0.9); ctx.stroke()
    ctx.restore()
    ctx.set_source_rgba(1, 0.85, 0.6, 0.22*alpha); ctx.arc(x+3, y-4, r*0.45, 0, 6.2832); ctx.fill()

# ---------------------------------------------------------------- lane state helpers
def lane_grey(L, t):
    if L.style == 'talent': return ss((t-17.9)/0.9)
    if L.style == 'hard': return ss((t-27.3)/1.2)
    return 0.0

def lane_lamp(L, t):
    if L.style == 'talent': return lerp(0.9, 0.12, ss((t-17.7)/1.0))
    if L.style == 'hard':
        if t < T_BURN: return 0.9
        q = t-T_BURN
        if q < 0.9: return 0.9*(0.5+0.5*math.copysign(1, math.sin(q*46)))*(1-q/0.9) + 0.1
        return 0.06
    return 0.9 + 0.5*ss((t-33)/6.5)

def ball_states(L, t):
    """list of (x,y,rot,alpha) in world coords for all live balls"""
    c = L.clock(t); out = []; cx, G = L.cx, L.G
    nmax = int(math.floor((c-L.base)/L.Lc))
    for n in range(max(0, nmax-3), min(L.N-1, nmax)+1):
        cy = L.cycles[n]; c0 = cy['c0']; tau = (c-c0)*L.speed
        if tau < 0: continue
        if c < cy['rel_c']:
            p = cycle_pose(L.style, tau, t)
            if p['ball'] is None: continue
            bx, by = p['ball'][0]*L.sc, p['ball'][1]*L.sc
            rot = bx/BALL_R if tau < 0.35 else 0.0
            out.append((cx+bx, G-by, rot, 1.0))
        else:
            ft = c - cy['rel_c']
            pts = cy['sim']['pts']; i = ft*120.0
            if i >= len(pts)-1: continue
            i0 = int(i); f = i-i0
            x = lerp(pts[i0][0], pts[i0+1][0], f); y = lerp(pts[i0][1], pts[i0+1][1], f)
            alpha = 1.0 - ss((ft-2.4)/0.8)
            if alpha <= 0.01: continue
            out.append((cx+x, G-y, ft*9.0, alpha))
    return out

def all_events():
    """(t_real, wx, wy, kind) for sparks"""
    ev = []
    for L in LANES:
        for cy in L.cycles:
            s = cy['sim']
            if s['made'] is not None:
                tr = L.real_of_clock(cy['rel_c']+s['made'])
                ev.append((tr, L.cx+RIM_X, L.G-RIM_Y+8, 'swish' if s['swish'] else 'make', L.idx))
            for (te, kind, px, py) in s['events']:
                ev.append((L.real_of_clock(cy['rel_c']+te), L.cx+px, L.G-py, 'tink', L.idx))
    return ev
EVENTS = all_events()

# ---------------------------------------------------------------- camera
CAM = [
 (0.0, 540, 1215, 1.8, 0), (0.45, 540, 1215, 1.8, 0), (1.15, 737, 1170, 2.6, 0), (1.9, 737, 1170, 2.6, 0), (3.5, 540, 960, 1.0, 0), (4.2, 540, 960, 1.0, 0),
 (4.7, 430, 560, 1.45, 0), (5.9, 430, 560, 1.45, 0), (6.4, 430, 950, 1.45, 0), (7.4, 430, 950, 1.45, 0),
 (7.9, 430, 1340, 1.45, 0), (8.6, 430, 1340, 1.45, 0), (9.6, 540, 960, 1.0, 0),
 (11.2, 540, 960, 1.0, 0), (13.0, 420, 560, 1.28, 0), (15.4, 420, 560, 1.28, 0), (16.8, 540, 900, 1.1, 0),
 (17.4, 385, 520, 1.6, 0), (19.8, 385, 520, 1.6, 0), (21.2, 540, 960, 1.0, 0),
 (23.0, 540, 960, 1.0, 0), (24.8, 420, 1100, 1.28, 0), (26.3, 395, 960, 1.55, 0), (27.4, 382, 980, 1.65, -3.5),
 (29.0, 385, 980, 1.6, -3.5), (30.1, 540, 960, 1.0, 0), (32.0, 540, 960, 1.0, 0),
 (33.4, 420, 1250, 1.2, 0), (35.4, 385, 1240, 1.3, 0), (36.0, 400, 1290, 1.9, 0), (37.3, 400, 1280, 2.1, 0),
 (38.9, 737, 1170, 2.4, 0), (40.4, 737, 1170, 2.4, 0), (42.3, 540, 960, 1.0, 0), (DUR, 540, 960, 1.0, 0)]

def camera(t):
    if t <= CAM[0][0]: return CAM[0][1:]
    for a, b in zip(CAM, CAM[1:]):
        if t < b[0]:
            e = eio((t-a[0])/(b[0]-a[0]))
            return (lerp(a[1], b[1], e), lerp(a[2], b[2], e), math.exp(lerp(math.log(a[3]), math.log(b[3]), e)), lerp(a[4], b[4], e))
    return CAM[-1][1:]

DIMS = [
 [(0, .9), (1.9, .9), (3.3, 0), (4.2, 0), (4.7, 0), (5.9, 0), (6.4, .7), (8.0, .7), (8.6, 0), (23, 0), (24.8, .5), (26.3, .6), (29.5, .6), (30.4, 0),
  (32.6, 0), (33.6, .7), (40.5, .7), (41.6, 0), (DUR, 0)],
 [(0, .9), (1.9, .9), (3.3, 0), (4.2, 0), (4.7, .7), (5.9, .7), (6.4, 0), (7.4, 0), (7.9, .7), (8.6, 0), (11.2, 0), (12.6, .5), (19.8, .5), (21.2, 0), (23, 0), (30.4, 0),
  (32.6, 0), (33.6, .7), (40.5, .7), (41.6, 0), (DUR, 0)],
 [(0, 0), (4.2, 0), (4.7, .7), (6.4, .7), (7.4, .7), (7.9, 0), (8.6, 0), (11.2, 0), (12.6, .5), (19.8, .5), (21.2, 0),
  (23, .5), (24.8, .5), (26.3, .6), (29.5, .6), (30.4, 0), (DUR, 0)]]

# ---------------------------------------------------------------- scene pieces
RNG = random.Random(11)
SKY = [[(RNG.uniform(-100, 1100), RNG.uniform(28, 120), RNG.uniform(26, 62)) for _ in range(20)] for _ in range(3)]
DUST = [(RNG.uniform(0, 1080), RNG.uniform(250, 1480), RNG.uniform(6, 22), RNG.uniform(-8, 8), RNG.uniform(0.8, 2.4)) for _ in range(70)]

# ================================================================ V3 DESIGN LAYER (replaces v2 visuals; motion + characters unchanged)
F_DISP = "Anton"
F_UI = "Barlow Condensed"
ACC = [(0.98, 0.76, 0.25), (1.00, 0.45, 0.18), (0.95, 0.17, 0.25)]    # Talent gold / Hard Work ember / Consistency crimson
CYAN = (0.25, 0.85, 1.00)
NAVY_T, NAVY_B = (0.030, 0.026, 0.085), (0.060, 0.028, 0.120)

def _font(ctx, size, font=None):
    font = font or F_UI
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if font == F_UI else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)

def text_w(ctx, s, size, font=None, sp=0.0):
    _font(ctx, size, font); return ctx.text_extents(s).x_advance + sp*len(s)

def draw_text(ctx, segs, x, y, size, align='c', font=None, sp=0.0, alpha=1.0, skew=0.0, grad=None, shadow=0.0):
    if isinstance(segs, str): segs = [(segs, WHITE)]
    ws = [text_w(ctx, s, size, font, sp) for s, _ in segs]; tw = sum(ws)
    xx = x - tw/2 if align == 'c' else (x if align == 'l' else x - tw)
    for (s, col), w in zip(segs, ws):
        ctx.save(); ctx.translate(xx, y)
        if skew: ctx.transform(cairo.Matrix(1, 0, -skew, 1, 0, 0))
        _font(ctx, size, font)
        def mk():
            ctx.new_path(); cxp = 0.0
            for ch in s:
                ctx.move_to(cxp, 0); ctx.text_path(ch); cxp += ctx.text_extents(ch).x_advance + sp
        if shadow:
            ctx.save(); ctx.translate(shadow, shadow); mk(); ctx.set_source_rgba(0, 0, 0, 0.55*alpha); ctx.fill(); ctx.restore()
        mk()
        if grad:
            g = cairo.LinearGradient(0, -size*0.8, 0, 0); g.add_color_stop_rgba(0, *grad[0], alpha); g.add_color_stop_rgba(1, *grad[1], alpha)
            ctx.set_source(g)
        else:
            ctx.set_source_rgba(*col, alpha)
        ctx.fill(); ctx.restore(); xx += w
    return tw

def rr(ctx, x, y, w, h, r):
    ctx.new_path(); ctx.arc(x+r, y+r, r, math.pi, 1.5*math.pi); ctx.arc(x+w-r, y+r, r, 1.5*math.pi, 2*math.pi)
    ctx.arc(x+w-r, y+h-r, r, 0, 0.5*math.pi); ctx.arc(x+r, y+h-r, r, 0.5*math.pi, math.pi); ctx.close_path()

def draw_background(ctx, t):
    g = cairo.LinearGradient(0, 0, 0, H)
    ph = 0.5+0.5*math.sin(t/2.6*math.pi)
    g.add_color_stop_rgb(0, *NAVY_T); g.add_color_stop_rgb(0.55, 0.050+0.012*ph, 0.030+0.006*ph, 0.115+0.014*ph); g.add_color_stop_rgb(1, *NAVY_B)
    ctx.set_source(g); ctx.paint()
    rg = cairo.RadialGradient(540, 960, 40, 540, 960, 900)
    rg.add_color_stop_rgba(0, 0.35, 0.25, 0.80, 0.10); rg.add_color_stop_rgba(1, 0.35, 0.25, 0.80, 0)
    ctx.set_source(rg); ctx.paint()
    ctx.set_source_rgba(1, 1, 1, 0.022); ctx.set_line_width(26)
    off = (t*14) % 160
    for k in range(-4, 22):
        x = k*160+off; ctx.move_to(x, -20); ctx.line_to(x-700, H+20); ctx.stroke()

def draw_lane_world(ctx, L, t, ev_particles):
    cx, G, T = L.cx, L.G, L.T
    gry = lane_grey(L, t); lamp = lane_lamp(L, t); acc = mix(ACC[L.idx], GREY, gry)
    # ---- glass card
    rr(ctx, 30, T+10, 1020, 374, 34)
    cg = cairo.LinearGradient(0, T+10, 0, T+384)
    cg.add_color_stop_rgba(0, 0.13, 0.11, 0.27, 0.80); cg.add_color_stop_rgba(1, 0.04, 0.035, 0.10, 0.92)
    ctx.set_source(cg); ctx.fill_preserve(); ctx.save(); ctx.clip()
    ctx.set_source_rgba(1, 1, 1, 0.03); ctx.set_line_width(18); off = (t*10+L.idx*37) % 120
    for k in range(-3, 12):
        x = k*120+off; ctx.move_to(x, T+10); ctx.line_to(x-260, T+384); ctx.stroke()
    fg = cairo.LinearGradient(0, G, 0, T+384)
    fg.add_color_stop_rgba(0, *acc, 0.20*(0.4+0.6*lamp)); fg.add_color_stop_rgba(1, *acc, 0.02)
    ctx.set_source(fg); ctx.rectangle(30, G, 1020, T+384-G); ctx.fill()
    bx = cx+14
    bg = cairo.LinearGradient(0, T+10, 0, G)
    bg.add_color_stop_rgba(0, *acc, 0.0); bg.add_color_stop_rgba(1, *acc, 0.24*lamp)
    ctx.set_source(bg); ctx.move_to(bx-26, T+10); ctx.line_to(bx+26, T+10); ctx.line_to(bx+200, G); ctx.line_to(bx-200, G); ctx.close_path(); ctx.fill()
    pg = cairo.RadialGradient(bx, G, 4, bx, G, 230)
    pg.add_color_stop_rgba(0, *acc, 0.50*lamp); pg.add_color_stop_rgba(1, *acc, 0)
    ctx.save(); ctx.translate(0, G); ctx.scale(1, 0.16); ctx.translate(0, -G)
    ctx.set_source(pg); ctx.arc(bx, G, 230, 0, 6.2832); ctx.fill(); ctx.restore()
    if L.style == 'cons':
        a = 0.50*ss((t-27)/9)+0.25*ss((t-37.4)/2)
        if a > 0.01:
            ccx, ccy = cx+8, G-95
            rg = cairo.RadialGradient(ccx, ccy, 10, ccx, ccy, 270)
            rg.add_color_stop_rgba(0, *RED, 0.58*a); rg.add_color_stop_rgba(0.5, *RED, 0.20*a); rg.add_color_stop_rgba(1, *RED, 0)
            ctx.set_source(rg); ctx.arc(ccx, ccy, 270, 0, 6.2832); ctx.fill()
    # neon floor line
    ctx.set_source_rgba(*acc, 0.22*(0.4+0.6*lamp)); ctx.set_line_width(10); ctx.move_to(30, G); ctx.line_to(1050, G); ctx.stroke()
    ctx.set_source_rgba(*mix(acc, WHITE, 0.35), 0.95*(0.35+0.65*lamp)); ctx.set_line_width(2.6); ctx.move_to(30, G); ctx.line_to(1050, G); ctx.stroke()
    ctx.restore()
    rr(ctx, 30, T+10, 1020, 374, 34); ctx.set_source_rgba(*acc, 0.55*(1-0.55*gry)); ctx.set_line_width(2.6); ctx.stroke()
    rr(ctx, 33, T+13, 1014, 368, 31); ctx.set_source_rgba(1, 1, 1, 0.06); ctx.set_line_width(1.2); ctx.stroke()
    # ---- hoop
    rx = cx+RIM_X; ry = G-RIM_Y
    jig = 0.0; sway = 0.0; c = L.clock(t)
    for cy in L.cycles:
        s = cy['sim']
        if cy['rel_c'] > c or c-cy['rel_c'] > 6: continue
        for (te, kind, px, py) in s['events']:
            a = c-(cy['rel_c']+te)
            if 0 < a < 1.0: jig += 2.2*math.sin(55*a)*math.exp(-7*a)
        if s['made'] is not None:
            a = c-(cy['rel_c']+s['made'])
            if 0 < a < 1.6: sway += 7*math.sin(16*a)*math.exp(-3.4*a)
    px = rx+98
    ctx.set_source_rgba(0.55, 0.60, 0.86, 1); ctx.set_line_width(7); ctx.set_line_cap(cairo.LineCap.ROUND)
    ctx.move_to(px, G); ctx.line_to(px, ry-8); ctx.stroke()
    ctx.set_line_width(5); ctx.move_to(px, ry-10); ctx.line_to(rx+RIM_R+8, ry-10); ctx.stroke()
    rr(ctx, rx+RIM_R+5, ry-82, 8, 114, 3); ctx.set_source_rgba(0.75, 0.88, 1.0, 0.30); ctx.fill_preserve()
    ctx.set_source_rgba(0.9, 0.96, 1.0, 0.95); ctx.set_line_width(1.8); ctx.stroke()
    rim_c = mix(acc, WHITE, 0.25)
    ctx.set_source_rgba(*rim_c, 0.28); ctx.set_line_width(11); ctx.move_to(rx-RIM_R, ry+jig); ctx.line_to(rx+RIM_R+5, ry+jig); ctx.stroke()
    ctx.set_source_rgba(*rim_c, 1); ctx.set_line_width(5); ctx.move_to(rx-RIM_R, ry+jig); ctx.line_to(rx+RIM_R+5, ry+jig); ctx.stroke()
    ctx.set_source_rgba(1, 1, 1, 0.80); ctx.set_line_width(1.6)
    nh = 46.0; nt = [(rx-RIM_R+4+(2*RIM_R-8)*k/4, ry+jig) for k in range(5)]
    nb = [(rx-10+20*k/4+sway, ry+nh+jig) for k in range(5)]
    for k in range(5): ctx.move_to(*nt[k]); ctx.line_to(*nb[k]); ctx.stroke()
    for k in range(4):
        ctx.move_to(*nt[k]); ctx.line_to(*nb[k+1]); ctx.stroke(); ctx.move_to(*nt[k+1]); ctx.line_to(*nb[k]); ctx.stroke()
    ml = lerp2(nt[0], nb[0], 0.5); mr = lerp2(nt[4], nb[4], 0.5); ctx.move_to(*ml); ctx.line_to(*mr); ctx.stroke()
    # ---- figure (unchanged character) + shadow + reflection
    p = lane_pose(L, t); J = solve(L, p)
    sg = cairo.RadialGradient(cx+6, G+4, 2, cx+6, G+4, 62)
    sg.add_color_stop_rgba(0, 0, 0, 0, 0.65); sg.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.save(); ctx.translate(0, G+4); ctx.scale(1, 0.14); ctx.translate(0, -(G+4))
    ctx.set_source(sg); ctx.arc(cx+6, G+4, 62, 0, 6.2832); ctx.fill(); ctx.restore()
    ctx.save(); ctx.rectangle(30, G+1, 1020, T+383-G-1); ctx.clip()
    ctx.push_group(); ctx.save(); ctx.translate(0, 2*G); ctx.scale(1, -1); draw_figure(ctx, L, J, gry); ctx.restore()
    grp = ctx.pop_group(); ctx.set_source(grp)
    mk_ = cairo.LinearGradient(0, G, 0, G+46); mk_.add_color_stop_rgba(0, 0, 0, 0, 0.24); mk_.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.mask(mk_); ctx.restore()
    draw_figure(ctx, L, J, gry)
    return J

def draw_bubble(ctx, segs, x, y, size, a, li=0):
    if a <= 0.01: return
    segs = [(s, c) for s, c in segs]
    w = sum(text_w(ctx, s, size, F_UI, 2) for s, _ in segs)+44; h = size+26
    k = 0.8+0.2*eoc(a/0.25) if a < 1 else 1
    acc = ACC[li]
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k)
    A = min(1, a*1.6)
    ctx.move_to(14, -3); ctx.line_to(0, 28); ctx.line_to(44, -3); ctx.close_path(); ctx.set_source_rgba(0.07, 0.065, 0.16, 0.96*A); ctx.fill()
    rr(ctx, 0, -h, w, h, 18); ctx.set_source_rgba(0.07, 0.065, 0.16, 0.96*A); ctx.fill_preserve()
    ctx.set_source_rgba(*acc, A); ctx.set_line_width(3); ctx.stroke()
    draw_text(ctx, [(s, WHITE if c == INK else mix(acc, WHITE, 0.15)) for s, c in segs], w/2, -h/2+size*0.30, size, 'c', F_UI, 2, A)
    ctx.restore()

def draw_hud(ctx, L, t, alphaL):
    T = L.T; d = day_of(t); gry = lane_grey(L, t)
    sk = {'talent': skill_T, 'hard': skill_H, 'cons': skill_C}[L.style](d)
    acc = mix(ACC[L.idx], GREY, gry)
    tw = text_w(ctx, L.name, 30, F_UI, 4)+34
    rr(ctx, 56, T+28, tw, 42, 21); ctx.set_source_rgba(*acc, 0.95*alphaL); ctx.fill()
    draw_text(ctx, [(L.name, (0.04, 0.03, 0.09))], 56+tw/2, T+58, 30, 'c', F_UI, 4, alphaL)
    num_col = mix(WHITE, GREY, gry)
    draw_text(ctx, [(str(int(round(sk))), num_col)], 56, T+188, 104, 'l', F_DISP, 0, alphaL, 0, None, 3)
    rr(ctx, 58, T+204, 178, 10, 5); ctx.set_source_rgba(1, 1, 1, 0.12*alphaL); ctx.fill()
    rr(ctx, 58, T+204, max(10, 178*sk/100.0), 10, 5); ctx.set_source_rgba(*acc, alphaL); ctx.fill()
    draw_text(ctx, [("SKILL", mix(WHITE, GREY, 0.45+0.4*gry))], 58, T+246, 24, 'l', F_UI, 5, 0.75*alphaL)

def draw_rank(ctx, t, alpha):
    if alpha <= 0.01: return
    d = day_of(t)
    sk = [skill_T(d), skill_H(d), skill_C(d)]
    draw_text(ctx, [("LIVE RANKING", CYAN)], 60, 1478, 28, 'l', F_UI, 8, 0.9*alpha)
    mk = ss((t-(T_CROSS-0.3))/0.3)*(1-ss((t-(T_CROSS+2.6))/0.5))
    if mk > 0.01:
        tw = text_w(ctx, "OVERTAKE!", 28, F_UI, 4)+30
        rr(ctx, 1020-tw, 1448, tw, 40, 20); ctx.set_source_rgba(*GOLD, mk*alpha); ctx.fill()
        draw_text(ctx, [("OVERTAKE!", (0.05, 0.04, 0.08))], 1020-tw/2, 1477, 28, 'c', F_UI, 4, mk*alpha)
    names = ["TALENT", "HARD WORK", "CONSISTENCY"]
    for i in range(3):
        rank = sum(ss(clamp((sk[j]-sk[i]+2.0)/4.0)) for j in range(3) if j != i)
        y = 1500 + rank*86
        L = LANES[i]; gry = lane_grey(L, t); acc = mix(ACC[i], GREY, gry)
        rr(ctx, 60, y, 960, 66, 33); ctx.set_source_rgba(1, 1, 1, 0.07*alpha); ctx.fill()
        fw = max(70, 960*sk[i]/100.0)
        rr(ctx, 60, y, fw, 66, 33)
        gf = cairo.LinearGradient(60, 0, 60+fw, 0); gf.add_color_stop_rgba(0, *mix(acc, (0.1, 0.05, 0.2), 0.45), alpha); gf.add_color_stop_rgba(1, *acc, alpha)
        ctx.set_source(gf); ctx.fill()
        if i == 2 and 0 < t-T_CROSS < 2.5:
            rr(ctx, 60, y, fw, 66, 33); ctx.set_source_rgba(*GOLD, (1-(t-T_CROSS)/2.5)*alpha); ctx.set_line_width(4); ctx.stroke()
        draw_text(ctx, [(names[i], WHITE)], 90, y+45, 36, 'l', F_UI, 4, alpha, 0, None, 2)
        draw_text(ctx, [(str(int(round(sk[i]))), WHITE)], 996, y+49, 44, 'r', F_DISP, 1, alpha, 0, None, 2)

def draw_overlay(ctx, t, z):
    ta = ss((t-0.15)/0.4)*(1-ss((t-4.0)/0.5))
    if ta > 0.01:
        draw_text(ctx, [("365 DAYS  /  ONE SHOT", CYAN)], 540, 58, 28, 'c', F_UI, 9, ta*0.9)
        draw_text(ctx, [("WHO BECOMES THE", WHITE)], 540, 112, 52, 'c', F_UI, 9, ta)
        draw_text(ctx, [("BEST?", GOLD)], 540, 262, 142, 'c', F_DISP, 4, ta, 0.14, ((1.0, 0.92, 0.55), (0.98, 0.62, 0.12)), 4)
    da = ss((t-8.3)/0.6)*(1-ss((t-T_END_CARD)/0.5))*(1-ss((z-1.2)/0.12))
    if da > 0.01:
        d = int(round(day_of(t))); gold = t > 38.4; bc = GOLD if gold else CYAN
        rr(ctx, 330, 62, 420, 128, 40); ctx.set_source_rgba(0.08, 0.07, 0.18, 0.80*da); ctx.fill_preserve()
        ctx.set_source_rgba(*bc, 0.85*da); ctx.set_line_width(3); ctx.stroke()
        dw = text_w(ctx, "DAY", 40, F_UI, 8); nw = text_w(ctx, str(d), 100, F_DISP, 2)
        x0 = 540-(dw+22+nw)/2
        draw_text(ctx, [("DAY", bc)], x0, 154, 40, 'l', F_UI, 8, da)
        draw_text(ctx, [(str(d), WHITE)], x0+dw+22, 168, 100, 'l', F_DISP, 2, da, 0, None, 3)
        rr(ctx, 360, 206, 360, 8, 4); ctx.set_source_rgba(1, 1, 1, 0.14*da); ctx.fill()
        rr(ctx, 360, 206, max(8, 360*d/365.0), 8, 4); ctx.set_source_rgba(*bc, da); ctx.fill()
    cam_cy = camera(t)[1]
    ga = ss((t-8.6)/0.8)*(1-ss(max((z-1.0)/0.035, abs(cam_cy-960)/70.0)))
    draw_rank(ctx, t, ga)
    ea = ss((t-T_END_CARD)/0.7)
    if ea > 0.01:
        draw_text(ctx, [("CONSISTENCY", RED)], 540, 172, 150, 'c', F_DISP, 3, ea, 0.14, ((1.0, 0.45, 0.45), (0.85, 0.08, 0.18)), 4)
        draw_text(ctx, [("BECOMES THE ", WHITE), ("BEST.", GOLD)], 540, 246, 62, 'c', F_UI, 9, ea)
        ca = ss((t-T_END_CARD-1.0)/0.6)
        draw_text(ctx, [("SHOW UP EVERY DAY.", GOLD)], 540, 1782, 44, 'c', F_UI, 8, ca)
        bw = 460; rr(ctx, 540-bw/2, 1802, bw, 66, 33); ctx.set_source_rgba(*CYAN, ca); ctx.fill()
        draw_text(ctx, [("FOLLOW FOR MORE", (0.04, 0.03, 0.09))], 540, 1849, 46, 'c', F_DISP, 3, ca)
    ctx.save(); _font(ctx, 30, F_UI); hw = ctx.text_extents(HANDLE).x_advance+4*len(HANDLE)
    wa = 0.8*ss((t-0.1)/0.5)
    rr(ctx, 540-hw/2-24, 1876, hw+48, 40, 20); ctx.set_source_rgba(0.06, 0.05, 0.14, 0.75*wa); ctx.fill_preserve()
    ctx.set_source_rgba(*CYAN, 0.5*wa); ctx.set_line_width(1.5); ctx.stroke(); ctx.restore()
    draw_text(ctx, [(HANDLE, WHITE)], 540, 1905, 30, 'c', F_UI, 4, wa)

BUBBLES = [
 (2, 12.4, 14.4, [("STILL ", INK), ("TRYING.", RED)]),
 (0, 18.7, 21.3, [("I'M ALREADY ", INK), ("GOOD.", RED)]),
 (2, 22.6, 24.6, [("KEEP ", INK), ("GOING.", RED)]),
 (1, 27.7, 30.2, [("I'M ", INK), ("DONE.", RED)]),
 (2, 33.2, 35.4, [("ONE MORE ", INK), ("TIME.", RED)]),
]

def particles(ctx, t, Js):
    # sparks from rim events
    for (te, wx, wy, kind, li) in EVENTS:
        age = t-te
        if not (0 < age < 0.9): continue
        n = 16 if kind == 'swish' else 12 if kind == 'make' else 5
        col = GOLD if kind != 'tink' else WHITE
        for i in range(n):
            ang = hash01(te*13+i*3.1)*6.2832; sp = 90+hash01(te*7+i)*230
            if kind == 'tink': sp *= 0.5
            x = wx+math.cos(ang)*sp*age; y = wy+math.sin(ang)*sp*age+0.5*1500*age*age - (60*age if kind != 'tink' else 0)
            ctx.set_source_rgba(*col, (1-age/0.9)*(0.9 if kind != 'tink' else 0.7)); ctx.arc(x, y, 2.6*(1-age/0.9)+0.6, 0, 6.2832); ctx.fill()
    # sweat from hard work
    L = LANES[1]
    if 2.0 < t < 27.0:
        j1 = int(t/0.11)
        for j in range(j1-6, j1+1):
            te = j*0.11
            if te < 2.0 or hash01(j*1.7) > 0.8: continue
            age = t-te
            if not (0 < age < 0.65): continue
            Jh = solve(L, lane_pose(L, te)); hx, hy = Jh['Hc']
            ang = -math.pi/2 + (hash01(j*3.3)-0.5)*2.4 + (math.pi*0.0)
            sp = 70+hash01(j*5.1)*120
            x = hx+math.cos(ang)*sp*age; y = hy-6+math.sin(ang)*sp*age+0.5*1400*age*age
            ctx.set_source_rgba(0.75, 0.88, 1.0, 0.8*(1-age/0.65)); ctx.arc(x, y, 2.6, 0, 6.2832); ctx.fill()
    # embers from burnout
    if 26.4 < t < 29.4:
        j1 = int(t/0.04)
        for j in range(j1-30, j1+1):
            te = j*0.04
            if te < 26.5 or te > 28.6: continue
            age = t-te
            if not (0 < age < 1.2): continue
            Jh = solve(L, lane_pose(L, te)); sx, sy = lerp2(Jh['hip'], Jh['S'], hash01(j*2.2))
            x = sx+(hash01(j*4.4)-0.5)*40+math.sin(age*6+j)*10; y = sy-age*(60+hash01(j*8.8)*110)
            ctx.set_source_rgba(*AMBER, 0.9*(1-age/1.2)); ctx.arc(x, y, 2.4*(1-age/1.4)+0.6, 0, 6.2832); ctx.fill()
    # red embers from Consistency in climax
    Lc = LANES[2]
    if 34.0 < t < 42.0:
        j1 = int(t/0.07)
        for j in range(j1-22, j1+1):
            te = j*0.07
            if te < 34.0: continue
            age = t-te
            if not (0 < age < 1.5): continue
            Jh = solve(Lc, lane_pose(Lc, min(te, 38.6)))
            sx, sy = lerp2(Jh['hip'], Jh['S'], hash01(j*2.9))
            x = sx+(hash01(j*4.1)-0.5)*70+math.sin(age*4+j)*8; y = sy-age*(50+hash01(j*7.3)*90)
            ctx.set_source_rgba(1.0, 0.35+0.3*hash01(j), 0.2, 0.8*(1-age/1.5)); ctx.arc(x, y, 2.2, 0, 6.2832); ctx.fill()
    # dust
    for (x0, y0, sp, dr, ph) in DUST:
        x = (x0 + sp*t) % 1180 - 50; y = y0 + dr*math.sin(t*0.4+ph*3)*3
        ctx.set_source_rgba(1, 0.85, 0.6, 0.10+0.10*math.sin(t*1.3+ph*5)**2); ctx.arc(x, y, ph, 0, 6.2832); ctx.fill()

# ---------------------------------------------------------------- overlay (screen space)
# ---------------------------------------------------------------- frame
_surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
_vig = None
def render_raw(t):
    global _vig
    ctx = cairo.Context(_surf)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)
    draw_background(ctx, t)
    cx, cy, z, rot = camera(t)
    sh = 0.0
    for te, amp in ((T_CROSS, 13), (39.71, 11), (27.2, 6)):
        a = t-te
        if 0 < a < 0.6: sh += amp*math.exp(-9*a)
    hx = 1.6*math.sin(t*0.9)+sh*math.sin(t*95); hy = 1.2*math.sin(t*0.7+1)+sh*math.cos(t*83)
    ctx.save()
    ctx.translate(540+hx, 960+hy); ctx.rotate(math.radians(rot)); ctx.scale(z, z); ctx.translate(-cx, -cy)
    for i, L in enumerate(LANES):
        draw_lane_world(ctx, L, t, None)
        dv = kf(t, DIMS[i])
        if dv > 0.005:
            ctx.set_source_rgba(0.01, 0.01, 0.02, dv); ctx.rectangle(-900, L.T-1, 2900, 392); ctx.fill()
        for (bx_, by_, rot, al) in ball_states(L, t):
            draw_ball(ctx, bx_, by_, rot, al*(1-0.8*dv))
    particles(ctx, t, None)
    # lane HUD + bubbles
    for L in LANES:
        draw_hud(ctx, L, t, ss((t-(3.2+0.35*L.idx))/0.5)*(1-ss((z-1.7)/0.3)))
    for (li, t0, t1, segs) in BUBBLES:
        a = ss((t-t0)/0.3)*(1-ss((t-t1+0.4)/0.4))
        if a > 0.01:
            L = LANES[li]; J = solve(L, lane_pose(L, t)); hxw, hyw = J['Hc']
            draw_bubble(ctx, segs, hxw-10, hyw-50, 40, a, li)
    # world-space gold flash line for crossing
    ctx.restore()
    fa = t-T_CROSS
    if 0 < fa < 0.5:
        ctx.set_source_rgba(*GOLD, 0.16*math.exp(-7*fa)); ctx.paint()
    fb = t-39.71
    if 0 < fb < 0.6:
        ctx.set_source_rgba(*GOLD, 0.18*math.exp(-6*fb)); ctx.paint()
    draw_overlay(ctx, t, z)
    # vignette
    if _vig is None:
        _vig = cairo.RadialGradient(540, 960, 520, 540, 960, 1250)
        _vig.add_color_stop_rgba(0, 0, 0, 0, 0); _vig.add_color_stop_rgba(1, 0, 0, 0, 0.62)
    ctx.set_source(_vig); ctx.paint()
    _surf.flush()
    return np.ndarray((H, W, 4), np.uint8, _surf.get_data())[:, :, :3].copy()

SHUTTER = 1/240.0
def render_frame(t):
    # 3-sample temporal motion blur (180-degree shutter at 60 fps) + soft bloom
    a = render_raw(max(0.0, t-SHUTTER)).astype(np.uint16)
    b = render_raw(t).astype(np.uint16)
    c = render_raw(t+SHUTTER).astype(np.uint16)
    img = ((a + 2*b + c) // 4).astype(np.uint8)
    small = cv2.resize(img, (W//4, H//4), interpolation=cv2.INTER_AREA)
    b = cv2.convertScaleAbs(np.clip(small.astype(np.int16)-120, 0, 255).astype(np.uint8), alpha=1.7)
    b = cv2.GaussianBlur(b, (0, 0), 7)
    b = cv2.resize(b, (W, H), interpolation=cv2.INTER_LINEAR)
    return cv2.add(img, cv2.convertScaleAbs(b, alpha=0.55))

# ---------------------------------------------------------------- CLI
def encode_segment(args):
    idx, f0, f1, outdir = args
    path = os.path.join(outdir, f"seg_{idx:02d}.mp4")
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-g', '60', '-r', str(FPS), path]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(f0, f1):
        pr.stdin.write(render_frame(f/FPS).tobytes())
    pr.stdin.close(); pr.wait()
    return path

def main():
    mode = sys.argv[1]
    if mode == 'keyframes':
        out = sys.argv[2]; os.makedirs(out, exist_ok=True)
        for ts in sys.argv[3:]:
            t = float(ts); cv2.imwrite(os.path.join(out, f"t{t:05.2f}.png"), render_frame(t))
    elif mode == 'video':
        from multiprocessing import Pool
        outp = sys.argv[2]; tmp = os.path.join(os.path.dirname(os.path.abspath(outp)), '_segs'); os.makedirs(tmp, exist_ok=True)
        total = int(round(DUR*FPS)); nseg = 12; per = math.ceil(total/nseg)
        jobs = [(i, i*per, min(total, (i+1)*per), tmp) for i in range(nseg) if i*per < total]
        with Pool(os.cpu_count()) as pool:
            paths = pool.map(encode_segment, jobs, chunksize=1)
        lst = os.path.join(tmp, 'list.txt')
        open(lst, 'w').write(''.join(f"file '{p}'\n" for p in paths))
        subprocess.check_call(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-an', '-movflags', '+faststart', outp])
        for p in paths: os.remove(p)
        os.remove(lst); os.rmdir(tmp)

if __name__ == '__main__':
    main()
