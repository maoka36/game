"""分件骨架：把一张高分辨率立绘拆成头身、围裙、挎包、大小臂、靴子，按关节摆出每一帧，再一次性缩成像素。
头身只按整像素移动，所以脸不会闪；四肢、发梢、围裙、围巾尾才逐帧重画。零件坐标都是 raw/*.png 的像素坐标，写在 rigs.py。"""
import os, numpy as np, cv2
from math import sin, cos, pi, atan2, hypot, radians as rad, degrees as deg
from PIL import Image
from px import cut, quant
U = 6; FOOT = 13; OUT = (38, 22, 34); RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw')
lerp = lambda a, b, t: a + (b - a) * t
def key(p, K):  # 关键帧插值（首尾相接，平滑）
    p %= 1
    for (a, x), (b, y) in zip(K, K[1:]):
        if a <= p <= b: t = (p - a) / (b - a); return lerp(x, y, t * t * (3 - 2 * t))
    return K[-1][1]
class Art:
    def __init__(s, name, k, cx, ground, W=124, H=140, gain=(1, 1, 1), fix=None):
        im = Image.open(f'{RAW}/{name}.png'); a, m = cut(im); s.a = (a.astype('float32') * np.array(gain, 'float32')).clip(0, 255); s.m = m.copy(); s.k = k; s.f = k * U; s.cx = cx; s.gy = ground; s.W = W; s.H = H
        if fix: fix(s)
    def poly(s, P, m=None): z = np.zeros(s.m.shape, 'uint8'); cv2.fillPoly(z, [np.array(P, 'int32')], 1); return (s.m if m is None else m) & (z > 0)
    def drop(s, m, P): z = np.zeros(s.m.shape, 'uint8'); cv2.fillPoly(z, [np.array(P, 'int32')], 1); return m & (z == 0)
    def line(s, P, w=4, c=(10, 6, 14)): z = np.zeros(s.m.shape, 'uint8'); cv2.polylines(z, [np.array(P, 'int32')], False, 1, w); s.a = s.a.copy(); s.a[z > 0] = c; return z > 0
