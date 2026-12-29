"""近景：空钩、柜台、桌面三块底图，以及会动的手、单子、炉印、盾、料捆；还有章题「下一把剑」的定制字。
python3 closeups.py [字体目录]  →  ../art/close.png + close.json，../art/title.png（给了字体目录才重出）"""
import io, json, math, random, sys
from PIL import Image, ImageDraw
from props import Pad, NAVY, GOLD, WOOD, emblem, LION, frames
from cast import hx, INK, OUT, dark, outline
frames.clear(); W, H = 340, 230
MARK = ['1.....1', '11...11', '121.121', '.12321.', '..131..', '...1...']
GLOVE = ('#a86b42', '#7d4a2e', '#54301f', '#c48a5c'); SKIN = ('#ffe6cf', '#f3c5a2', '#c98a6c', '#fff4e6'); FAIR = ('#fff0e2', '#f8d5bd', '#d49c86', '#ffffff'); STEEL = ('#9fa9b6', '#69727f', '#3d4450', '#dfe7ee')
SLEEVE = {'finn': ('#f7e6bd', '#dcc08a', '#b08f5c'), 'hero': ('#ffffff', '#d9dde8', '#a4abc0'), 'old': ('#5f8f86', '#3c5a5e', '#24383e'), 'greven': ('#3b4f9a', '#26346e', '#161d44'), 'maeve': ('#ffffff', '#e6dccb', '#b9a78f'), 'trader': ('#a8263a', '#7c1428', '#4c0c1c'), 'nora': ('#ffffff', '#ece4d8', '#bcae9c')}
POSE = {  # 手腕在原点，前臂朝下，指尖朝上：先画的在后面
 'point': dict(back=[], palm=(0, -10, 11, 12), front=[[(10, -15), (11, -21), (9, -12)], [(6, -18), (7, -25), (5, -14)], [(1, -20), (1, -27), (0, -16)], [(-5, -17), (-6, -31), (-6, -44)], [(-8, -4), (-11, -13), (-3, -19)]]),
 'pinch': dict(back=[[(9, -15), (14, -25), (12, -33)], [(4, -18), (7, -30), (4, -39)]], palm=(0, -10, 11, 12), front=[[(-4, -18), (-6, -30), (-1, -40)], [(-8, -5), (-14, -18), (-7, -34)]]),
 'palm': dict(back=[], palm=(0, -11, 12, 13), front=[[(10, -16), (15, -25), (17, -32)], [(5, -20), (8, -31), (8, -40)], [(-1, -21), (-1, -34), (-1, -43)], [(-7, -19), (-9, -30), (-10, -38)], [(-9, -6), (-18, -13), (-20, -23)]]),
 'flat': dict(back=[[(-8, -6), (-15, -15), (-15, -24)]], palm=(0, -11, 12, 13), front=[[(10, -16), (12, -25), (12, -31)], [(5, -20), (6, -30), (6, -37)], [(-1, -21), (-1, -32), (-1, -40)], [(-7, -19), (-8, -29), (-8, -36)]])}
