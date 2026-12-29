"""样片道具：车队的马和车篷、蓝底金狮、订单钩、面粉袋、凳子、小圆盾、料捆、订单。
python3 props.py  →  ../art/props.png + props.json"""
import json, math
from pathlib import Path
from PIL import Image, ImageDraw
import cast as K
from cast import hx, INK, ROOT, OUT
frames = {}
class Pad:
    """一张小画布，原点在 (ox, oy)。多边形先放大画再收回整像素"""
    def __init__(s, w, h, ox, oy): s.im = Image.new('RGBA', (w, h)); s.w, s.h, s.ox, s.oy = w, h, ox, oy
    def poly(s, pts, c, k=6, clip=None):
        # 只在图形的外框里放大计算
        xs, ys = [x+s.ox for x, y in pts], [y+s.oy for x, y in pts]; x0, y0, x1, y1 = max(0, math.floor(min(xs))-1), max(0, math.floor(min(ys))-1), min(s.w, math.ceil(max(xs))+1), min(s.h, math.ceil(max(ys))+1)
        full = Image.new('L', (s.w, s.h))
        if x1 <= x0 or y1 <= y0: return full
        m = Image.new('L', ((x1-x0)*k, (y1-y0)*k)); ImageDraw.Draw(m).polygon([((x-x0)*k, (y-y0)*k) for x, y in zip(xs, ys)], fill=255)
        full.paste(m.resize((x1-x0, y1-y0), Image.BOX).point(lambda v: 255 if v > 118 else 0), (x0, y0))
        if clip is not None: full = Image.composite(full, Image.new('L', full.size), clip)
        s.im.paste(Image.new('RGBA', (s.w, s.h), hx(c)), (0, 0), full); return full
    def oval(s, x, y, a, b, c, clip=None, t0=0, t1=math.tau): return s.poly([(x + a*math.cos(t0+(t1-t0)*i/40), y + b*math.sin(t0+(t1-t0)*i/40)) for i in range(41)], c, clip=clip)
    def line(s, pts, w, c, clip=None):
        for (x, y), (u, v) in zip(pts, pts[1:]):
            l = math.hypot(u-x, v-y) or 1; nx, ny = -(v-y)/l*w/2, (u-x)/l*w/2; s.poly([(x+nx, y+ny), (u+nx, v+ny), (u-nx, v-ny), (x-nx, y-ny)], c, clip=clip)
    def dot(s, x, y, c, w=1, h=1):
        for j in range(h):
            for i in range(w):
                X, Y = round(x+s.ox)+i, round(y+s.oy)+j
                if 0 <= X < s.w and 0 <= Y < s.h: s.im.putpixel((X, Y), hx(c))
    def put(s, im, x, y): s.im.alpha_composite(im, (round(x+s.ox), round(y+s.oy)))
    def mask(s): return s.im.getchannel('A').copy()
    def ink(s): K.outline(s.im); return s
    def save(s, name): frames[name] = (s.im, s.ox, s.oy)
NAVY = ('#2f58a0', '#1d3f7e', '#142c60', '#0d1d46'); GOLD = ('#ffe9a6', '#e8b54c', '#a8742c', '#6b4420'); WOOD = ('#c98f5a', '#a0683c', '#7a4a2a', '#4f2e1e')

# ---------- 金狮：直接取广场公会盾牌上的那一头 ----------
def lion():
    src = Image.new('RGBA', (352*5, 1152))
    for i in range(5): src.paste(Image.open(ROOT / f'royal/play/art/front{i}.png').convert('RGBA'), (352*i, 0))
    c = src.crop((925+28, 430+33, 925+62, 430+73)); p = c.load(); out = Image.new('RGBA', c.size); q = out.load()
    for y in range(c.height):
        for x in range(c.width):
            r, g, b, a = p[x, y]
            if r > b + 26 and r > 84:
                v = r/255; q[x, y] = hx(GOLD[0] if v > .84 else GOLD[1] if v > .62 else GOLD[2] if v > .42 else GOLD[3])
    return out