class Cel:  # 一帧的高分辨率画布
    def __init__(s, art): s.t = art; s.c = np.zeros((art.H * U, art.W * U, 3), 'float32'); s.al = np.zeros((art.H * U, art.W * U), 'float32')
    def xy(s, p): return ((p[0] - s.t.cx) * s.t.f + s.t.W * U / 2, (p[1] - s.t.gy) * s.t.f + (s.t.H - FOOT) * U)
    def _over(s, col, a): a = a[..., None]; s.c = s.c * (1 - a) + col * a; s.al = np.maximum(s.al, a[..., 0])
    def put(s, m, piv=(0, 0), to=None, ang=0, sx=1, sy=1, dark=1, art=None, warp=None, px=(0, 0)):
        """零件：绕 piv 转 ang 度（顺时针为正），缩放，再把 piv 放到 to；px 是整像素位移"""
        t = art or s.t; to = to or piv; X, Y = s.xy(to); X += px[0] * U; Y += px[1] * U; c, n = cos(rad(ang)), sin(rad(ang)); f = t.f
        M = np.array([[c * sx * f, -n * sy * f, 0], [n * sx * f, c * sy * f, 0]]); M[0, 2] = X - M[0, 0] * piv[0] - M[0, 1] * piv[1]; M[1, 2] = Y - M[1, 0] * piv[0] - M[1, 1] * piv[1]
        a = t.a; mm = m.astype('float32')
        if warp is not None: a = cv2.remap(a, *warp, cv2.INTER_LINEAR); mm = cv2.remap(mm, *warp, cv2.INTER_LINEAR)
        sz = (s.t.W * U, s.t.H * U); al = cv2.warpAffine(mm, M, sz, flags=cv2.INTER_LINEAR); C = cv2.warpAffine(a, M, sz, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if dark != 1: C = C * np.array(dark if isinstance(dark, tuple) else (dark,) * 3, 'float32')
        s._over(C, (al > .5).astype('float32'))
    def limb(s, P, w, col, o=3.4, hi=-.22, px=(0, 0)):
        """程序画的布料段：折线 P，粗细 w，col=(暗, 底, 亮)"""
        q = [tuple(int(round(v * 16 + (px[i] * U * 16))) for i, v in enumerate(s.xy(p))) for p in P]; f = s.t.f
        def run(col, g, off=0):
            z = np.zeros(s.al.shape, 'uint8'); 
            for i in range(len(q) - 1):
                (x0, y0), (x1, y1) = q[i], q[i + 1]; r0, r1 = [max(1., (v / 2 + g) * f) for v in (w[i], w[i + 1])]; d = hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / d, (x1 - x0) / d; ox, oy = off * w[i] * f * 16, 0
                pts = [(x0 + nx * r0 * 16 + ox, y0 + ny * r0 * 16), (x1 + nx * r1 * 16 + ox, y1 + ny * r1 * 16), (x1 - nx * r1 * 16 + ox, y1 - ny * r1 * 16), (x0 - nx * r0 * 16 + ox, y0 - ny * r0 * 16)]
                cv2.fillPoly(z, [np.array(pts, 'int32')], 1, shift=4); cv2.circle(z, (int(x0 + ox), int(y0)), int(r0 * 16), 1, -1, shift=4); cv2.circle(z, (int(x1 + ox), int(y1)), int(r1 * 16), 1, -1, shift=4)
            return z
        inner = run(0, 0); s._over(np.array((12, 8, 18), 'float32'), run(0, o).astype('float32')); s._over(np.array(col[1], 'float32'), inner.astype('float32'))
        s._over(np.array(col[0], 'float32'), (inner & run(0, -w[0] * .12, .30)).astype('float32')); s._over(np.array(col[2], 'float32'), (inner & run(0, -w[0] * .34, hi)).astype('float32'))
    def done(s, pal):
        W, H = s.t.W, s.t.H; A = cv2.resize(s.al, (W, H), interpolation=cv2.INTER_AREA); C = cv2.resize(s.c * s.al[..., None], (W, H), interpolation=cv2.INTER_AREA) / np.maximum(A, 1e-3)[..., None]
        b = cv2.GaussianBlur(C, (0, 0), 1.0); C = (C + (C - b) * .75).clip(0, 255); al = A > .5; o = np.zeros((H, W, 4), 'uint8'); o[al, :3] = quant(C[al], 0, pal); o[al, 3] = 255
        ring = cv2.dilate(al.astype('uint8'), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], 'uint8')).astype(bool) & ~al; o[ring] = (*OUT, 255); return o
def sway(art, field):  # field(x,y)->(dx,dy)：零件内的平滑形变（发梢、围裙）
    h, w = art.m.shape; Y, X = np.mgrid[0:h, 0:w].astype('float32'); dx, dy = field(X, Y); return (X - dx).astype('float32'), (Y - dy).astype('float32')
def ik(H, A, L1, L2, fwd):  # 髋、踝 → 膝；fwd=-1 表示朝左走，膝盖向前弯
    dx, dy = A[0] - H[0], A[1] - H[1]; d = min(hypot(dx, dy), L1 + L2 - .5); a = atan2(dy, dx); c = max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))); b = np.arccos(c) * (1 if fwd < 0 else -1)
    K = (H[0] + L1 * cos(a + b), H[1] + L1 * sin(a + b)); return K, (H[0] + cos(a) * d, H[1] + sin(a) * d)
