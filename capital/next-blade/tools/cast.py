"""补画样片里没有行走帧的人：诺拉、粮商、梅芙，以及新角色老铁匠。
上半身取自已定稿的站姿，裙摆随步子摆动，小腿和鞋重画；老铁匠用布兰的步态改头发、衣服，去掉背上的剑。
python3 cast.py  →  ../art/cast.png + cast.json"""
import json, math
from pathlib import Path
from PIL import Image, ImageDraw
from nora_face import MOOD, body as nora_body, cell as nora_cell, front, hx, profile, rearhead, tail, torso
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'next-blade/art'
INK = hx('#261622')
W, H, OX, OY = 130, 140, 65, 130   # 画布，脚底中心
F = Image.open(ROOT / 'royal/play/art/folk.png').convert('RGBA')
CREW = Image.open(ROOT / 'halls/play/art/people.png').convert('RGBA'); CM = json.loads((ROOT / 'halls/play/art/people.json').read_text())
BIG = Image.open(ROOT / 'pixel/art/people.png').convert('RGBA'); BM = json.loads((ROOT / 'pixel/art/people.json').read_text())
def cut(im, m): return im.crop((m['x'], m['y'], m['x'] + m['w'], m['y'] + m['h']))
frames = {}

# ---------- 小工具 ----------
def outline(im, col=INK):
    b = im.getbbox()
    if not b: return im
    p = im.load(); add = []
    for y in range(max(0, b[1]-1), min(im.height, b[3]+1)):
        for x in range(max(0, b[0]-1), min(im.width, b[2]+1)):
            if p[x, y][3]: continue
            if any(0 <= x+a < im.width and 0 <= y+b < im.height and p[x+a, y+b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): add.append((x, y))
    for q in add: p[q] = col
    return im
def shape(shapes, k=6):
    """高倍画多边形再缩回去，边缘落在整像素上。shapes: [(点, 颜色)]"""
    out = Image.new('RGBA', (W, H)); 
    for pts, c in shapes:
        m = Image.new('L', (W*k, H*k)); ImageDraw.Draw(m).polygon([(x*k, y*k) for x, y in pts], fill=255)
        m = m.resize((W, H), Image.BOX).point(lambda v: 255 if v > 118 else 0); out.paste(Image.new('RGBA', (W, H), hx(c)), (0, 0), m)
    return out
def rot(pts, a, ox=0, oy=0):
    c, s = math.cos(a), math.sin(a); return [(ox + x*c - y*s, oy + x*s + y*c) for x, y in pts]
def dark(c, k): r, g, b = (int(c[i:i+2], 16) for i in (1, 3, 5)); return '#%02x%02x%02x' % (int(r*k), int(g*k), int(b*k*1.04) if b*k*1.04 < 255 else 255)

# ---------- 裙装人物的侧身步态 ----------
def leg(hipx, footx, lift, ang, cfg, far):
    k = 0.66 if far else 1; hi, mid, lo = (dark(c, k) for c in cfg['boot']); hem = OY - cfg['ay'] + cfg['hem']
    ax, ay = OX + footx, OY - 8 - lift; kx, ky = OX + hipx, hem - 6; w = cfg.get('shaft', 4.4)
    foot = [(-4.2, -3), (-5.6, 1), (-9.6, 2.6), (-11.8, 5), (-11.8, 7.6), (4.6, 7.6), (4.9, 1), (4.4, -4)] if cfg.get('big', 1) else [(-3, -1), (-7, 2), (-11.5, 4), (-12, 7.6), (4.4, 7.6), (4.6, 2), (3.4, -2)]
    A = rot(foot, ang, ax, ay); sole = rot([(-11.8, 6.4), (-11.8, 7.8), (4.8, 7.8), (4.9, 6.4)], ang, ax, ay)
    top = cfg.get('skin'); S = []
    n = ((ax-kx), (ay-ky)); L = math.hypot(*n) or 1; px, py = -n[1]/L, n[0]/L   # 小腿的法线
    q = lambda t, d: (kx + n[0]*t + px*d, ky + n[1]*t + py*d)
    S.append(([q(0, w), q(1.05, w), q(1.05, -w), q(0, -w)], mid)); S.append(([q(0, w), q(1, w), q(1, w-2.2), q(0, w-2.2)], hi)); S.append(([q(0, -w), q(1, -w), q(1, -w+2.4), q(0, -w+2.4)], lo))
    S.append((A, mid)); S.append((rot([(-6, 1.6), (-10.6, 4), (-10.6, 5.2), (-5, 3.4)], ang, ax, ay), hi)); S.append((sole, lo))
    if top:  # 靴口以上露出的皮肤或裤脚
        t = cfg['cuff']; S.append(([q(0, w-.3), q(t, w-.3), q(t, -w+.3), q(0, -w+.3)], dark(top, k)))
        if cfg.get('band'): S.append(([q(t-.1, w), q(t, w), q(t, -w), q(t-.1, -w)], dark(cfg['band'], k)))
    return outline(shape(S))
def step(phase, S):
    """一只脚：前半程踩在地上往后走，后半程抬起往前送。返回 横移、抬高、脚掌角度"""
    p = phase % 1
    if p < .5: u = p / .5; return (-S/2 + S*u, 0 if u < .82 else (u-.82)*14, .22*(1-u/.18) if u < .18 else (-.5*(u-.78)/.22 if u > .78 else 0))
    u = (p-.5) / .5; e = u*u*(3-2*u); return (S/2 - S*e, 2.4 + 5.2*math.sin(math.pi*u)*(1-u*.3), -.55*(1-u*1.5) if u < .66 else .22*(u-.66)/.34)
def upper(cell, cfg, spread=0, sway=0, lean=0):
    out = Image.new('RGBA', (W, H)); p = out.load(); q = cell.load(); w0, hem, cx = cfg['waist'], cfg['hem'], cfg['cx']; top = OY - cfg['ay']
    for y in range(0, hem + 1):
        t = max(0, (y - w0) / (hem - w0)); sh = round(-lean*(hem - y)/hem)
        for X in range(W):
            x = (X - OX - sh - sway*t*t) / (1 + spread*t) + cx; xi = math.floor(x + .5)
            if 0 <= xi < cell.width and q[xi, y][3] and not cfg.get('skip', lambda x, y: False)(xi, y): p[X, top + y] = q[xi, y]
    return out
def side_walk(name, cell, cfg, n=12, run=False, extra=None):
    S = cfg['stride'] * (1.35 if run else 1) / 2
    for i in range(n):
        ph = i / n; near, far = step(ph, S), step(ph + .5, S); im = Image.new('RGBA', (W, H))
        amp = abs(math.cos(ph * 2 * math.pi)); bob = round(1.6*amp) if not run else round(3*amp) - 3
        im.alpha_composite(leg(cfg['hip'] + far[0]*.32, cfg['hip'] + far[0], far[1]*(1.6 if run else 1), far[2]*(1.4 if run else 1), cfg, True)); im.alpha_composite(leg(cfg['hip'] + near[0]*.32, cfg['hip'] + near[0], near[1]*(1.6 if run else 1), near[2]*(1.4 if run else 1), cfg, False))
        up = upper(cell, cfg, spread=(.16 if run else .09)*amp - .02, sway=math.sin(ph*2*math.pi)*1.8 + (5 if run else 1), lean=6 if run else 1)
        im.alpha_composite(up, (0, bob) if bob >= 0 else (0, 0)) if bob >= 0 else im.alpha_composite(up.crop((0, -bob, W, H)), (0, 0))
        frames[f'{name}{i}'] = im
def front_walk(name, cell, cfg, boots, n=12):
    """朝镜头或背对镜头走：左右脚轮流抬起，前后错开"""
    for i in range(n):
        ph = i / n; im = Image.new('RGBA', (W, H)); amp = abs(math.sin(ph * 2 * math.pi)); order = []
        for j, (box, dx) in enumerate(boots):
            p = (ph + .5*j) % 1; up = math.sin((p-.5)*2*math.pi)*5 if p > .5 else 0; fwd = math.cos(p*2*math.pi)*2.2
            order.append((fwd, box, dx, up))
        for fwd, box, dx, up in sorted(order, key=lambda o: o[0]):
            b = cell.crop(box); im.alpha_composite(b, (OX - cfg['cx'] + box[0] + dx, max(0, round(OY - cfg['ay'] + box[1] + fwd - up))))
        sway = math.sin(ph*2*math.pi); u = upper(cell, cfg, spread=.05*amp, sway=sway*1.6)
        im.alpha_composite(u, (0, 0) if amp > .6 else (0, 1)); frames[f'{name}{i}'] = im
def still(name, cell, cfg):
    im = Image.new('RGBA', (W, H)); im.alpha_composite(cell, (OX - cfg['cx'], OY - cfg['ay'])); frames[name] = im

# ---------- 诺拉 ----------
NORA = dict(ay=109, hem=91, waist=58, cx=29, hip=0, stride=60, boot=('#a85a22', '#8a4a20', '#5e2a20'), skin='#12304a', cuff=.3)
nora = {'_' + m: front(m) for m in MOOD}; nora[''] = nora['_smile']
for k, c in nora.items(): still('nora' + k, c, NORA)
still('nora_side', profile(), NORA); still('nora_side_blink', profile('shut'), NORA); still('nora_down', nora[''], NORA)
def nora_arm(cell, up):
    """手从口袋里抽出来：up 时举手打招呼或敲门"""
    c = cell.copy(); p = c.load()
    for y in range(56, 68):
        for x in range(31, 42):
            r, g, b, a = p[x, y]
            if a and (r > 140 and g > 110 or (x < 41 and y < 64 and r > 90 and g > 80)): p[x, y] = hx('#7e4920') if x < 38 else hx('#5e2a20')
    return c
def back(cell, cx, hair_rows, tex, fill, skirt_from):
    """背面：右半身对称过来，脸换成一整头头发"""
    c = Image.new('RGBA', cell.size); q = cell.load(); p = c.load()
    for y in range(hair_rows - 3, cell.height):
        for x in range(cell.width):
            m = x if x >= cx else 2*cx - x
            if 0 <= m < cell.width and q[m, y][3]: p[x, y] = q[m, y]
    fill(p, q)
    for y in range(hair_rows):
        for x in range(cell.width):
            if q[x, y][3]: p[x, y] = tex(x, y, q)
    return c
def is_hair(c): r, g, b, a = c; return a and r > g*1.55 and g > b*1.05 and r > 100 and not (r > 235 and g > 170)
def nora_fill(p, q):
    for y in range(38, 58):
        a = {38: 99, 39: 99, 40: 23, 41: 22}.get(y, 21)      # 肩线斜下去
        for x in range(a, 59 - a):
            if y < 56: p[x, y] = hx('#0c4852') if (x + y) % 9 else hx('#0a3a46')
            if x in (a, 58 - a): p[x, y] = hx('#08262e')
    for y in range(42, 56): p[29, y] = hx('#08262e')
    for x in range(24, 35): p[x, 54] = hx('#08262e'); p[x, 55] = hx('#11606a')
nb = Image.new('RGBA', (64, 122)); nb.paste(back(nora_cell(torso()), 29, 41, lambda x, y, q: (0, 0, 0, 0), nora_fill, 58), (4, 10)); nb.alpha_composite(torso('rear').crop((24, 45, 41, 51)), (24, 45))
for t in (tail('rear')[0], rearhead(), tail('rear')[1]): nb.alpha_composite(t)
nb = nora_cell(nb); still('nora_up', nb, NORA)
LB, RB = (12, 90, 29, 110), (31, 90, 46, 112)
UPB = [((31, 90, 46, 112), 0), ((13, 90, 29, 112), 0)]
front_walk('nora_up', nb, NORA, UPB); 
for i in range(12): pass
side_walk('nora_side', profile(), NORA); side_walk('nora_run', profile('call'), NORA, n=10, run=True); front_walk('nora_down', nora[''], NORA, [(LB, 0), (RB, 0)])
# 招手、敲门：袖子举起来
def raised(mood, hand, elbow=(48, 51), shoulder=(39.5, 42.5), finger=False):
    c = nora_arm(front(mood, hair=False), True); im = Image.new('RGBA', (W, H)); im.alpha_composite(c, (OX - NORA['cx'], OY - NORA['ay'])); dx, dy = OX - NORA['cx'], OY - NORA['ay']; p = im.load()
    for y in range(41, 62):        # 原来的手臂
        for x in range(36, 48):
            r, g, b, a = p[x+dx, y+dy]
            if a and (x > 38 or r > 120): p[x+dx, y+dy] = (0, 0, 0, 0) if x > 39 or y > 57 and x > 41 else hx('#08262e')
    S = lambda a, b, w0, w1, col: ([(a[0]+dx + nx*w0, a[1]+dy + ny*w0) for nx, ny in [N(a, b)]] + [(b[0]+dx + nx*w1, b[1]+dy + ny*w1) for nx, ny in [N(a, b)]] + [(b[0]+dx - nx*w1, b[1]+dy - ny*w1) for nx, ny in [N(a, b)]] + [(a[0]+dx - nx*w0, a[1]+dy - ny*w0) for nx, ny in [N(a, b)]], col)
    def N(a, b): l = math.hypot(b[0]-a[0], b[1]-a[1]) or 1; return (-(b[1]-a[1])/l, (b[0]-a[0])/l)
    hx0, hy0 = hand; wr = (elbow[0] + (hand[0]-elbow[0])*.8, elbow[1] + (hand[1]-elbow[1])*.8)
    arm = shape([S(shoulder, elbow, 4.6, 4.2, '#fefef9'), S(elbow, wr, 4.2, 3.2, '#fefef9'), S((shoulder[0]-1, shoulder[1]+3), (elbow[0]-1, elbow[1]+2.4), 1.3, 1.6, '#c0b9ad'), S((elbow[0]+3, elbow[1]), (wr[0]+2.2, wr[1]), 1.2, 1, '#ded7c2')])
    P = lambda *q: [(hx0+dx+u, hy0+dy+v) for u, v in q]
    bits = [(P((-2.2, 5), (2.2, 5), (2, 1), (-2, 1)), '#f4ceb6'), (P((-3.4, -2), (3, -2.4), (3.4, 1.6), (2, 3.4), (-2, 3.4), (-3.4, 1.4)), '#feecda'), (P((-3.4, .4), (-5, -1.6), (-4, -2.8), (-2, -.6)), '#feecda')]
    if finger: bits.append((P((-1.2, -8.4), (1.2, -8.4), (1.2, -1), (-1.2, -1)), '#feecda'))
    else: bits += [(P((u, -6.6 + abs(u+.4)*.5), (u+1.5, -6.6 + abs(u+.4)*.5), (u+1.5, -1), (u, -1)), '#feecda' if j % 2 else '#fbe0ca') for j, u in enumerate((-3.4, -1.7, 0, 1.7))]
    hand_ = shape(bits)
    q = arm.load()
    for x, y in ((elbow[0]-2, elbow[1]-1), (elbow[0], elbow[1]-4), (shoulder[0]+3, shoulder[1]+3)): q[round(x)+dx, round(y)+dy] = hx('#2f2a3a'); q[round(x)+dx+1, round(y)+dy] = hx('#2f2a3a')   # 袖口的墨点
    im.alpha_composite(outline(hand_)); im.alpha_composite(outline(arm))
    for t in tail(): im.alpha_composite(t.crop((4, 10, 64, 122)), (dx, dy))      # 马尾搭在举起的袖子前面
    return im
frames['nora_wave0'] = raised('laugh', (53, 35)); frames['nora_wave1'] = raised('laugh', (59, 38)); frames['nora_one'] = raised('wink', (53, 36), finger=True); frames['nora_knock0'] = raised('glance', (55, 39)); frames['nora_knock1'] = raised('glance', (57, 37))

# ---------- 粮商 ----------
TR = dict(ay=106, hem=95, waist=60, cx=32, hip=2, stride=46, boot=('#7a3528', '#5b2320', '#33141a'), skin='#f09c90', cuff=.72, shaft=3.2, big=0, skip=lambda x, y: y > 93 and 24 < x < 47)
tr = cut(CREW, CM['trader']); still('trader', tr, TR); still('trader_side', tr, TR); side_walk('trader_side', tr, TR)

# ---------- 梅芙 ----------
MV = dict(ay=106, hem=90, waist=58, cx=22, hip=1, stride=52, boot=('#8a7030', '#6e5528', '#5a2c20'), skin='#fbe3cf', cuff=.3, band='#fffdf6', shaft=4)
mv = cut(CREW, CM['maeve_greet']); still('maeve', mv, MV); still('maeve_down', mv, MV); still('maeve_side', mv, MV); side_walk('maeve_side', mv, MV); front_walk('maeve_down', mv, MV, [((8, 88, 24, 106), 0), ((25, 88, 39, 109), 0)])

# ---------- 老铁匠：布兰的骨架，灰白头发，围裙，没有剑 ----------
def ramp(cols, l): return hx(cols[max(0, min(len(cols)-1, int(l * len(cols))))])
GREY = ['#4a4650', '#6d6974', '#8f8b92', '#b3afb2', '#d6d2cf', '#ece8e2']; SHIRT = ['#1d2a30', '#2c4148', '#3c5a5e', '#4f7474', '#6d9388']; OCHRE = ['#4a2a1c', '#7a4a22', '#a86c2c', '#d0943c', '#e6b65a']; HIDE = ['#2a1a1a', '#4a2c22', '#6a4230', '#8a5a3e', '#a87a54', '#c09a72']
def smith(name):
    m = BM[name]; c = cut(BIG, m); p = c.load(); w, h = c.size; ax, ay = m['ax'], m['ay']; view = name.split('_')[1].rstrip('0123456789') if '_' in name else 'front'
    # 头部：最上面一行头发作基准
    top = next(y for y in range(h) if any(p[x, y][3] for x in range(w))); headx = [x for x in range(w) for y in range(top, top+14) if p[x, y][3]]; hl, hr = min(headx), max(headx); mid = (hl+hr)/2
    for y in range(h):
        for x in range(w):
            r, g, b, a = p[x, y]
            if not a: continue
            v = max(r, g, b)/255; s = (max(r, g, b) - min(r, g, b))/max(1, max(r, g, b)); red = r > g*2.4 and r > b*1.9 and r > 70; blue = b > r*1.05
            Y = y - top
            # 背后的剑柄（肩膀外侧、头旁边）
            hilt = (view in ('down', 'front') and x > hr + 1 - (Y > 28) and 16 < Y < 33 + (0)) or (view == 'side' and x > hr + 3 and 14 < Y < 33) or (view == 'up' and x < hl - 1 and 16 < Y < 33)
            if hilt and not (blue and Y > 27 and v > .3): p[x, y] = (0, 0, 0, 0); continue
            dk = v < .17
            if Y < 40 and not red and v < .42 and r >= b and not (r > 120) and hl - 3 <= x <= hr + 5 and (Y < 28 or view != 'up'):
                if (r, g, b) != INK[:3] and not (view == 'side' and Y > 33 and x > mid + 3): p[x, y] = ramp(GREY, min(.99, v*2.5 + (.12 if x < mid else 0)) if view != 'up' else min(.95, .62 - (x-mid)/60 - (Y-10)/60 + (.16 if (x*2 + Y*3 + (x//5)*4) % 13 < 4 else 0))) if not (dk and v < .13) else (hx('#3a3640') if view != 'up' or (x*5 + y*3) % 11 < 3 else hx('#6d6974') if x > mid + 4 or (x + y*2) % 7 < 2 else hx('#8f8b92'))
            elif red: p[x, y] = ramp(OCHRE, min(.99, v*1.05))
            elif blue and s < .5 and Y < 62: p[x, y] = ramp(HIDE, min(.99, v*.95)) if v > .16 else p[x, y]
            elif r > g > b and s > .42 and v > .18 and not (r > 200 and g > 130) and 38 < Y < 92: p[x, y] = ramp(SHIRT, min(.99, v*1.25))
    im = Image.new('RGBA', (W, H)); im.alpha_composite(c, (OX - ax, OY - ay)); q = im.load()
    # 去掉剑柄后只补头肩那一段断开的描边
    e = im.copy(); outline(e); e = e.load()
    for y in range(OY - ay + top + 14, OY - ay + top + 36):
        for x in range(W):
            if not q[x, y][3] and e[x, y][3] and any(q[x+a, y+b][3] and q[x+a, y+b][:3] != INK[:3] and sum(q[x+a, y+b][:3]) > 150 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): q[x, y] = INK
    # 皮围裙
    A = {'down': (-14, 13, 47, 84), 'front': (-13, 10, 47, 84), 'side': (-13, 3, 47, 82)}.get(view)
    if A:
        for y in range(A[2], A[3]):
            t = (y - A[2])/(A[3] - A[2]); l, r = A[0]*(.62 + .4*min(1, t*2)), A[1]*(.62 + .4*min(1, t*2))
            for x in range(round(l), round(r) + 1):
                X, Yy = OX + x, OY - ay + top + y
                c0 = q[X, Yy]
                if c0[3] and c0[:3] != INK[:3] and not (c0[0] > 200 and c0[1] > 140): 
                    e = x <= l + 1 or x >= r - 1; q[X, Yy] = hx('#4a2c22') if e else hx('#8a5a3e') if x < l + (r-l)*.3 else hx('#6a4230') if (x*3 + y) % 17 else hx('#55342a')
    return im
for n in BM:
    if n.startswith('bran') and not n.endswith('blink'): frames['old' + n[4:]] = smith(n)
def calm_mouth(im, ax, ay):      # 老铁匠平时合着嘴。原来借的姿势一直咬着牙
    p = im.load(); X, Y = OX - ax, OY - ay; hair = [hx(c) for c in ('#d8d4d2', '#b4b0b4', '#8d8a92')]
    for y in range(33, 38):
        for x in range(18, 28): p[X+x, Y+y] = hair[(x*2 + y*3) % 7 % 3 if (x + y) % 3 else 0]
    for x in range(18, 28): p[X+x, Y+33] = hx('#3a343c')
    for x in range(20, 26): p[X+x, Y+34] = hx('#a8604f')
    for x in range(19, 27): p[X+x, Y+32] = hair[0 if x % 3 else 1]
for n, im in frames.items():        # 围裙底下透出来的扣子反光，散成几粒白点，抹掉
    if n.startswith('old') and 'up' not in n:
        p = im.load(); b = im.getbbox()
        for y in range(b[1] + 50, b[1] + 86):
            for x in range(OX - 12, OX + 11):
                c = p[x, y]
                if c[3] and min(c[:3]) > 150 and max(c[:3]) - min(c[:3]) < 40: p[x, y] = hx('#6a4230')
b = frames['old'].getbbox(); calm_mouth(frames['old'], OX - b[0], OY - b[1])

# ---------- 打包 ----------
def pack():
    OUT.mkdir(exist_ok=True); items = []
    for n, im in frames.items():
        b = im.getbbox(); items.append((n, im.crop(b), OX - b[0], OY - b[1]))
    items.sort(key=lambda t: -t[1].height); SW = 1024; x = y = rowh = 0; meta = {}; pos = []; seen = {}
    for n, c, ax, ay in items:
        key = (c.size, c.tobytes())
        if key in seen: meta[n] = {**seen[key], 'ax': ax, 'ay': ay, 'face': -1 if '_side' in n or '_run' in n else 1}; continue
        if x + c.width > SW: x = 0; y += rowh + 1; rowh = 0
        m = dict(x=x, y=y, w=c.width, h=c.height, ax=ax, ay=ay, waist=round(c.height*.58), face=-1 if '_side' in n or '_run' in n else 1); meta[n] = m; seen[key] = m; pos.append((c, x, y)); x += c.width + 1; rowh = max(rowh, c.height)
    sheet = Image.new('RGBA', (SW, y + rowh)); [sheet.paste(c, (a, b)) for c, a, b in pos]
    sheet.save(OUT / 'cast.png', optimize=True); (OUT / 'cast.json').write_text(json.dumps(meta, separators=(',', ':'), sort_keys=True)); print(len(meta), sheet.size, (OUT / 'cast.png').stat().st_size)
if __name__ == '__main__': pack()