LION = lion(); frames['lion'] = (LION, 17, 20)
def emblem(p, x, y, r=25):
    """蓝底金边的盾形狮徽"""
    S = [(-r, -r*1.05), (r, -r*1.05), (r, r*.2), (r*.62, r*.9), (0, r*1.35), (-r*.62, r*.9), (-r, r*.2)]
    k = (r-3)/r; p.poly([(x+a, y+b) for a, b in S], GOLD[2]); p.poly([(x+a-.6, y+b-.8) for a, b in [(u*.96, v*.96) for u, v in S]], GOLD[1]); p.poly([(x+a*k, y+b*k) for a, b in S], NAVY[2]); p.poly([(x+a*k*.98-1, y+b*k*.98-1) for a, b in S[:3]+[(0, r*1.2), S[6]]], NAVY[1]); p.put(LION, x-17, y-19)

# ---------- 披着狮纹马衣的挽马，脸朝右 ----------
def horse(i, n=8):
    p = Pad(190, 150, 92, 140); ph = i/n; coat = ('#8a5a38', '#6b4028', '#4a2a1e')
    def hleg(x, off, far):
        dx, lift, ang = K.step((ph+off) % 1, 26); dx = -dx; hi, mid, lo = (K.dark(c, .68 if far else 1) for c in coat); L = Pad(190, 150, 92, 140)
        kx, ky = x + dx*.35 + (3 if lift else 0), -19 - lift*.5; ax, ay = x + dx, -6 - lift
        L.poly([(x-6, -42), (x+6, -42), (kx+4.4, ky), (ax+3.2, ay), (ax-3.2, ay), (kx-4, ky)], mid); L.poly([(x+2, -42), (x+6, -42), (kx+4.4, ky), (ax+3.2, ay), (ax+1, ay), (kx+1.6, ky)], hi)
        L.poly([(ax-4.4, ay-3), (ax+4, ay-3), (ax+5, ay+1.4), (ax-5, ay+1.4)], '#e6d8c4' if not far else '#a89a90'); L.poly([(ax-4.8, ay+1), (ax+5, ay+1), (ax+6.4, ay+6), (ax-5.4, ay+6)], '#2b2028'); L.ink(); p.im.alpha_composite(L.im)
    hleg(34, .25, True); hleg(-36, .75, True)
    b = round(1.4*abs(math.cos(ph*2*math.pi))); nod = round(1.8*math.sin(ph*4*math.pi))
    T = Pad(190, 150, 92, 140); w = math.sin(ph*2*math.pi)*3; T.poly([(-50, -80+b), (-57, -76+b), (-66+w, -52), (-68+w, -30), (-60+w, -26), (-57, -46), (-49, -66+b)], '#33211f'); T.line([(-56, -72+b), (-62+w, -34)], 2, '#5b3b30'); T.ink(); p.im.alpha_composite(T.im)
    hleg(-28, 0, False); hleg(42, .5, False)
    # 头和颈
    H = Pad(190, 150, 92, 140); q = lambda *a: [(x, y+b+nod) for x, y in a]
    H.poly(q((26, -80), (36, -106), (50, -121), (60, -119), (62, -100), (56, -76), (50, -64)), coat[1])
    H.poly(q((48, -119), (56, -124), (66, -120), (78, -106), (88, -96), (89, -88), (82, -84), (74, -88), (64, -96), (56, -98)), coat[0]); H.poly(q((56, -98), (64, -96), (74, -88), (82, -84), (80, -83), (70, -87), (58, -92)), coat[2]); H.poly(q((78, -104), (89, -95), (89, -88), (82, -84), (77, -92)), '#b9937a')
    H.poly(q((50, -120), (50, -130), (55, -123)), coat[0]); H.poly(q((55, -121), (57, -131), (61, -121)), coat[1])
    H.poly(q((30, -96), (36, -110), (48, -124), (58, -123), (66, -117), (56, -118), (48, -110), (42, -98), (36, -84)), '#33211f'); H.line(q((38, -102), (46, -114)), 1.6, '#5b3b30')
    H.line(q((60, -119), (64, -96)), 2, '#b8382f'); H.line(q((76, -107), (73, -89)), 2, '#b8382f'); H.line(q((62, -108), (75, -97)), 1.6, '#b8382f')
    for a, c in ((68, -110), (69, -110), (68, -109), (69, -109)): H.dot(a, c+b+nod, '#1a1016')
    H.dot(69, -111+b+nod, '#ffffff'); H.dot(85, -92+b+nod, '#4a2a28', 2, 1); H.line(q((80, -86), (87, -87)), 1, '#7a5648'); H.ink(); p.im.alpha_composite(H.im)
    # 马衣
    C = Pad(190, 150, 92, 140); hem = [(x, -27 + 1.6*math.sin(x*.16 + ph*2*math.pi)) for x in range(54, -57, -5)]
    body = [(-54, -66+b), (-49, -80+b), (-30, -86+b), (-6, -82+b), (16, -84+b), (30, -92+b), (38, -106+b+nod), (47, -100+b+nod), (55, -78+b), (57, -60+b)] + hem
    m = C.poly(body, NAVY[1]); C.poly([(-54, -66+b), (-49, -80+b), (-30, -86+b), (-6, -82+b), (16, -84+b), (30, -92+b), (38, -106+b), (42, -98+b), (24, -80+b), (-30, -76+b), (-50, -62+b)], NAVY[0], clip=m)
    for x in (-42, -22, 26, 44): C.poly([(x, -70+b), (x+4, -70+b), (x+7+2*math.sin(ph*6.28+x), -22), (x+1, -22)], NAVY[2], clip=m)
    C.line([(x, y-2.4) for x, y in hem], 3, GOLD[1], clip=m); C.line([(x, y-.6) for x, y in hem], 1.4, GOLD[2], clip=m); C.line([(-49, -79+b), (-30, -85+b), (-6, -81+b), (16, -83+b), (30, -91+b), (38, -105+b)], 1.6, GOLD[1], clip=m)
    C.put(LION, -12, -72+b); C.poly([(48, -86+b), (55, -78+b), (57, -60+b), (50, -56+b), (44, -72+b)], '#7a4a2a', clip=m); C.line([(46, -90+b), (53, -58+b)], 2, GOLD[1], clip=m); C.ink(); p.im.alpha_composite(C.im)
    p.save(f'horse{i}')