def hand(kind, pal, sleeve, deg, name, ringed=False, cuff=None, w=8.4):
    n = 260; p = Pad(n, n, n//2, n//2); a = math.radians(deg); c, s = math.cos(a), math.sin(a); R = lambda q: [(x*c - y*s, x*s + y*c) for x, y in q]; P = POSE[kind]; hi, mid, lo, top = pal; A, B, C = SLEEVE[sleeve]
    def over(q): q.ink(); p.im.alpha_composite(q.im)
    def layer(): return Pad(n, n, n//2, n//2)
    def finger(pts, i):
        q = layer(); T = R(pts)
        for (x, y) in T: q.oval(x, y, w/2, w/2, mid)
        q.line(T, w, mid); m = q.mask(); L = [(x-1.5, y-1.5) for x, y in T]; q.line(L, w*.42, hi, clip=m); q.line([(x+2.6, y+2.4) for x, y in T], w*.3, lo, clip=m)
        if pal is STEEL: 
            for t in (0.5, 1): x, y = T[1] if t == .5 else T[0]; q.oval(x-.8, y-.8, 2.2, 2.2, top, clip=m)
        x, y = T[-1]; q.oval(x-1.4, y-1.4, 1.5, 1.5, top, clip=m); over(q)
    # 袖子
    S = layer(); arm = R([(-10, 6), (10, 6), (16, 118), (-16, 118)]); S.poly(arm, B); m = S.mask(); S.poly(R([(-10, 6), (-3, 6), (-5, 118), (-16, 118)]), A, clip=m); S.poly(R([(6, 6), (10, 6), (16, 118), (10, 118)]), C, clip=m)
    for y in (22, 40, 62, 88): S.line(R([(-6, y), (4, y+5), (13, y+2)]), 1.6, C, clip=m)
    over(S)
    for i, f in enumerate(P['back']): finger(f, i)
    q = layer(); x, y, rx, ry = P['palm']; k = [(x + rx*math.cos(t*math.tau/36), y + ry*math.sin(t*math.tau/36)) for t in range(36)]; q.poly(R(k), mid); q.poly(R([(-9, -8), (9, -8), (8, 7), (-8, 7)]), mid); m = q.mask()
    q.poly([(u-2.4, v-2.4) for u, v in R([(x + rx*.62*math.cos(t*math.tau/24), y + ry*.6*math.sin(t*math.tau/24)) for t in range(24)])], hi, clip=m)
    if kind == 'palm': q.line(R([(-7, -9), (0, -13), (8, -11)]), 1.4, lo, clip=m); q.line(R([(-5, -16), (6, -17)]), 1.2, lo, clip=m)
    over(q)
    for i, f in enumerate(P['front']): finger(f, i)
    q = layer(); q.poly(R([(-11.5, 1), (11.5, 1), (12.5, 11), (-12.5, 11)]), cuff[1] if cuff else A); m = q.mask(); q.poly(R([(-11.5, 1), (11.5, 1), (11.6, 4), (-11.6, 4)]), cuff[0] if cuff else hx and '#ffffff' if sleeve in ('hero', 'maeve') else A, clip=m); q.poly(R([(-12, 8), (12, 8), (12.5, 11), (-12.5, 11)]), cuff[2] if cuff else B, clip=m); over(q); p.save(name)
def swing():      # 布兰的前臂连着锤子：原点在肘，往上依次是袖子、铁护腕、握着锤柄的拳头、锤头；敲的那一面朝左
    p = Pad(120, 270, 60, 240); q = Pad(120, 270, 60, 240); A, B, C = '#9a5c34', '#7a4526', '#54301e'; hi, mid, lo, top = SKIN
    def put(q): q.ink(); p.im.alpha_composite(q.im)
    q.poly([(-4.5, -208), (4.5, -208), (5.5, -96), (-5.5, -96)], '#a8703e'); m = q.mask(); q.poly([(-4.5, -208), (-1.5, -208), (-2, -96), (-5.5, -96)], '#d29a5e', clip=m); q.poly([(3, -208), (5, -208), (6, -96), (3.4, -96)], '#6e4224', clip=m); put(q)
    q = Pad(120, 270, 60, 240); q.poly([(-24, -207), (18, -207), (27, -199), (27, -189), (18, -181), (-24, -181), (-27, -184), (-27, -204)], '#7b8696'); m = q.mask(); q.poly([(-27, -207), (30, -207), (30, -200), (-27, -200)], '#c3ced9', clip=m); q.poly([(-27, -187), (30, -187), (30, -180), (-27, -180)], '#4b5463', clip=m); q.poly([(-28, -208), (-21, -208), (-21, -180), (-28, -180)], '#e6eef5', clip=m); q.line([(-19, -207), (-19, -181)], 1.6, '#4b5463', clip=m); q.line([(-14, -203), (10, -203)], 1.4, '#eef4f8', clip=m); put(q)
    q = Pad(120, 270, 60, 240); q.poly([(-13, -82), (13, -82), (21, 26), (-21, 26)], B); m = q.mask(); q.poly([(-13, -82), (-4, -82), (-8, 26), (-21, 26)], A, clip=m); q.poly([(8, -82), (13, -82), (21, 26), (13, 26)], C, clip=m)
    for y in (-52, -30, -6): q.line([(-9, y), (4, y+5), (16, y+1)], 1.6, C, clip=m)
    put(q); q = Pad(120, 270, 60, 240); q.oval(1, -104, 15, 17, mid); m = q.mask(); q.oval(4, -98, 13, 16, lo, clip=m); q.oval(-1, -105, 12, 14, mid, clip=m); put(q)
    for y in (-118, -109, -100, -92): f = Pad(120, 270, 60, 240); f.line([(-9, y+1), (8, y-1)], 8.6, mid); f.oval(-10, y+1, 4.4, 4.3, mid); f.oval(8, y-1, 4.3, 4.3, mid); m = f.mask(); f.line([(-10, y-1), (6, y-3)], 3, hi, clip=m); f.line([(-8, y+4), (9, y+2.6)], 1.8, lo, clip=m); put(f)
    f = Pad(120, 270, 60, 240); f.line([(12, -92), (15, -104), (9, -115)], 8, mid); [f.oval(x, y, 4, 4, mid) for x, y in ((12, -92), (15, -104), (9, -115))]; m = f.mask(); f.line([(10, -93), (13, -104), (7, -115)], 2.6, hi, clip=m); put(f)
    q = Pad(120, 270, 60, 240); q.poly([(-15, -88), (15, -88), (18, -62), (-18, -62)], '#6d7b92'); m = q.mask(); q.poly([(-15, -88), (-6, -88), (-8, -62), (-18, -62)], '#c4ceda', clip=m); q.poly([(9, -88), (15, -88), (18, -62), (11, -62)], '#3a4460', clip=m); q.line([(-17, -83), (17, -83)], 1.6, '#e6eef5', clip=m); q.line([(-19, -67), (19, -67)], 1.8, '#3a4460', clip=m); put(q); p.save('bran_swing')
swing()
def sign_big():   # 七号铺的大招牌：原点在左上角那颗老钉子
    p = Pad(230, 90, 14, 12); p.poly([(-8, -6), (202, -6), (204, 58), (-8, 58)], '#9c6238'); m = p.mask(); p.poly([(-8, -6), (204, -6), (204, 0), (-8, 0)], '#c98f5a', clip=m); p.poly([(-8, 50), (204, 50), (204, 60), (-8, 60)], '#6d4027', clip=m); r = random.Random(3)
    for _ in range(46): x = r.randint(-6, 180); y = r.randint(3, 48); p.line([(x, y), (x + r.randint(8, 40), y)], 1, r.choice(('#8a5530', '#8a5530', '#b0743f')), clip=m)
    for x, y in ((38, 40), (150, 12)): p.oval(x, y, 5, 3, '#7a4828', clip=m); p.oval(x, y, 2.4, 1.4, '#5a321e', clip=m)
    p.ink(); t = Image.open(OUT.parent/'tools/sign_text.png').convert('L'); w = t.load(); q = p.im.load(); ox, oy = 14 + (196 - t.width)//2, 12 + 26 - t.height//2
    for a, b, c in ((2, 2, '#4a2614'), (0, 0, '#ffe7ae')):
        for y in range(t.height):
            for x in range(t.width):
                if w[x, y] > 128: q[ox+x+a, oy+y+b] = hx(c)
    p.oval(0, 0, 4.4, 4.4, '#3a3440'); p.oval(-.6, -.6, 3.2, 3.2, '#9aa4b2'); p.oval(-1.4, -1.4, 1.2, 1.2, '#eef4f8'); p.save('sign_big')
sign_big()
STRAP = ('#8a5a36', '#6b4028', '#432518')
hand('point', GLOVE, 'finn', -24, 'finn_point', cuff=STRAP); hand('pinch', GLOVE, 'finn', 28, 'finn_pinch', cuff=STRAP)
hand('pinch', GLOVE, 'hero', -14, 'hero_pinch', cuff=STRAP); hand('palm', GLOVE, 'hero', -30, 'hero_palm', cuff=STRAP); hand('flat', GLOVE, 'hero', -30, 'hero_rest', cuff=STRAP)
hand('palm', SKIN, 'old', -26, 'old_palm', cuff=STEEL[0:1]+STEEL[1:3]); hand('flat', STEEL, 'greven', 158, 'greven_push', cuff=GOLD[1:4]); hand('pinch', SKIN, 'greven', 200, 'greven_turn', cuff=GOLD[1:4]); hand('flat', FAIR, 'maeve', 162, 'maeve_flat'); hand('pinch', FAIR, 'maeve', 196, 'maeve_pinch')

hand('flat', FAIR, 'trader', -26, 'trader_rest', cuff=('#c8925c', '#94603a', '#5c3822')); hand('pinch', FAIR, 'nora', 24, 'nora_pinch', cuff=('#ffffff', '#e2d8ca', '#b4a694')); hand('point', FAIR, 'nora', -16, 'nora_point', cuff=('#ffffff', '#e2d8ca', '#b4a694'))

# ---------- 底图 ----------
rnd = random.Random(7)
def planks(p, x0, y0, x1, y1, cols, step=38):
    hi, mid, lo, dk = cols; p.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], mid)
    for y in range(y0, y1, step):
        p.line([(x0, y), (x1, y)], 2.4, dk); p.line([(x0, y+2), (x1, y+2)], 1.2, hi)
        for _ in range(9): x = rnd.randint(x0, x1); w = rnd.randint(14, 60); v = y + rnd.randint(6, step-5); p.line([(x, v), (x+w, v + rnd.choice((-1, 0, 1)))], 1, rnd.choice((lo, lo, hi)))
