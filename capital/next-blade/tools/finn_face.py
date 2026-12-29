"""芬恩：重画正面和侧面的脸，补一整套背面，出能拆开搭配的眉、眼、嘴贴片。
python3 finn_face.py [目录]   改写 pixel/art/people.png + people.json，写 a09/cast/finn/art.png + art.json；给目录则另存总图
原来的底图固定在咧嘴笑，嘴角两道褶子也画死了，所以怎么换表情都僵。"""
import json, sys
from pathlib import Path
from PIL import Image
from nora_face import EYES, BROW, MOUTH, hx
ROOT = Path(__file__).resolve().parents[2]; ART = ROOT / 'pixel/art'; OUT = ROOT / 'a09/cast/finn'
S, LT, SH, BL = hx('#fcdcc8'), hx('#fff0e2'), hx('#e2a48c'), hx('#f7ad95')
C = {'K': hx('#2a1512'), '1': hx('#4a2413'), '2': hx('#8a4c1e'), '3': hx('#d08a3c'), 'w': hx('#ffffff'), 'e': hx('#f1e9e6'), 's': hx('#dc9c84'), 'M': hx('#9c5246'), 'R': hx('#e88474'), 'O': hx('#7a2a2c'), 'T': hx('#fff8f0')}
BR = hx('#6b3d26')
MOOD = {'calm': ('calm', 'calm', 'calm'), 'smile': ('calm', 'calm', 'smile'), 'grin': ('up', 'joy', 'grin'), 'oh': ('up', 'wide', 'oh'), 'talk': ('calm', 'calm', 'talk'), 'worry': ('worry', 'calm', 'wave'), 'think': ('knit', 'up', 'press'), 'low': ('calm', 'down', 'calm'), 'glance': ('up', 'right', 'corner'), 'shy': ('worry', 'left', 'smile'), 'firm': ('knit', 'calm', 'press'), 'blink': ('calm', 'shut', 'calm')}
NAMES = dict(calm='平静', smile='微笑', grin='开心', oh='惊讶', talk='说话', worry='担心', think='琢磨', low='低头看', glance='打量', shy='不好意思', firm='认真', blink='闭眼')
BROWS = {'calm': (17, 16, 16, 16, 16, 17), 'up': (15, 14, 14, 14, 14, 15), 'worry': (17, 17, 16, 16, 15, 15), 'knit': (15, 16, 16, 17, 17, 18)}
def put(p, x, y, rows, skin=None):
    for j, r in enumerate(rows):
        for i, c in enumerate(r):
            if c != '.': p[x+i, y+j] = C[c]
            elif skin: p[x+i, y+j] = skin
# ---------- 正面 ----------
def down_eyes(p, ox, oy, eyes):
    for y in range(19, 28):
        for x in range(13, 35):
            if 14 <= x <= 33 or y < 25: p[ox+x, oy+y] = S
    L, Rr = EYES[eyes]; put(p, ox+14, oy+18, L[1:] if L[0].strip('.') == '' else L); r = Rr or [q[::-1] for q in L]; put(p, ox+27, oy+18, r[1:] if r[0].strip('.') == '' else r)
    for x in (14, 15, 16, 17, 30, 31, 32, 33):
        for y in (25, 26): p[ox+x, oy+y] = BL
    for x, y in ((18, 26), (20, 25), (27, 25), (29, 26)): p[ox+x, oy+y] = hx('#dba084')     # 雀斑
    p[ox+23, oy+26] = SH; p[ox+24, oy+26] = SH
    for x, y in ((14, 27), (15, 27), (15, 28), (16, 28)):
        if sum(p[ox+x, oy+y][:3]) < 150 and sum(p[ox+x-1, oy+y][:3]) > 300: p[ox+x, oy+y] = SH
def down_mouth(p, ox, oy, m):
    for y in range(27, 32):
        for x in range(17, 31): p[ox+x, oy+y] = S
    x, y, rows = MOUTH[m]; put(p, ox+x, oy+y+1, rows)
def down_brow(p, ox, oy, b):
    if b == 'calm': return      # 平静时眉毛藏在刘海里
    for i, y in enumerate(BROWS[b]): p[ox+15+i, oy+y] = BR; p[ox+32-i, oy+y] = BR
