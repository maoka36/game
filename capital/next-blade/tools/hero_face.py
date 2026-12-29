"""莱恩、艾拉：正面、侧面的眼和嘴重画（两眼一样大，侧脸有嘴），连同锻造时去掉手臂的身体一起换；布兰侧脸合上嘴。
python3 hero_face.py [目录]   改写 pixel/art/people.png、a09/cast/smith/art.*、a09/cast/bran/art.*；发型、护目镜、衣服、配色不动"""
import json, sys
from pathlib import Path
from PIL import Image
import finn_face as F
from finn_face import EYES, MOUTH, SIDE, SM, SB, BROWS, hx, put, fit
ROOT, ART = F.ROOT, F.ART
WHO = {'ryan': dict(eye=((14, 24), (28, 24)), nose=(23, 30), mouth=(0, 6), brow=(14, 34, 5), side=(5, 3), smouth=(5, 3), box=(14, 24, 35, 34), sbox=(21, 24, 31, 32), iris=('#0f3b3c', '#1b8f68', '#5ff0b0'), skin='#ffdcb8', ink='#1b1a3a', blush=None),
       'ella': dict(eye=((14, 25), (27, 25)), nose=(23, 32), mouth=(0, 8), brow=(14, 33, 6), side=(3, 5), smouth=(2, 5), box=(14, 25, 34, 36), sbox=(19, 26, 28, 34), iris=('#5a2a10', '#c67a1c', '#ffd35c'), skin='#fbe0c2', ink='#6b1e12', blush='#f6b59c')}
NAME = dict(brow=dict(calm='calm', smile='calm', joy='up', frown='knit', up='up', knit='knit', soft='worry', worry='worry'), eyes=dict(calm='calm', smile='calm', joy='joy', frown='calm', down='down', shut='shut', left='left', right='right', wide='wide', up='up'), mouth=dict(calm='calm', smile='smile', joy='grin', grin='grin', frown='pout', press='press', breath='press', corner='corner', part='talk', talk='talk', oh='oh', wave='wave'))
strip = lambda r: r[1:] if r[0].strip('.') == '' else r
def tint(w): keep = {k: F.C[k] for k in 'K123'}; F.C.update(zip('123', map(hx, w['iris']))); return keep
def down(p, ox, oy, w, b, e, m):
    x0, y0, x1, y1 = w['box']; S = hx(w['skin']); (lx, ly), (rx, ry) = w['eye']
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x > x1-3 or x < x0+2) and y > y1-3: continue
            p[ox+x, oy+y] = S
    L, R = EYES[e]; put(p, ox+lx, oy+ly-1, strip(L)); put(p, ox+rx, oy+ry-1, strip(R or [q[::-1] for q in L]))
    if w['blush']:
        for x in (lx+1, lx+2, lx+3, rx+3, rx+4, rx+5): p[ox+x, oy+ly+6] = hx(w['blush'])
    for i in (0, 1): p[ox+w['nose'][0]+i, oy+w['nose'][1]] = hx('#e0a184')
    for y in range(w['mouth'][1]+27, w['mouth'][1]+30):
        for x in range(18, 29): p[ox+x, oy+y] = S
    x, y, rows = MOUTH[m]; put(p, ox+x+w['mouth'][0], oy+y+w['mouth'][1], rows)
    if b != 'calm':
        a, z, dy = w['brow']
        for i, y in enumerate(BROWS[b]): p[ox+a+1+i, oy+y+dy+1] = hx(w['ink']); p[ox+z-1-i, oy+y+dy+1] = hx(w['ink'])
def side(p, ox, oy, w, b, e, m):
    x0, y0, x1, y1 = w['sbox']; S = hx(w['skin'])
    for y in range(y0, y1):
        for x in range(x0, x1): p[ox+x, oy+y] = S
    dx, dy = w['side']; put(p, ox+17+dx, oy+21+dy, SIDE[e]); mx, my = w['smouth']
    if w['blush']:
        for x in (2, 3, 4): p[ox+17+dx+x, oy+27+dy] = hx(w['blush'])
    for y in range(29, 34):
        for x in range(16, 24): p[ox+x+mx, oy+y+my] = S
    x, y, rows = SM[m]; put(p, ox+x+mx, oy+y+my, rows)
    if b != 'calm':
        for x, y in SB[b]: p[ox+x+dx, oy+y+dy+1] = hx(w['ink'])
