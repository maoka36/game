"""梅芙：站着迎人的几张图补上有神的眼睛，闭眼不再是两块色块。改写 halls/play/art/people.png（位置和尺寸不变）。跑完再跑 cast.py。"""
import json
from PIL import Image
import finn_face as F
from finn_face import EYES, hx, put
D = F.ROOT/'halls/play/art'; M = json.loads((D/'people.json').read_text()); s = Image.open(D/'people.png').convert('RGBA')
F.C.update({'1': hx('#23403f'), '2': hx('#3f7f74'), '3': hx('#8fd8c0'), 'K': hx('#2b1b22')}); SKIN = hx('#fdf0dc')
def eyes(p, ox, mood):
    for x0, x1, y0, y1 in ((13, 18, 21, 27), (21, 29, 21, 27)):
        for y in range(y0, y1):
            for x in range(x0, x1): p[ox+x, y] = SKIN
    L, R = EYES[mood]; cut = lambda r: r[1:] if r[0].strip('.') == '' else r; put(p, ox+12, 21, [r[1:6] + ('K' if r[6] == 'K' else '.') for r in cut(L)]); put(p, ox+21, 21, cut(R or [q[::-1] for q in L]))
    for x in (13, 14, 15, 24, 25, 26, 27): p[ox+x, 27] = hx('#f6b79c')
    for x in (19, 20): p[ox+x, 26] = hx('#dba78a')
for n, ox in (('maeve_greet', 0), ('maeve_sweep0', 0), ('maeve_invite', 11)):
    m = M[n]; c = s.crop((m['x'], m['y'], m['x']+m['w'], m['y']+m['h'])); eyes(c.load(), ox, 'calm'); s.paste(c, (m['x'], m['y'])); b = c.copy(); eyes(b.load(), ox, 'shut'); q = M[n+'_blink']; assert (q['w'], q['h']) == (m['w'], m['h']); s.paste(b, (q['x'], q['y']))
s.save(D/'people.png', optimize=True)