if __name__ == '__main__':
    for i in range(8): horse(i)
# ---------- 车 ----------
def wagon():
    p = Pad(200, 170, 96, 160); arch = [(-78, -46)] + [(-76 + 152*i/24, -112 - 22*math.sin(math.pi*i/24)**.6) for i in range(25)] + [(78, -46)]
    m = p.poly(arch, NAVY[1]); p.poly([(-76, -112)] + [(-76 + 152*i/24, -112 - 22*math.sin(math.pi*i/24)**.6) for i in range(25)] + [(76, -104), (0, -118), (-76, -100)], NAVY[0], clip=m)
    for x in (-60, -30, 33, 62): p.poly([(x, -140), (x+5, -140), (x+6, -46), (x+1, -46)], NAVY[2], clip=m); p.poly([(x+5, -140), (x+7, -140), (x+8, -46), (x+6, -46)], NAVY[0], clip=m)
    p.poly([(60, -140), (80, -140), (80, -44), (66, -44)], NAVY[2], clip=m); p.line([(-80, -52), (80, -52)], 5, GOLD[1], clip=m); p.line([(-80, -50), (80, -50)], 1.6, GOLD[2], clip=m)
    for x in range(-76, 78, 9): p.poly([(x, -50), (x+8, -50), (x+4, -43)], GOLD[1])
    emblem(p, 0, -89, 27); p.ink()
    B = Pad(200, 170, 96, 160); B.poly([(-82, -44), (92, -44), (88, -24), (-78, -24)], WOOD[1])
    for y in (-38, -31): B.line([(-82, y), (91, y)], 1, WOOD[3])
    B.line([(-82, -43), (92, -43)], 2, WOOD[0]); 
    for x in (-70, -4, 60): B.poly([(x, -44), (x+6, -44), (x+6, -24), (x, -24)], WOOD[2]); B.dot(x+2, -40, '#d5dae0'); B.dot(x+2, -29, '#d5dae0')
    B.poly([(86, -58), (96, -58), (97, -40), (86, -40)], WOOD[2]); B.ink(); p.im.alpha_composite(B.im); p.save('wagon')