# ---------- 侧面，朝左 ----------
SIDE = {'calm': ['.KKKK', 'Kw11K', '.wK2.', '.1K2.', '.233.'], 'wide': ['KKKKK', 'ew11K', 'ewK2e', 'e1K2e', '.233e'], 'shut': ['.....', '.....', 'K...K', '.KKK.', '.....'], 'joy': ['.....', '.KKK.', 'K...K', '.....', '.....'], 'down': ['.....', '.KKKK', 'K112K', '.233.', '.....'], 'up': ['.KKKK', 'wK12K', '.233.', '.eee.', '.....']}
SIDE.update({k: SIDE['calm'] for k in ('left', 'right', 'soft')})
SM = {'calm': (16, 31, ['MMM']), 'smile': (16, 30, ['...M', 'MMM.']), 'talk': (15, 30, ['OTTM', '.RR.']), 'grin': (15, 30, ['OTTTM', '.ORO.']), 'oh': (15, 30, ['OO', 'RO', 'OO']), 'press': (16, 31, ['MM']), 'wave': (16, 31, ['M.M', '.M.']), 'corner': (16, 30, ['..M', 'MM.']), 'pout': (16, 31, ['MM', '..M'])}
def side_eyes(p, ox, oy, eyes):
    for y in range(20, 29):
        for x in range(16, 25):
            if not (x > 23 and y < 24): p[ox+x, oy+y] = S
    put(p, ox+17, oy+21, SIDE[eyes])
    for x in range(18, 23): p[ox+x, oy+27] = BL; p[ox+x, oy+28] = BL
    p[ox+17, oy+27] = hx('#dba084'); p[ox+23, oy+26] = hx('#dba084')
def side_mouth(p, ox, oy, m):
    for y in range(29, 34):
        for x in range(16 if y > 29 else 17, 25): p[ox+x, oy+y] = S
    for y in (30, 31): p[ox+15, oy+y] = S
    x, y, rows = SM[m]; put(p, ox+x, oy+y, rows)
SB = {'calm': [(17, 18), (18, 17), (19, 17), (20, 17), (21, 18)], 'up': [(17, 16), (18, 15), (19, 15), (20, 15), (21, 16)], 'worry': [(17, 16), (18, 16), (19, 17), (20, 17), (21, 18)], 'knit': [(17, 19), (18, 18), (19, 18), (20, 17), (21, 17)]}
def side_brow(p, ox, oy, b):
    for x, y in SB[b]: p[ox+x, oy+y] = BR
# ---------- 三分之二侧身，敲铁和蹲着时用 ----------
def turn_eyes(p, ox, oy, eyes):
    for y in range(19, 30):
        for x in range(18, 36):
            if not (x > 33 and y > 26) and not (x < 19 and y > 27): p[ox+x, oy+y] = S
    L, Rr = EYES[eyes]; cut = lambda rows: rows[1:] if rows[0].strip('.') == '' else rows
    put(p, ox+17, oy+19, [r[1:6] + ('K' if r[6] == 'K' else '.') for r in cut(L)]); put(p, ox+27, oy+19, cut(Rr or [q[::-1] for q in L]))
    for x in (18, 19, 20, 30, 31, 32, 33): p[ox+x, oy+27] = BL
    for x, y in ((20, 26), (28, 26), (29, 28)): p[ox+x, oy+y] = hx('#dba084')
    p[ox+24, oy+27] = SH; p[ox+25, oy+27] = SH
def turn_mouth(p, ox, oy, m):
    for y in range(29, 34):
        for x in range(20, 30): p[ox+x, oy+y] = S
    x, y, rows = MOUTH[m]; put(p, ox+x+1, oy+y+2, rows)
def turn_brow(p, ox, oy, b):
    if b == 'calm': return
    for i, y in enumerate(BROWS[b]):
        if i: p[ox+17+i, oy+y+1] = BR
        p[ox+33-i, oy+y+1] = BR