ST = .58
def side(r, p, stride=64, still=False):
    """侧走一帧。p=0 近侧脚跟触地；0.29 承重经过；0.58 离地"""
    stride = r.get('stride', stride); t = r['art']; c = Cel(t); A = stride * ST / 2 / t.k * r.get('reach', 1); q = (p * 2) % 1; f = r['foot']; ax, ay = f['ankle']; hy = t.gy - r['ah']
    bob = [1, 2, 1, 0, 0, 0][int(q * 6 + .01) % 6] if not still else 0; lag = [0, 1, 1, 1, 0, -1][int(q * 6 + .01) % 6] if not still else 0; body = (0, bob)
    def leg(p, off, dark):
        p %= 1; ang = key(p, [(0, 24), (.09, 0), (.36, 0), (ST, -40), (.68, -52), (.86, 4), (1, 24)])
        if p < ST: x, lift = lerp(A, -A, p / ST), 0
        else: u = (p - ST) / (1 - ST); x = lerp(-A, A, .5 - .5 * cos(pi * u)); lift = 26 * sin(pi * u) ** 1.3 / 1
        if still: ang, lift, x = 0, 0, (5 if off else -9) * r.get('reach', 1)   # 站定：两脚都平放，前后只错开一点
        X, Y = r['hip'][0] - x + off, hy - lift; pv = -r['ball'] if ang < 0 else r['heel']; a = rad(ang); c0, s0 = cos(a), sin(a)
        X, Y = X + pv + (-pv * c0 + r['ah'] * s0), Y + r['ah'] + (-pv * s0 - r['ah'] * c0)  # 跟触地绕脚跟、离地绕脚掌
        H = (r['hip'][0] + off * .4, r['hip'][1] + bob / t.k); K, F = ik(H, (X, Y), r['L'][0], r['L'][1], -1); sh = deg(atan2(K[0] - F[0], F[1] - K[1]))
        nav = [tuple(v * dark for v in q) for q in r['cloth']]; c.limb([H, K, (lerp(K[0], F[0], .55), lerp(K[1], F[1], .55))], r['lw'], nav)
        d = dark if dark == 1 else (dark, dark * .97, dark * 1.12); c.put(f['shoe'], (ax, ay), F, ang - f['a0'], dark=d); c.put(f['shaft'], (ax, ay), F, sh - f['s0'], dark=d)
    def arm(p, dark, dx=0):
        s0, s1 = -cos(2 * pi * p), -cos(2 * pi * (p - .055)); up = 4 + 30 * s0 if not still else 2; bend = 14 + 22 * max(0, s1) + 5 * (1 - abs(s1)) if not still else 10  # 前臂比上臂晚一拍
        S, E = r['shoulder'], r['elbow']; u = up - r['u0']; X = S[0] + dx; lx, ly = E[0] - S[0], E[1] - S[1]; cu, su = cos(rad(u)), sin(rad(u)); e = (X + lx * cu - ly * su, S[1] + lx * su + ly * cu); d = dark if dark == 1 else (dark, dark * .97, dark * 1.08)
        c.put(r['fore'], E, e, up + bend - r['f0'], dark=d, px=body); c.put(r['upper'], S, (X, S[1]), u, dark=d, px=body)
    if r.get('back'): r['back'](c, p, bob, lag)
    arm(p + .5, .72, r.get('fardx', -26)); leg(p + .5, 0, .66)
    if not r.get('longskirt'): leg(p, 8, 1)
    k = cos(4 * pi * p); w = cos(4 * pi * (p - .06)); g = r['flap_y']
    if 'pouch' in r: c.put(r['pouch'], r['pouch_p'], ang=0 if still else 7 * cos(2 * pi * (p - .1)) * .6, px=body)
    c.put(r['flap'], warp=sway(t, lambda X, Y: ((np.maximum(0, Y - g) * (0 if still else 1) * r.get('fl', .10) * (1 - w), np.zeros_like(X)))), px=body)
    c.put(r['torso'], warp=sway(t, r['hair'](p, lag)) if 'hair' in r else None, px=body)
    if r.get('front'): r['front'](c, p, bob, lag)
    arm(p, 1)
    if r.get('over'): r['over'](c, p, bob, lag)
    return c