wagon()
for i in range(4):
    p = Pad(56, 56, 28, 28); p.oval(0, 0, 23, 23, WOOD[3]); p.oval(-.6, -.6, 21.6, 21.6, WOOD[1]); p.oval(0, 0, 17.4, 17.4, '#000001')
    for k in range(4): a = math.pi*k/4 + i*math.pi/16; p.line([(-19*math.cos(a), -19*math.sin(a)), (19*math.cos(a), 19*math.sin(a))], 3.4, WOOD[2]); p.line([(-19*math.cos(a)-.7, -19*math.sin(a)-.7), (19*math.cos(a)-.7, 19*math.sin(a)-.7)], 1.2, WOOD[0])
    p.oval(0, 0, 5.4, 5.4, '#5e6675'); p.oval(-.8, -.8, 3, 3, '#c3ccd6'); q = p.im.load()
    for y in range(56):
        for x in range(56):
            if q[x, y][:3] == (0, 0, 1): q[x, y] = (0, 0, 0, 0)
    p.ink().save(f'wheel{i}')
# ---------- 铺里挂订单的三只钩（贴着右墙的斜度） ----------
def hooks():
    p = Pad(60, 34, 2, 4); s = .40; q = lambda x, y: (x, y + x*s)
    p.poly([q(0, 0), q(50, 0), q(50, 8), q(0, 8)], WOOD[2]); p.poly([q(0, 0), q(50, 0), q(50, 2), q(0, 2)], WOOD[0]); p.poly([q(0, 6), q(50, 6), q(50, 8), q(0, 8)], WOOD[3]); p.ink()
    for x in (9, 25, 41): X, Y = q(x, 4); p.dot(X-1, Y-1, '#d5dae0', 2, 2); p.dot(X, Y+1, '#39404e', 1, 4); p.dot(X-1, Y+5, '#39404e', 1, 1); p.dot(X-2, Y+3, '#aab2be', 1, 2)
    p.save('hooks')
hooks()
def ticket():
    p = Pad(16, 22, 7, 2); p.poly([(-5, 0), (5, 1), (5, 16), (-5, 15)], '#f6e6bd'); p.poly([(3, 1), (5, 1), (5, 16), (3, 16)], '#dcc08a'); p.ink()
    for y, w in ((4, 6), (7, 7), (10, 4)): p.dot(-3, y, '#a08060', w, 1)
    p.dot(1, 11, '#b8382f', 3, 3); p.save('ticket')
ticket()

def arm():   # 芬恩举起来够钩子的手臂，肩在原点
    p = Pad(40, 60, 12, 50); p.line([(0, 0), (6, -17)], 9, '#dcc08a'); p.oval(0, 0, 4.6, 4.6, '#dcc08a'); p.line([(-1.4, 0), (4.6, -17)], 4, '#f7e6bd'); p.ink(); q = Pad(40, 60, 12, 50); q.line([(6, -16), (10, -31)], 7, '#7d4a2e'); q.oval(10, -33, 4.4, 4.6, '#7d4a2e'); q.line([(5, -18), (9, -31)], 2.6, '#a86b42'); q.line([(11, -35), (12, -40)], 2.6, '#a86b42'); q.ink(); p.im.alpha_composite(q.im); p.save('finn_arm')
arm()
def hammer():   # 手柄握点在原点，锤头朝上
    p = Pad(40, 50, 20, 40); p.line([(0, 8), (0, -22)], 4, '#9a6238'); p.line([(-1, 8), (-1, -22)], 1.4, '#c98f5a'); p.ink(); q = Pad(40, 50, 20, 40); q.poly([(-9, -31), (8, -31), (8, -22), (-9, -22)], '#77808f'); q.poly([(-9, -31), (8, -31), (8, -28), (-9, -28)], '#c3ccd6'); q.ink(); p.im.alpha_composite(q.im); p.save('hammer')