HIT = {0: (-6, 1), 1: (9, 2), 2: (19, 1), 3: (13, 1), 4: (11, -1), 5: (17, -1), 6: (19, 0), 7: (15, 1), 8: (4, 1)}
AT = {'finn': {'at': {'finn': [0, 0], 'finn_blink': [0, 0]}}, 'finn_down': {'at': {'finn_down': [0, 0], 'finn_down0': [2, 0], 'finn_down1': [2, 1], 'finn_down2': [2, 1], 'finn_down3': [1, 1], 'finn_down4': [-1, 0], 'finn_down5': [-3, 0], 'finn_down6': [-3, 0], 'finn_down7': [-3, 1], 'finn_down8': [-2, 1], 'finn_down9': [-1, 1], 'finn_down10': [1, 0], 'finn_down11': [2, 0], 'finn_down_blink': [0, 0]}}, 'finn_side': {'at': {'finn_side': [0, 0], 'finn_side0': [0, 0], 'finn_side1': [-2, 1], 'finn_side2': [-6, 1], 'finn_side3': [-6, 1], 'finn_side4': [-6, 0], 'finn_side5': [0, -1], 'finn_side6': [2, 0], 'finn_side7': [-1, 1], 'finn_side8': [-5, 1], 'finn_side9': [-6, 1], 'finn_side10': [-6, 0], 'finn_side11': [-1, -1]}}}
VIEW = {'finn': (turn_brow, turn_eyes, turn_mouth, (15, 14, 35, 20), (16, 18, 36, 30), (18, 28, 32, 34)), 'finn_down': (down_brow, down_eyes, down_mouth, (15, 14, 33, 19), (13, 18, 35, 28), (17, 27, 31, 32)), 'finn_side': (side_brow, side_eyes, side_mouth, (17, 15, 22, 20), (16, 20, 25, 29), (15, 29, 25, 34))}
# ---------- 背面：身子借莱恩的背影改矮改色，头是芬恩自己的 ----------
RAMP = {'shirt': ['#8a7a5a', '#c9b787', '#f0dfa6', '#fbf0c4'], 'cloth': ['#12281e', '#1d4030', '#2f6b4c', '#4b8f68'], 'strap': ['#3a160f', '#5e2616', '#8a3c1e', '#b5592a'], 'hair': ['#3d2118', '#7a4a38', '#b57f58', '#d9a878', '#f0d49c']}
DROP = {49, 52, 56, 59, 67, 70, 73, 76, 82, 85, 88, 95, 99, 102}
def back_body(c):
    q = c.load(); rows = [y for y in range(34, c.height) if y not in DROP]; o = Image.new('RGBA', (c.width, 34 + len(rows))); p = o.load()
    for j, y in enumerate(rows):
        for x in range(c.width):
            r, g, b, a = q[x, y]
            if not a: continue
            l = .3*r + .59*g + .11*b; i = lambda n, lo, hi: max(0, min(n-1, int((l-lo)/(hi-lo)*n)))
            if l < 34 and max(r, g, b) < 60 and not (b > r + 14): p[x, 34+j] = (r, g, b, a)
            elif g > r + 25 and b > r + 25: p[x, 34+j] = hx(RAMP['shirt'][i(4, 40, 190)])                       # 围巾改成衬衫领
            elif b > r + 12 and y > 78: p[x, 34+j] = hx(RAMP['cloth'][i(4, 12, 62)])
            elif min(r, g, b) > 135 and r < b + 60: p[x, 34+j] = hx(RAMP['shirt'][i(4, 120, 245)])
            elif r > g*1.45 and r > b*1.6 and l < 135: p[x, 34+j] = (min(255, int(r*1.04)), int(g*.88), int(b*.95), a)
            else: p[x, 34+j] = (r, g, b, a)
    return shirt_back(o)