def shade(p, bands):
    """从四角往里压暗，用抖点分级"""
    q = p.im.load()
    for y in range(p.h):
        for x in range(p.w):
            d = math.hypot((x - p.w*bands[0])/p.w, (y - p.h*bands[1])/p.h*.9); k = max(0, min(4, int((d - bands[2])*bands[3] + ((x ^ y) & 1)*.5))); 
            if k: r, g, b, a = q[x, y]; f = 1 - k*.11; q[x, y] = (int(r*f), int(g*f), int(b*(f + k*.022)), a)
p = Pad(W, H, 0, 0); p.poly([(0, 0), (W, 0), (W, H), (0, H)], '#e4d2b4')
for _ in range(150): x, y = rnd.randint(0, W), rnd.randint(0, H); w = rnd.randint(6, 40); p.poly([(x, y), (x+w, y+rnd.randint(-1, 1)), (x+w-3, y+rnd.randint(2, 5)), (x+2, y+rnd.randint(2, 5))], rnd.choice(('#ecdcc0', '#d9c5a4', '#d2bc9a', '#e9d8ba')))
p.line([(212, 118), (222, 142), (216, 160), (229, 190)], 1.4, '#b79c78'); p.line([(222, 142), (236, 150)], 1.2, '#b79c78')
p.poly([(0, 30), (W, 30), (W, 74), (0, 74)], WOOD[1]); p.poly([(0, 30), (W, 30), (W, 35), (0, 35)], WOOD[0]); p.poly([(0, 68), (W, 68), (W, 74), (0, 74)], WOOD[2]); p.poly([(0, 74), (W, 74), (W, 81), (0, 81)], '#b89c78'); p.line([(0, 30), (W, 30)], 2, INKH := '#2a1620'); p.line([(0, 75), (W, 75)], 2, INKH)
for _ in range(34): x = rnd.randint(0, W); y = rnd.randint(38, 66); p.line([(x, y), (x+rnd.randint(14, 50), y)], 1, rnd.choice((WOOD[2], WOOD[0], WOOD[2])))
shade(p, (.42, .5, .3, 9)); p.save('bg_hooks')
def hook():
    p = Pad(40, 80, 20, 14); p.oval(0, 0, 9, 9, '#4a505e'); p.oval(-1, -1, 7, 7, '#7b8493'); p.oval(-2.5, -2.5, 2.4, 2.4, '#dfe7ee'); p.ink(); p.save('hook_base')
    p = Pad(50, 90, 22, 8); J = [(0, 0), (0, 40)] + [(-9 + 9*math.cos(t*math.pi/10), 40 + 11*math.sin(t*math.pi/10)) for t in range(11)] + [(-18, 33)]; p.line(J, 7, '#4a505e'); 
    for x, y in J: p.oval(x, y, 3.5, 3.5, '#4a505e')
    m = p.mask(); p.line([(x-1.4, y-1) for x, y in J], 2.2, '#9aa4b2', clip=m); p.oval(-18, 32, 2, 2, '#dfe7ee', clip=m); p.ink(); p.save('hook')