hammer()
def seal():
    p = Pad(18, 20, 9, 10); p.poly([(-6, -7), (6, -7), (7, -5), (7, 6), (5, 8), (-5, 8), (-7, 6), (-7, -5)], '#9aa4b2'); p.poly([(-4, -4), (4, -4), (4, 5), (-4, 5)], '#6b2a22'); p.line([(-5, -6), (5, -6)], 1, '#e4ebf2')
    for x, y in ((-3, -3), (2, -3), (-2, -1), (1, -1), (-1, 1), (0, 1)): p.dot(x, y, '#ffa53c')
    p.dot(-1, 3, '#fff0a8', 2, 1); p.ink().save('seal')
seal()

def stool():
    p = Pad(60, 60, 30, 50); [p.line([(x, -22), (x + d, 0)], 4, c) for x, d, c in ((-9, -4, '#6d4027'), (9, 4, '#6d4027'), (-2, -1, '#54301f'), (3, 1, '#54301f'))]; p.line([(-11, -9), (11, -9)], 2, '#54301f'); p.oval(0, -23, 16, 6.4, '#6d4027'); p.oval(0, -25, 16, 6.4, '#a8683f'); m = p.mask(); p.oval(-2, -26, 11, 3.6, '#c98f5a', clip=m); p.ink().save('stool')
stool()
def flour():
    p = Pad(60, 60, 30, 50); p.poly([(-13, -3), (-16, -13), (-12, -25), (-5, -30), (5, -30), (12, -25), (16, -13), (13, -3), (0, 0)], '#d8c4a0'); m = p.mask(); p.oval(-4, -16, 9, 12, '#efe0c0', clip=m); p.oval(-6, -20, 4, 6, '#fdf4dc', clip=m); p.line([(10, -24), (13, -12), (10, -3)], 3, '#b39a72', clip=m); p.poly([(-7, -37), (0, -34), (7, -38), (5, -29), (-5, -29)], '#efe0c0'); p.line([(-6, -30), (6, -30)], 3, '#8a5a36'); p.dot(-3, -13, '#b39a72', 6, 1); p.ink().save('flour')
flour()
def orders():
    p = Pad(40, 40, 20, 20); p.poly([(-9, -7), (8, -9), (10, 6), (-7, 8)], '#c9a56a'); p.poly([(-9, -9), (8, -11), (10, 3), (-7, 5)], '#fbefcf'); m = p.mask(); p.line([(-8, 0), (9, -2)], 2.4, '#2f58a0', clip=m); p.dot(0, -2, '#f0ae3e', 2, 2); p.ink().save('orders')
orders()
def ledger(op):
    p = Pad(50, 40, 25, 24)
    if op: p.poly([(-17, -7), (0, -10), (17, -13), (19, -2), (1, 2), (-15, 5)], '#5a2a1c'); p.poly([(-15, -7), (0, -9), (1, 0), (-13, 3)], '#fbefcf'); p.poly([(1, -10), (16, -12), (17, -3), (2, 0)], '#f0deb0'); [p.line([(-12, y), (-3, y-1.6)], 1, '#a08060') for y in (-4, -1)]
    else: p.poly([(-9, -6), (8, -9), (10, 1), (-7, 4)], '#7a2c34'); p.line([(-9, -6), (8, -9)], 1.6, '#b04a50'); p.line([(-7, 5), (10, 2)], 1.6, '#f0deb0')
    p.ink().save('ledger_open' if op else 'ledger_shut')
ledger(True); ledger(False)
def pack():
    items = []
    for n, (im, ox, oy) in frames.items(): b = im.getbbox(); items.append((n, im.crop(b), ox-b[0], oy-b[1]))
    items.sort(key=lambda t: -t[1].height); SW = 768; x = y = rh = 0; meta = {}; pos = []
    for n, c, ax, ay in items:
        if x + c.width > SW: x = 0; y += rh+1; rh = 0
        meta[n] = dict(x=x, y=y, w=c.width, h=c.height, ax=ax, ay=ay); pos.append((c, x, y)); x += c.width+1; rh = max(rh, c.height)
    s = Image.new('RGBA', (SW, y+rh)); [s.paste(c, (a, b)) for c, a, b in pos]; s.save(OUT/'props.png', optimize=True); (OUT/'props.json').write_text(json.dumps(meta, separators=(',', ':'))); print(len(meta), s.size, (OUT/'props.png').stat().st_size)
if __name__ == '__main__': pack()