HALF = [15, 15, 15, 15, 15, 15, 15, 14, 14, 14, 14, 13, 12, 11, 10, 9, 7]      # 后脑勺从耳朵往下收，第 14 行起
def back_head(c):
    q = c.load(); o = Image.new('RGBA', c.size); p = o.load(); H = [hx(v) for v in RAMP['hair']]; ink = hx('#261622'); skin = [hx('#e2a48c'), hx('#f7c3aa')]
    for y in range(0, 14):
        for x in range(c.width): p[x, y] = q[x, y]
    for y in range(30, 36):                                    # 后颈
        for x in range(19, 29): p[x, y] = ink if x in (19, 28) else skin[0] if y < 33 or x > 25 else skin[1]
    for side in (-1, 1):                                       # 耳朵
        for y in range(21, 28):
            x = 23.5 + side*14.5; p[int(x), y] = skin[1] if 21 < y < 27 else ink; p[int(x+side), y] = ink if y in (21, 27) else skin[0] if y != 24 else skin[1]; p[int(x+side*2), y] = ink if 21 < y < 27 else p[int(x+side*2), y]
    for i, h in enumerate(HALF):
        y = 14 + i
        for x in range(int(23.5-h), int(23.5+h)+2):
            u = (x-23.5)/h; edge = x in (int(23.5-h), int(23.5+h)+1)
            if edge: p[x, y] = ink; continue
            lock = (x*3 + (y + (x*7) % 5)//3) % 7; k = 2.7 - i*.11 - abs(u+.15)*.9 + (lock == 0)*.8 - (lock == 3)*.8
            p[x, y] = H[max(0, min(4, int(round(k))))]
    for x in range(14, 34):                                    # 发脚一缕一缕的
        d = 31 + (0, 1, 2, 1, 0, 2, 3, 1)[x % 8] - max(0, abs(x-23.5)-6)*.7; d = int(d)
        for y in range(27, d): p[x, y] = H[1 if y < d-2 else 0]
        p[x, d] = ink
    return o
def shirt_back(im):                                            # 莱恩的围巾结去掉：补成衬衫背，加一道翻领
    p = im.load(); F = [hx(v) for v in RAMP['shirt']]; ink = hx('#261622'); xs = [x for x in range(im.width) if p[x, 45][3]]; cx = (min(xs) + max(xs))/2
    for y in range(34, 47):
        h = min(8 + (y-34)*2.2, 11)
        for x in range(im.width):
            if abs(x-cx) <= h and p[x, y][3]:
                st = abs(abs(x-cx) - (9.5 - (y-34)*.45)) < 1.4 and y > 36
                p[x, y] = hx(RAMP['strap'][2 if abs(x-cx) < 9.5-(y-34)*.45 else 1]) if st else F[3 if x < cx-2 and y > 38 else 2]
    for x in range(int(cx-8), int(cx+9)):
        for y, k in ((33, None), (34, 3), (35, 2), (36, 1)): p[x, y] = ink if k is None or abs(x-cx) > 7.4 else F[k]
    return im
PAL, NEAR = [], {}
def fit(im):             # 新颜色就近落到图集原有的 251 色里：别人的像素一个不动，图集也不变大
    p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            c = p[x, y]
            if not c[3]: p[x, y] = (0, 0, 0, 0); continue
            if c not in NEAR: NEAR[c] = min(PAL, key=lambda q: 2*(c[0]-q[0])**2 + 4*(c[1]-q[1])**2 + 3*(c[2]-q[2])**2)
            p[x, y] = NEAR[c]
    return im
def save(im, path):
    cs = sorted({c for _, c in im.getcolors(1 << 24)}); assert len(cs) <= 256, len(cs); at = {c: i for i, c in enumerate(cs)}; o = Image.new('P', im.size); o.putdata([at[c] for c in im.get_flattened_data()]); o.putpalette([v for c in cs for v in c[:3]]); o.save(path, optimize=True, transparency=bytes(c[3] for c in cs))
def main():
    P = json.loads((ART/'people.json').read_text()); sheet = Image.open(ART/'people.png').convert('RGBA'); src = Image.open(Path(__file__).with_name('finn_src.png')).convert('RGBA'); order = [n for n in P if n.split('_')[0] == 'finn' and not n.startswith('finn_up')]; [sheet.paste(src.crop((i % 10*80, i//10*100, i % 10*80 + P[n]['w'], i//10*100 + P[n]['h'])), (P[n]['x'], P[n]['y'])) for i, n in enumerate(order)]; PAL[:] = [c for _, c in sheet.crop((0, 0, 1024, 1355)).getcolors(1 << 24) if c[3] == 255]; old = AT; cut = lambda n: sheet.crop((P[n]['x'], P[n]['y'], P[n]['x']+P[n]['w'], P[n]['y']+P[n]['h'])); clean = {}
    views, items = {}, []
    for v, (fb, fe, fm, bb, be, bm) in VIEW.items():
        at = old[v]['at']; at = {k: a for k, a in at.items() if k in P}; at.update({f'finn_hit{i}': a for i, a in HIT.items()} if v == 'finn' else {})
        for f, (ox, oy) in at.items():      # 底图换成平静的脸
            m = P[f]; c = cut(f); p = c.load(); fe(p, ox, oy, 'shut' if f.endswith('_blink') else 'calm'); fm(p, ox, oy, 'calm'); sheet.paste(fit(c), (m['x'], m['y']))
        base = cut(v); q = {'at': {k: list(a) for k, a in at.items()}, 'brow': {}, 'eyes': {}, 'mouth': {}}
        for part, fn, names, box in (('brow', fb, BROWS, bb), ('eyes', fe, [e for e in EYES], be), ('mouth', fm, [m for m in MOUTH if m in SM], bm)):
            for n in names:
                c = base.copy(); fn(c.load(), 0, 0, n); fit(c); d = c.crop(box); b = base.crop(box); u, w = d.load(), b.load(); keep = Image.new('RGBA', d.size); k = keep.load(); any_ = False
                for y in range(d.height):
                    for x in range(d.width):
                        if u[x, y] != w[x, y]: k[x, y] = u[x, y]; any_ = True
                if any_: g = keep.getbbox(); items.append((keep.crop(g), q[part], n, box[0]+g[0], box[1]+g[1]))
                else: q[part][n] = 0
        for part, al in (('brow', {'grin': 'up', 'oh': 'up', 'smile': 'calm'}), ('eyes', {'grin': 'joy', 'oh': 'wide', 'smile': 'calm'})):
            q['alias_'+part] = al
        views[v] = q
    x = y = h = 0; W = 256; pos = []
    for im, t, n, dx, dy in items:
        if x + im.width > W: x = 0; y += h+1; h = 0
        t[n] = dict(w=im.width, h=im.height, dx=dx, dy=dy, x=x, y=y); pos.append((im, x, y)); x += im.width+1; h = max(h, im.height)
    out = Image.new('RGBA', (W, y+h)); [out.paste(im, (a, b)) for im, a, b in pos]
    for q in views.values():
        for part in ('brow', 'eyes'):
            for a, b in q.pop('alias_'+part).items(): q[part][a] = q[part][b]
    out.save(OUT/'art.png', optimize=True); (OUT/'art.json').write_text(json.dumps(dict(id='finn', views=views, bodies={}, arms={}, mid={}), separators=(',', ':')))
    # 背面十二步和站姿，接在总图下面；重跑时原地覆盖
    head = back_head(cut('finn_down')); names = ['finn_up'] + [f'finn_up{i}' for i in range(12)]; cells = []
    for n in names:
        src = n.replace('finn', 'ryan'); m = P[src]; b = back_body(cut(src)); w = max(b.width, head.width); dx = m['ax'] - 24 if n != 'finn_up' else 0; im = Image.new('RGBA', (w+8, b.height)); im.alpha_composite(b, (4, 0)); im.alpha_composite(head, (4 + m['ax'] - 23, 0 + (0 if n == 'finn_up' else b.height - (m['h'] - m['ay']) - 93 + 0))) if b.height - (m['h'] - m['ay']) - 93 >= 0 or n == 'finn_up' else im.alpha_composite(head, (4 + m['ax'] - 23, 0)); g = im.getbbox(); cells.append((n, im.crop(g), m['ax'] + 4 - g[0], b.height - (m['h'] - m['ay']) - g[1]))
    top = P[names[0]]['y'] if names[0] in P else sheet.height + 1; ww = sheet.width; x, y, h = 0, top, 0; place = []
    for n, im, ax, ay in cells:
        if x + im.width > ww: x = 0; y += h+1; h = 0
        P[n] = dict(x=x, y=y, w=im.width, h=im.height, ax=ax, ay=ay, waist=54, face=1); place.append((im, x, y)); x += im.width+1; h = max(h, im.height)
    big = Image.new('RGBA', (ww, max(sheet.height, y+h))); big.paste(sheet, (0, 0)); big.paste(Image.new('RGBA', (ww, y+h-top)), (0, top)); [big.paste(fit(im), (a, b)) for im, a, b in place]
    save(big, ART/'people.png'); (ART/'people.json').write_text(json.dumps(P, separators=(',', ':'))); print('people', big.size, 'finn', out.size)
def face(view, mood):
    P = json.loads((ART/'people.json').read_text()); s = Image.open(ART/'people.png').convert('RGBA'); m = P[view]; c = s.crop((m['x'], m['y'], m['x']+m['w'], m['y']+m['h'])); p = c.load(); b, e, t = MOOD[mood]; fb, fe, fm = VIEW[view][:3]; fe(p, 0, 0, e); fb(p, 0, 0, b); fm(p, 0, 0, t); return fit(c)
if __name__ == '__main__':
    main()
    if len(sys.argv) > 1:
        k = 7; o = Image.new('RGBA', (6*50*k, 6*38*k + 110*4), hx('#5a5a6e'))
        for j, v in enumerate(VIEW):
            for i, m in enumerate(MOOD): c = face(v, m).crop((0, 0, 48, 38)); o.alpha_composite(c.resize((48*k, 38*k), 0), (i % 6*50*k, (j*2 + i//6)*38*k))
        P = json.loads((ART/'people.json').read_text()); s = Image.open(ART/'people.png').convert('RGBA')
        for i, n in enumerate(('finn_down', 'finn_side', 'finn_up', 'finn_up0', 'finn_up3', 'finn_up6', 'finn_down3', 'finn_side0', 'finn', 'finn_hit3')): m = P[n]; c = s.crop((m['x'], m['y'], m['x']+m['w'], m['y']+m['h'])); o.alpha_composite(c.resize((c.width*4, c.height*4), 0), (i*205, 6*38*k + 20))
        o.convert('RGB').save(Path(sys.argv[1])/'finn.png')