hook()
def paper(name, w, h, art, seal=True, tone=('#fbefcf', '#ecd6a4', '#c9a56a')):
    p = Pad(w+20, h+20, (w+20)//2, 8); q = [(-w/2, 0), (w/2, 1), (w/2-1, h-3), (w/2-7, h), (-w/2+1, h-1)]; p.poly(q, tone[0]); m = p.mask(); p.poly([(w/2-6, 0), (w/2, 0), (w/2, h), (w/2-8, h)], tone[1], clip=m); p.poly([(-w/2, h-5), (w/2, h-4), (w/2, h), (-w/2, h)], tone[1], clip=m); p.poly([(w/2-7, h), (w/2-1, h-8), (w/2-9, h-8)], tone[2], clip=m); art(p, m)
    if seal: p.oval(w/2-13, h-14, 6, 6, '#8e2a26', clip=m); p.oval(w/2-14, h-15, 4.4, 4.4, '#d2483a', clip=m)
    p.ink().save(name)
SWORD = lambda p, x, y, L, two, c='#5b3a2a': (p.line([(x, y), (x, y+L)], 3.4, c), p.line([(x-7, y+L), (x+7, y+L)], 2.6, c), p.line([(x, y+L), (x, y+L+(17 if two else 9))], 2.4, c), p.poly([(x-1.7, y), (x+1.7, y), (x, y-4)], c))
def t_bran(p, m): p.oval(0, 5, 2.4, 2.4, '#8a6a44', clip=m); SWORD(p, -8, 15, 24, True); [p.line([(3, y), (3+w, y)], 1.6, '#a08060', clip=m) for y, w in ((18, 14), (24, 10), (30, 13), (36, 7))]
paper('ticket_big', 46, 62, t_bran)
# 柜台：深色桌面，左边是翻开的名册，右边一块金狮会牌
p = Pad(W, H, 0, 0); planks(p, 0, 0, W, 196, ('#96583a', '#7b4530', '#653626', '#3f2019'), 34); p.poly([(0, 196), (W, 196), (W, H), (0, H)], '#4e2a20'); p.line([(0, 197), (W, 197)], 4, '#b57849'); p.line([(0, 201), (W, 201)], 2, '#2e1713')
for x in range(-10, W, 46): p.line([(x, 208), (x+36, 208)], 1.4, '#6d4030'); p.line([(x, 222), (x+36, 222)], 1.4, '#38201a')
p.oval(303, 45, 13, 9, '#231824'); p.oval(303, 42, 12, 8, '#4a5566'); p.oval(303, 41, 8, 5, '#15101c'); p.line([(306, 40), (326, 8)], 3, '#f2ead6'); p.line([(306, 40), (326, 8)], 1, '#b9ab8c')
shade(p, (.5, .45, .34, 9)); p.save('bg_desk')
def plaque(): p = Pad(80, 90, 40, 44); emblem(p, 0, -4, 27); p.ink(); p.save('plaque')
plaque()
def book(open_):
    p = Pad(150, 110, 75, 55)
    if open_:
        p.poly([(-66, -38), (66, -38), (70, 40), (-70, 40)], '#6e2430'); p.poly([(-62, -40), (0, -36), (0, 36), (-65, 34)], '#f8edd0'); p.poly([(62, -40), (0, -36), (0, 36), (65, 34)], '#f2e3bd'); p.poly([(0, -36), (9, -37), (10, 35), (0, 36)], '#d9c394'); p.poly([(-7, -36), (0, -36), (0, 36), (-7, 35)], '#e5d2a6')
        for i in range(7): y = -28+i*8; p.line([(-54, y), (-54+rnd.randint(22, 38), y+.6)], 1.4, '#8d7355'); p.line([(-14, y+.6), (-10, y+.6)], 1.4, '#a5483c' if i % 3 == 0 else '#8d7355'); p.line([(16, y+.6), (16+rnd.randint(14, 34), y)], 1.4, '#8d7355')
    else:
        p.poly([(-34, -40), (34, -40), (37, 38), (-36, 40)], '#8a2f3c'); m = p.mask(); p.poly([(-34, -40), (-24, -40), (-25, 40), (-36, 40)], '#5e1c28', clip=m); p.line([(-18, -32), (28, -32), (30, 31), (-18, 32), (-18, -32)], 1.8, GOLD[1], clip=m); p.oval(6, 0, 9, 9, GOLD[2], clip=m); p.oval(5, -1, 7, 7, GOLD[1], clip=m); p.poly([(-34, 38), (37, 36), (37, 44), (-34, 46)], '#efe0b8'); p.line([(-34, 42), (37, 40)], 1, '#b89c6c')
    p.ink().save('book_open' if open_ else 'book_shut')
book(True); book(False)
def leaf():
    for i, k in enumerate((.72, .2, -.45)): p = Pad(150, 110, 75, 55); p.poly([(0, -36), (62*k, -44-6*(1-abs(k))), (65*k, 28-4*(1-abs(k))), (0, 36)], '#fff6de' if k > 0 else '#f3e4bf'); p.ink().save(f'leaf{i}')
leaf()
def stack():
    p = Pad(80, 80, 40, 40)
    for i in range(5): d = 8-i*2; p.poly([(-24+(i % 2)*2, -28+d), (22+(i % 2)*2, -26+d), (21, 28+d), (-26, 26+d)], ('#d9bd84', '#ecd6a4')[i % 2]); p.ink()
    p.poly([(-24, -28), (22, -26), (20, 28), (-26, 26)], '#fbefcf'); m = p.mask()
    for i in range(4): x = -15 + (i % 2)*20; y = -20 + (i//2)*17; SWORD(p, x, y, 7, False, '#6b4a38')
    p.line([(-26, 14), (22, 16)], 4, '#2f58a0', clip=m); p.line([(-26, 13), (22, 15)], 1, '#7d9ad0', clip=m); p.oval(-2, 15, 5.5, 5.5, GOLD[2]); p.oval(-3, 14, 4, 4, GOLD[1]); p.ink().save('stack')
stack()
def seal():   # 炉印：一小块磨亮的铁牌，中间是自己的印
    p = Pad(50, 50, 25, 25); p.poly([(-15, -17), (15, -17), (18, -12), (18, 13), (13, 18), (-13, 18), (-18, 13), (-18, -12)], '#59616f'); p.poly([(-13, -15), (13, -15), (15, -11), (15, 11), (11, 15), (-11, 15), (-15, 11), (-15, -11)], '#9aa4b2'); p.line([(-13, -14), (13, -14)], 2, '#e4ebf2'); p.poly([(-11, -10), (11, -10), (11, 12), (-11, 12)], '#6b2a22'); q = 3
    for j, r in enumerate(MARK):
        for i, c in enumerate(r):
            if c != '.': p.dot(-10+i*q, -8+j*q, {'1': '#c4602c', '2': '#ffa53c', '3': '#fff0a8'}[c], q, q)
    p.ink().save('seal')
seal()
# 梅芙的桌子：浅色木桌、面粉、盾、料捆、一张单子
p = Pad(W, H, 0, 0); planks(p, 0, 0, W, 200, ('#d8a56c', '#c08a54', '#a87444', '#7a4e2e'), 40); p.poly([(0, 200), (W, 200), (W, H), (0, H)], '#7a4e2e'); p.line([(0, 201), (W, 201)], 4, '#e6b87c'); p.line([(0, 205), (W, 205)], 2, '#4f2e1e')
for _ in range(260): x = rnd.gauss(300, 34); y = rnd.gauss(52, 20); p.dot(x, y, rnd.choice(('#f4ead8', '#e4cfae')), rnd.choice((1, 2)), 1)
p.oval(312, 40, 34, 20, '#7a5a48'); p.oval(312, 36, 33, 19, '#eef0ee'); p.oval(312, 35, 26, 14, '#cfd6d8')
for x, y in ((300, 32), (320, 28), (313, 38)): p.oval(x, y+2, 13, 9, '#8a4a1e'); p.oval(x, y, 12.4, 8.4, '#d98a3a'); p.oval(x-3, y-3, 7, 4, '#ffc873'); p.dot(x-6, y-4, '#fff0c8', 3, 1)
shade(p, (.5, .45, .4, 7)); p.save('bg_table')
def shield():
    p = Pad(130, 130, 65, 65); p.oval(0, 0, 50, 50, '#5e6675'); p.oval(-1.5, -1.5, 47, 47, '#aab4c0'); p.oval(0, 0, 42, 42, '#4a505e'); p.oval(0, 0, 40, 40, '#2c6b58'); m = p.mask(); p.poly([(-40, -20), (0, -44), (0, 0), (-40, 0)], '#3d8a70', clip=m); p.line([(-40, 0), (40, 0)], 6, '#e2d3a2', clip=m); p.line([(0, -40), (0, 40)], 6, '#e2d3a2', clip=m)
    for t in range(12): a = t*math.tau/12; p.oval(45*math.cos(a), 45*math.sin(a), 2, 2, '#eef4f8')
    p.oval(0, 0, 13, 13, '#4a505e'); p.oval(-1, -1, 11, 11, '#8d98a6'); p.oval(-4, -4, 4, 4, '#f2f7fb'); p.line([(30, 28), (39, 22)], 2, '#1f4a3e'); p.line([(24, 34), (36, 30)], 1.4, '#7fb7a2'); p.ink().save('shield')
shield()
def lamp(p, x, y, s=1):  # 街灯会的绿灯小记
    p.poly([(x-5*s, y-3*s), (x, y-8*s), (x+5*s, y-3*s)], '#1c6a50'); p.poly([(x-4*s, y-3*s), (x+4*s, y-3*s), (x+3*s, y+4*s), (x-3*s, y+4*s)], '#ffd878'); p.poly([(x-1.6*s, y-2*s), (x+1.6*s, y-2*s), (x+1.2*s, y+3*s), (x-1.2*s, y+3*s)], '#fff6d0'); p.line([(x-4*s, y+4.6*s), (x+4*s, y+4.6*s)], 1.6*s, '#1c6a50')
def bundle():
    p = Pad(150, 90, 75, 45); cols = (('#efe3d8', '#a89a94', '#6d6068'), ('#dff0fb', '#8fb2cf', '#4d6d8e'), ('#efe3d8', '#a89a94', '#6d6068'))
    for i, (x, y) in enumerate(((-4, -16), (3, 0), (-3, 16))):
        q = Pad(150, 90, 75, 45); c = cols[i]; q.poly([(x-52, y-7), (x+52, y-7), (x+56, y-2), (x+56, y+7), (x-56, y+7), (x-56, y-2)], c[1]); m = q.mask(); q.poly([(x-52, y-7), (x+52, y-7), (x+56, y-2), (x-56, y-2)], c[0], clip=m); q.poly([(x-56, y+4), (x+56, y+4), (x+56, y+8), (x-56, y+8)], c[2], clip=m)
        for t in (-34, 30): q.line([(x+t, y), (x+t+9, y)], 1.4, c[2], clip=m)
        q.ink(); p.im.alpha_composite(q.im)
    q = Pad(150, 90, 75, 45); q.poly([(-8, -25), (6, -25), (7, 26), (-7, 26)], '#8a6a44'); q.poly([(-8, -25), (-3, -25), (-2, 26), (-7, 26)], '#b8935e')
    for y in range(-22, 26, 5): q.line([(-7, y), (6, y+2)], 1, '#5e4428')
    q.ink(); p.im.alpha_composite(q.im); q = Pad(150, 90, 75, 45); q.oval(-9, -4, 9, 6, '#1c7a58'); q.oval(9, -5, 9, 6, '#1c7a58'); q.poly([(-3, 0), (-11, 17), (-4, 16), (1, 3)], '#249a70'); q.poly([(3, 0), (12, 15), (5, 17), (0, 3)], '#1c7a58'); q.oval(0, -3, 5, 5, '#35b888'); q.oval(-10, -5, 4, 2.4, '#4fd0a0'); q.oval(8, -6, 4, 2.4, '#35b888'); q.ink(); p.im.alpha_composite(q.im); p.save('bundle')
bundle()
def t_order(p, m): p.poly([(-32, 0), (-32, 24), (-8, 0)], '#2c8a68', clip=m); lamp(p, -23, 9, .9); SWORD(p, 4, 18, 32, False); p.line([(-20, 66), (22, 66)], 1.4, '#a08060', clip=m); p.line([(-20, 72), (10, 72)], 1.4, '#a08060', clip=m)
paper('order_one', 62, 82, t_order, seal=False)
def folder():
    p = Pad(80, 70, 40, 35); p.poly([(-30, -26), (30, -26), (32, 26), (-32, 26)], '#0c4852'); p.poly([(-28, -24), (28, -24), (29, 22), (-29, 22)], '#11606a'); p.oval(0, -22, 7, 3, GOLD[1]); p.ink().save('folder')
folder()

def folder_open():
    p = Pad(230, 150, 115, 75); p.poly([(-104, -56), (0, -62), (104, -56), (106, 58), (0, 64), (-106, 58)], '#0c4852'); p.poly([(-100, -53), (-2, -58), (-2, 60), (-102, 54)], '#11606a'); p.poly([(2, -58), (100, -53), (102, 54), (2, 60)], '#177482'); p.ink()
    p.poly([(-90, -44), (-12, -48), (-12, 50), (-92, 45)], '#e9d3a0'); [p.line([(-82, y), (-24 - (y % 3)*9, y-2)], 1.6, '#a08060') for y in range(-32, 40, 12)]; p.oval(-50, 58, 8, 4, GOLD[1]); p.line([(0, -60), (0, 62)], 2, '#083038'); p.ink().save('folder_open')
folder_open()
def grain_book():
    p = Pad(120, 90, 60, 45); p.poly([(-40, -26), (38, -30), (42, 24), (-36, 30)], '#6b4a2a'); p.poly([(-40, -30), (38, -34), (42, 18), (-36, 24)], '#a8743c'); m = p.mask(); p.line([(-40, -29), (38, -33)], 2, '#d9a562', clip=m); p.line([(-30, -30), (-26, 24)], 3, '#7a5028', clip=m); p.line([(-34, 26), (42, 21)], 3, '#fbefcf')
    p.line([(4, 14), (6, -20)], 2, '#ffe08a'); [p.oval(5 + d*6, y, 4.4, 2.6, '#ffd05a') for y in (-20, -13, -6, 1) for d in (-1, 1)]; p.ink().save('grain_book')
grain_book()
def steps():   # 公会门前的石阶，斜着铺
    p = Pad(W, H, 0, 0); p.poly([(0, 0), (W, 0), (W, H), (0, H)], '#6d6a86'); r = random.Random(4)
    for j in range(-1, 6):
        for i in range(-1, 6):
            x = i*78 + (j % 2)*36; y = j*46; p.poly([(x+2, y+2), (x+75, y+2), (x+75, y+43), (x+2, y+43)], r.choice(('#7d7a96', '#86839f', '#75728e'))); p.line([(x+3, y+3), (x+74, y+3)], 1.6, '#a3a0b8'); p.line([(x+3, y+43), (x+75, y+43)], 2, '#4c4966')
            if r.random() < .4: a = x+20+r.random()*30; p.line([(a, y+12), (a+8, y+20), (a+5, y+29)], 1, '#5b5874')
    shade(p, (.5, .45, .4, 7)); p.save('bg_steps')
steps()

# ---------- 老铁匠的怀里：呢子大衣敞着，里子上缝着一只口袋 ----------
def coat():
    r = random.Random(11); p = Pad(W, H, 0, 0); p.poly([(0, 0), (W, 0), (W, H), (0, H)], '#3c5a5e')
    def cloth(q, x0, x1, y0, y1, cols, n, m=None):       # 呢子的短绒
        for _ in range(n): x = r.randint(x0, x1); y = r.randint(y0, y1); q.line([(x, y), (x + r.randint(3, 9), y + r.choice((0, 1)))], 1, r.choice(cols), clip=m)
    cloth(p, 0, 120, 40, H, ('#456a6c', '#34504f', '#2f484c'), 190)
    p.poly([(0, 60), (26, 70), (14, H), (0, H)], '#2f484c'); p.line([(60, 74), (48, 150), (56, H)], 3, '#2f484c'); p.line([(62, 74), (50, 150), (58, H)], 1, '#5b8280')
    p.poly([(100, 40), (222, 40), (232, H), (92, H)], '#8a5a36'); p.poly([(100, 40), (112, 40), (106, H), (92, H)], '#a8703e'); p.poly([(204, 40), (222, 40), (232, H), (212, H)], '#6b4028')      # 皮围裙
    for _ in range(40): x = r.randint(108, 200); y = r.randint(60, H-6); p.line([(x, y), (x + r.randint(4, 16), y + r.choice((-1, 0, 1)))], 1, r.choice(('#7a4c2c', '#9a683e', '#74462a')))
    for y in range(56, H, 9): p.line([(117, y), (117, y+5)], 1.4, '#c99a62')
    p.poly([(214, 44), (W, 30), (W, H), (226, H)], '#4a3038'); p.poly([(214, 44), (226, 44), (240, H), (226, H)], '#2f1e28')      # 大衣里子
    for y in range(66, H+60, 15): p.line([(222, y), (W, y-34)], 1, '#5c3e46')
    p.poly([(236, 108), (322, 96), (322, 124), (238, 134)], '#23151f')                                       # 袋口里面是黑的
    p.poly([(0, 0), (W, 0), (W, 36), (300, 50), (236, 44), (196, 66), (150, 70), (108, 58), (66, 66), (24, 58), (0, 66)], '#c58f35')      # 围巾
    p.poly([(0, 0), (W, 0), (W, 12), (240, 24), (170, 34), (90, 26), (0, 34)], '#dcab52'); p.line([(0, 46), (70, 42), (150, 54), (230, 34), (W, 24)], 3, '#9a6a26'); p.line([(20, 58), (100, 48), (160, 62), (214, 48)], 2, '#8a5c20'); p.line([(0, 67), (24, 59), (66, 67), (108, 59), (150, 71), (196, 67), (236, 45), (300, 51), (W, 37)], 2, '#5c3a1c')
    shade(p, (.6, .5, .42, 8)); p.save('bg_coat')
    q = Pad(120, 130, 20, 20); q.poly([(0, 12), (86, 0), (90, 82), (78, 94), (12, 100), (0, 90)], '#5c3e46'); m = q.mask(); q.poly([(0, 12), (86, 0), (86, 8), (0, 20)], '#7d5860', clip=m); q.poly([(74, 0), (90, 0), (90, 100), (76, 100)], '#4a3038', clip=m)
    for i in range(9): q.line([(5 + i*9, 25 - i*1.2), (10 + i*9, 24.4 - i*1.2)], 1.4, '#c9a08a', clip=m); q.line([(6, 28 + i*7), (6, 32 + i*7)], 1.4, '#c9a08a', clip=m); q.line([(80, 18 + i*7), (80, 22 + i*7)], 1.4, '#a07c70', clip=m)
    q.ink(); q.save('coat_pocket')
    q = Pad(200, 260, 40, 20); q.poly([(0, 26), (22, 4), (150, -10), (150, 230), (16, 230)], '#4a6e70'); m = q.mask(); cloth(q, 10, 140, 10, 220, ('#547b7b', '#3f5f62', '#3c5a5e'), 170, m)      # 衣襟：合上时盖住口袋
    q.poly([(0, 26), (22, 4), (30, 2), (12, 40), (26, 230), (16, 230)], '#d8b27a', clip=m); q.poly([(26, 4), (66, -4), (52, 74), (24, 92), (14, 42)], '#5b8280', clip=m); q.line([(66, -4), (52, 74), (24, 92)], 2, '#2f484c', clip=m); q.line([(34, 8), (22, 40), (30, 78)], 1, '#7da3a0', clip=m)
    for y in (128, 186): q.oval(38, y, 7, 7, '#5c3a1c', clip=m); q.oval(37, y-1, 5.4, 5.4, '#c58f35', clip=m); q.oval(35.6, y-2.6, 1.8, 1.8, '#ffe9a6', clip=m)
    q.ink(); q.save('coat_flap')
coat()
def lamp_in():      # 绿灯侧门开着时看进去的一角，直接取后屋原图：挂板、面粉袋、地板
    from cast import ROOT
    im = Image.open(ROOT/'halls/play/art/lamp-backroom.png').convert('RGBA').crop((197, 108, 235, 212)); q = im.load()
    for y in range(im.height):
        for x in range(im.width): r, g, b, a = q[x, y]; k = 1.16 if y > 74 else 1.02 if y > 34 else .82; q[x, y] = (min(255, int(r*k*1.05)), min(255, int(g*k)), int(b*k*.86), 255)
    frames['lamp_in'] = (im, 0, 0)
lamp_in()

# ---------- 扉页：登记处。诺拉把系着「七」字木牌的钥匙推过来 ----------
def cover():
    import json as J; from PIL import ImageFont
    from nora_face import front; from cast import ROOT
    hall = Image.open(ROOT/'halls/play/art/royal-hall.png').convert('RGBA').crop((192, 236, 362, 351)); im = Image.new('RGBA', (W, H), hx('#2a1a26')); im.alpha_composite(hall.resize((W, H), 0)); q = im.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = q[x, y]; d = math.hypot((x-150)/170, (y-70)/130); k = max(.34, min(1, 1.12 - math.floor(d*7 + ((x ^ y) & 1)*.4)/9)); q[x, y] = (int(r*k*1.04), int(g*k*.9), int(b*k*.82), 255)
    n = front('tender'); n = n.resize((n.width*2, n.height*2), 0); im.alpha_composite(n.crop((0, 0, n.width, 150)), (112, 26))
    p = Pad(W, H, 0, 0); p.im.alpha_composite(im); planks(p, 0, 152, W, H, ('#a8683f', '#8a4f34', '#6f3b29', '#3f2019'), 26); p.line([(0, 152), (W, 152)], 3, '#d99a5c'); p.line([(0, 150), (W, 150)], 1.6, '#2a1620')
    K = Pad(W, H, 0, 0)  # 钥匙和木牌
    K.oval(196, 188, 13, 13, GOLD[2]); K.oval(195, 187, 11, 11, GOLD[1]); K.oval(196, 188, 6, 6, '#000001'); K.line([(208, 189), (246, 193)], 6, GOLD[1]); K.line([(208, 187.6), (246, 191.6)], 2, GOLD[0]); K.poly([(234, 194), (240, 195), (239, 205), (233, 204)], GOLD[1]); K.poly([(243, 195), (248, 196), (247, 203), (242, 202)], GOLD[1])
    k = K.im.load()
    for y in range(H):
        for x in range(W):
            if k[x, y][:3] == (0, 0, 1): k[x, y] = (0, 0, 0, 0)
    K.ink(); p.im.alpha_composite(K.im); K = Pad(W, H, 0, 0); K.line([(184, 189), (170, 194)], 2.4, '#d8c49a'); K.poly([(124, 178), (164, 174), (172, 186), (168, 204), (128, 208)], WOOD[1]); m = K.mask(); K.poly([(124, 178), (164, 174), (166, 178), (126, 182)], WOOD[0], clip=m); K.oval(166, 187, 2.4, 2.4, '#2a1620'); K.ink(); p.im.alpha_composite(K.im)
    for a, b, c, d in ((136, 192, 158, 187), (145, 182, 146, 201), (146, 201, 159, 199), (159, 199, 159, 195)): p.line([(a, b), (c, d)], 3.4, '#3a1c1e')
    a, ax, ay = frames['maeve_flat'] if 'maeve_flat' in frames else frames['hero_palm']
    frames['cover'] = (p.im, 0, 0)
cover()

def pack():
    items = [(n, im.crop(im.getbbox()), ox-im.getbbox()[0], oy-im.getbbox()[1]) for n, (im, ox, oy) in frames.items()]; items.sort(key=lambda t: -t[1].height); SW = 1024; x = y = rh = 0; meta = {}; pos = []
    for n, c, ax, ay in items:
        if x + c.width > SW: x = 0; y += rh+1; rh = 0
        meta[n] = dict(x=x, y=y, w=c.width, h=c.height, ax=ax, ay=ay); pos.append((c, x, y)); x += c.width+1; rh = max(rh, c.height)
    s = Image.new('RGBA', (SW, y+rh)); [s.paste(c, (a, b)) for c, a, b in pos]; s.save(OUT/'close.png', optimize=True); (OUT/'close.json').write_text(json.dumps(meta, separators=(',', ':'))); print(len(meta), s.size, (OUT/'close.png').stat().st_size)

# ---------- 章题 ----------
def title(folder):
    """马善政楷体（OFL）打底，阈值成硬边像素，上亮下暗像刚出炉的铁；「剑」的末笔换成一把立着的剑。"""
    import glob
    from fontTools.ttLib import TTFont
    from PIL import ImageFont
    got = {}
    for f in glob.glob(folder + '/*400*woff2'):
        t = TTFont(f); c = t.getBestCmap()
        for ch in '下一把剑':
            if ord(ch) in c and ch not in got: t.flavor = None; b = io.BytesIO(); t.save(b); got[ch] = b
    k = 6; TW, TH = 166, 66; big = Image.new('L', (TW*k, TH*k)); d = ImageDraw.Draw(big)
    for ch, x, y, s in (('下', 1, 9, 45), ('一', 43, 10, 40), ('把', 80, 7, 46), ('剑', 113, 6, 47)): got[ch].seek(0); d.text((x*k, y*k), ch, font=ImageFont.truetype(got[ch], s*k), fill=255, stroke_width=1 if ch == '剑' else 3)
    m = big.resize((TW, TH), Image.BOX).point(lambda v: 255 if v > 104 else 0); q = m.load()
    p = Pad(TW, TH, 0, 0); im = p.im; o = im.load(); ramp = ['#fff8d8', '#fff0ae', '#ffe07a', '#ffc94e', '#ffae38', '#f58a26', '#dc6420', '#b8432a']
    X = 157   # 剑身所在
    for y in range(TH):
        for x in range(TW):
            if q[x, y] and x < X-4: t = (y - 8)/46 + ((x ^ y) & 1)*.045; o[x, y] = hx(ramp[max(0, min(7, int(t*7.6)))])
    for y in range(TH-1, 0, -1):
        for x in range(TW):
            if o[x, y][3] and not o[x, y-1][3]: o[x, y] = hx('#ffffff' if y < 34 else '#ffe9a8')
    B = Pad(TW, TH, 0, 0); B.poly([(X-3.4, 17), (X+3.4, 17), (X+3.4, 55), (X, 63), (X-3.4, 55)], '#c3ccd6'); m2 = B.mask(); B.poly([(X-3.4, 17), (X-.6, 17), (X-.6, 62), (X-3.4, 55)], '#ffffff', clip=m2); B.poly([(X+1.6, 17), (X+3.6, 17), (X+3.6, 55), (X+1, 62)], '#7f8c9c', clip=m2); B.poly([(X-7.6, 12.6), (X+7.6, 12.6), (X+7.6, 16.6), (X-7.6, 16.6)], '#ffc94e'); B.poly([(X-7.6, 12.6), (X+7.6, 12.6), (X+7.6, 14), (X-7.6, 14)], '#fff0ae'); B.poly([(X-1.6, 4), (X+1.6, 4), (X+1.6, 13), (X-1.6, 13)], '#8a4a2e'); B.oval(X, 3, 2.6, 2.4, '#ffc94e'); im.alpha_composite(B.im)
    outline(im, hx('#3a0f14')); outline(im, hx('#1a0a12')); im.save(OUT/'title.png', optimize=True); print('title', im.size, im.getbbox())
if __name__ == '__main__':
    pack()
    if len(sys.argv) > 1: title(sys.argv[1])