def main():
    P = json.loads((ART/'people.json').read_text()); sheet = Image.open(ART/'people.png').convert('RGBA'); F.PAL[:] = [c for _, c in sheet.crop((0, 0, 1024, 1355)).getcolors(1 << 24) if c[3] == 255]; box = lambda m: (m['x'], m['y'], m['x']+m['w'], m['y']+m['h']); prev = []
    D = ROOT/'a09/cast/smith'; J = json.loads((D/'art.json').read_text()); art = Image.open(D/'art.png').convert('RGBA'); new = []
    for who, w in WHO.items():
        keep = tint(w)
        for v, fn in ((who+'_down', down), (who+'_side', side)):
            q = J['views'][v]
            for f, (ox, oy) in q['at'].items(): c = sheet.crop(box(P[f])); fn(c.load(), ox, oy, w, 'calm', 'shut' if f.endswith('_blink') else 'calm', 'calm'); sheet.paste(fit(c), box(P[f])[:2])
            for k, b in J['bodies'].items():
                if k.startswith(v + '-'): c = art.crop(box(b)); fn(c.load(), b['ax']-P[v]['ax'], b['ay']-P[v]['ay'], w, 'calm', 'calm', 'calm'); art.paste(fit(c), box(b)[:2])
            base = sheet.crop(box(P[v]))
            for part, i in (('brow', 0), ('eyes', 1), ('mouth', 2)):
                q[part] = {}
                for n, real in NAME[part].items():
                    a = ['calm']*3; a[i] = real; c = base.copy(); fn(c.load(), 0, 0, w, *a); fit(c); u, z = c.load(), base.load(); d = Image.new('RGBA', c.size); e = d.load()
                    for y in range(c.height):
                        for x in range(c.width):
                            if u[x, y] != z[x, y]: e[x, y] = u[x, y]
                    g = d.getbbox(); q[part][n] = 0
                    if g: new.append((d.crop(g), q[part], n, g[0], g[1]))
            for i, m in enumerate((('calm',)*3, ('calm', 'calm', 'smile'), ('up', 'joy', 'grin'), ('up', 'wide', 'oh'), ('knit', 'calm', 'press'), ('worry', 'down', 'calm'), ('up', 'left', 'corner'), ('calm', 'up', 'talk'))): c = base.copy(); fn(c.load(), 0, 0, w, *m); prev.append(fit(c).crop((0, 0, 50, 48)))
        F.C.update(keep)
    # 旧贴片还在用的（三分之二侧身、手臂、身体）连同新贴片重新排一遍
    out = [(d, t, n, dict(dx=x, dy=y)) for d, t, n, x, y in new]; fresh = {(id(t), n) for _, t, n, *_ in out}
    def walk(t):
        for n, m in t.items():
            if isinstance(m, dict) and 'x' in m and 'w' in m: 
                if (id(t), n) not in fresh: out.append((art.crop(box(m)), t, n, {k: a for k, a in m.items() if k not in ('x', 'y', 'w', 'h')}))
            elif isinstance(m, dict) and n != 'at': walk(m)
    walk(J); out.sort(key=lambda r: -r[0].height); W = max(256, art.width); x = y = h = 0; pos = []
    for d, t, n, more in out:
        if x + d.width > W: x = 0; y += h+1; h = 0
        t[n] = dict(w=d.width, h=d.height, **more, x=x, y=y); pos.append((d, x, y)); x += d.width+1; h = max(h, d.height)
    big = Image.new('RGBA', (W, y+h)); [big.paste(d, (a, b)) for d, a, b in pos]; big.save(D/'art.png', optimize=True); (D/'art.json').write_text(json.dumps(J, ensure_ascii=False, separators=(',', ':')))
    # 布兰侧脸：合嘴；龇牙留作「咧嘴」「咬牙」贴片
    D = ROOT/'a09/cast/bran'; B = json.loads((D/'art.json').read_text()); q = B['views']['bran_side']
    if q['mouth']['calm'] != 0:
        o = sheet.crop(box(P['bran_side'])).crop((19, 30, 26, 36)); art = Image.open(D/'art.png').convert('RGBA'); a = Image.new('RGBA', (art.width, art.height+7)); a.paste(art, (0, 0)); a.paste(o, (0, art.height+1)); a.save(D/'art.png', optimize=True); m = dict(w=7, h=6, dx=19, dy=30, x=0, y=art.height+1); q['mouth'] = dict(calm=0, grin=m, grit=m); (D/'art.json').write_text(json.dumps(B, ensure_ascii=False, separators=(',', ':')))
    beard, dk, lip = hx('#33211d'), hx('#1c1216'), hx('#8f5246')
    for f, (ox, oy) in q['at'].items():
        c = sheet.crop(box(P[f])); p = c.load()
        for y in range(30, 36):
            for x in range(20, 26):
                if p[ox+x, oy+y][3] and sum(p[ox+x, oy+y][:3]) > 150: p[ox+x, oy+y] = beard if (x*3+y) % 5 else dk
        for x in range(20, 24): p[ox+x, oy+30] = dk
        for x in range(20, 23): p[ox+x, oy+31] = lip
        sheet.paste(fit(c), box(P[f])[:2])
    F.save(sheet, ART/'people.png'); return prev, sheet, P
if __name__ == '__main__':
    prev, sheet, P = main()
    if len(sys.argv) > 1:
        k = 5; o = Image.new('RGBA', (8*50*k, 4*48*k + 380), hx('#5a5a6e'))
        for i, c in enumerate(prev): o.alpha_composite(c.resize((c.width*k, c.height*k), 0), (i % 8*50*k, i//8*48*k))
        for i, n in enumerate(('ryan_down', 'ryan_side', 'ryan_down3', 'ryan_side0', 'ella_down', 'ella_side', 'ella_side4', 'bran_side', 'bran_side3')): m = P[n]; c = sheet.crop((m['x'], m['y'], m['x']+m['w'], m['y']+m['h'])); o.alpha_composite(c.resize((c.width*3, c.height*3), 0), (i*220, 4*48*k + 8))
        o.convert('RGB').save(Path(sys.argv[1])/'hero.png')