def depth(r, p, up=False, stride=64, still=False):
    """正面 / 背面走一帧：前后方向变成上下位移和缩放"""
    t = r['art']; c = Cel(t); F = (0 if still else 5.4) / t.k; q = (p * 2) % 1; bob = 0 if still else [1, 2, 1, 0, 0, 0][int(q * 6 + .01) % 6]; lag = 0 if still else [0, 1, 1, 1, 0, -1][int(q * 6 + .01) % 6]; sx = 0 if still else (1 if .08 < p < .42 else -1 if .58 < p < .92 else 0); body = (sx * r.get('sway', 1), bob); s = -1 if up else 1
    def leg(i, p):
        p %= 1; B = r['boots'][i]; cx, cy = B['cuff']
        if p < ST: y, lift = lerp(1, -1, p / ST), 0
        else: u = (p - ST) / (1 - ST); y = lerp(-1, 1, .5 - .5 * cos(pi * u)); lift = sin(pi * u) ** 1.2
        if still: y = lift = 0
        dy = s * F * y - lift * 5 / t.k; k = 1 + .05 * s * y; inn = -(cx - t.cx) * .14 * (0 if still else 1); toe = key(p, [(0, 0), (.4, 0), (ST, 1), (.74, 1), (.92, 0), (1, 0)]) if not still else 0
        hip = (r['hips'][i], r['hip_y'] + bob / t.k); cu = (cx + inn, cy + dy)
        def go():
            c.limb([hip, (cu[0], cu[1] + 6)], r['lw'], r['cloth'], hi=-.26)
            c.put(B['m'], (cx, cy), cu, 0, k, k * (1 - .13 * toe * (1 if s > 0 else -.6)), dark=1 - .16 * max(0, -s * y if s > 0 else y * 0))
        return (cy + dy, go)
    def arm(i, p):  # v>0 手在前
        A = r['arms'][i]; v = 0 if still else cos(2 * pi * (p - .03)); near = v * s; o = 1 if i else -1; ang = (o * (v * 12 if v > 0 else v * 5)) if not still else 0
        return (near, lambda: c.put(A['m'], A['s'], None, ang, 1, 1 - .13 * abs(v) - (.05 if near < 0 else 0), dark=1 if near > -.3 else .82, px=body))
    legs = sorted([leg(0, p), leg(1, p + .5)], key=lambda q: q[0]); arms = sorted([arm(0, p + .5), arm(1, p)], key=lambda q: q[0])
    if r.get('back'): r['back'](c, p, bob, lag, body)
    for y, g in legs: g()
    for n, g in arms: 
        if n < -.05: g()
    g0 = r['flap_y']; w = sin(2 * pi * (p - .05)) if not still else 0
    c.put(r['flap'], warp=sway(t, lambda X, Y: (np.maximum(0, Y - g0) * .055 * w, np.maximum(0, Y - g0) * -.03 * abs(w))), px=body)
    c.put(r['torso'], warp=sway(t, r['hair'](p, lag)) if 'hair' in r else None, px=body)
    if r.get('front'): r['front'](c, p, bob, lag, body)
    for n, g in arms:
        if n >= -.05: g()
    if r.get('over'): r['over'](c, p, bob, lag, body)
    return c
def tail(c, art, P, w, col, t, amp, px=(0, 0), wave=1.0, n=7):  # 飘带：从 P[0] 到 P[1]，t 相位，越往末端摆得越大
    (x0, y0), (x1, y1) = P; L = []
    for i in range(n): u = i / (n - 1); a = amp * u * sin(2 * pi * (t - u * .45 * wave)); d = hypot(x1 - x0, y1 - y0); L.append((lerp(x0, x1, u) - (y1 - y0) / d * a, lerp(y0, y1, u) + (x1 - x0) / d * a + 14 * sin(pi * u) * 0))
    c.limb(L, [lerp(w[0], w[1], i / (n - 1)) for i in range(n)], col, px=px)
