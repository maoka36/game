"""小道具：背上的料捆、绳子、桶盖、桌上的单子、握拳印。按像素直接画。"""
import math
import numpy as np
from PIL import Image, ImageDraw
from common import INK, outline
hx = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5))+(255,)
IRON = [['#c9bdb6', '#94857f', '#5f5250'], ['#d3deec', '#93a6c4', '#54668a'], ['#cbbfba', '#99898a', '#5d5058']]; GREEN = ['#5fd09a', '#2c9a68', '#156044']; ROPE = ['#e6bd7c', '#b98544', '#74502a']; WOOD = ['#d7a263', '#ad7540', '#7b4d2a', '#5a361f']; STEEL = ['#e4ebf2', '#a7b3c2', '#69748a', '#424a60']
def pad(w, h): im = Image.new('RGBA', (w, h)); return im, ImageDraw.Draw(im)
def bars(L, n=3, end=True):
    """横放的一捆条料：长 L，三层，两头错开，中间绿绳结"""
    H = n*6+1; im, d = pad(L+6, H+8); off = [0, 4, 1]
    for i in range(n):
        x, y, (a, b, c) = off[i], 4+i*6, IRON[i % 3]; d.rectangle((x, y, x+L-1, y+5), fill=hx(b)); d.rectangle((x, y, x+L-1, y+1), fill=hx(a)); d.rectangle((x, y+5, x+L-1, y+5), fill=hx(c)); d.rectangle((x+L-3, y+1, x+L-1, y+4), fill=hx(c)); d.line((x+5, y+3, x+9, y+3), fill=hx(c)); d.line((x+L-12, y+3, x+L-8, y+3), fill=hx(a))
        if i: d.line((max(off[i], off[i-1]), y-1, x+L-2, y-1), fill=hx('#3a2a36'))
    m = L//2+2; d.rectangle((m-3, 3, m+2, H+4), fill=hx(ROPE[1])); d.line((m-3, 3, m-3, H+4), fill=hx(ROPE[0])); d.line((m+2, 3, m+2, H+4), fill=hx(ROPE[2]))
    y = 10; d.polygon([(m-1, y), (m-9, y-5), (m-10, y+3)], fill=hx(GREEN[1])); d.polygon([(m, y), (m+8, y-5), (m+9, y+3)], fill=hx(GREEN[1])); d.line((m-8, y-4, m-2, y-1), fill=hx(GREEN[0])); d.line((m+7, y-4, m+1, y-1), fill=hx(GREEN[0])); d.line((m-2, y+2, m-5, y+9), fill=hx(GREEN[2]), width=2); d.line((m+1, y+2, m+4, y+9), fill=hx(GREEN[1]), width=2); d.rectangle((m-2, y-2, m+1, y+2), fill=hx(GREEN[2])); d.point((m-1, y-1), fill=hx(GREEN[0]))
    return im
def spin(im, deg):
    k = 6; big = im.resize((im.width*k, im.height*k), 0).rotate(deg, expand=True, resample=Image.NEAREST); a = np.array(big); h, w = a.shape[0]//k, a.shape[1]//k; o = np.zeros((h, w, 4), 'uint8')
    for y in range(h):
        for x in range(w):
            c = a[y*k:y*k+k, x*k:x*k+k].reshape(-1, 4); on = c[c[:, 3] > 0]
            if len(on) > k*k/2: v, n = np.unique(on, axis=0, return_counts=True); o[y, x] = v[n.argmax()]
    return Image.fromarray(o)
def crop(im): return im.crop(im.getbbox())
def lid(rx, ry, thick=0):
    """木桶盖：木板、铁箍、中间的把手座"""
    im, d = pad(rx*2+3, ry*2+3+thick); cx, cy = rx+1, ry+1
    if thick: d.ellipse((cx-rx, cy-ry+thick, cx+rx, cy+ry+thick), fill=hx(STEEL[3]))
    px = im.load()
    for y in range(-ry, ry+1):
        for x in range(-rx, rx+1):
            q = math.hypot(x/(rx+.3), y/(ry+.3))
            if q > 1: continue
            if q > .84: c = STEEL[0] if x+y < -rx*.5 else STEEL[1] if x+y < rx*.4 else STEEL[2]
            elif q > .78: c = '#4a2c20'
            else:
                b = (x*10//max(rx, 1))//3; c = WOOD[(b+3) % 2]
                if int((x/rx*10) % 3.34) == 0 and abs((x/rx*10) % 3.34) < 10/rx: c = WOOD[2]
                if (x*7+y*3) % 23 == 0: c = WOOD[2]
                if x+y < -rx*.45 and (x*3+y) % 5 == 0: c = '#eebf80'
            px[cx+x, cy+y] = hx(c)
    r = max(2, rx//5); d.ellipse((cx-r, cy-r*ry/rx, cx+r, cy+r*ry/rx), fill=hx(STEEL[2])); d.point((cx-1, cy-1), fill=hx(STEEL[0]))
    return outline(im)
def make():
    C = {}; b = outline(crop(bars(44))); C['pack'] = (b, b.width//2, b.height-2)
    up = outline(crop(spin(bars(64), 34))); C['pack_up'] = (up, up.width//2, up.height//2+45)          # 斜挎在背上：右肩高、左胯低，两头都露在身子外面
    C['pack_down'] = (up, up.width//2, up.height//2+46)
    sd = outline(crop(spin(bars(54), 80))); C['pack_side'] = (sd, sd.width//2-17, sd.height//2+44)      # 面朝左时的样子，朝右翻过来
    im, d = pad(34, 40)          # 正面勒在胸前的绳子：左肩到右腰
    for i in range(30): x = 6+i*.72; d.line((x, 2+i, x+2, 2+i), fill=hx(ROPE[1])); d.point((x, 2+i), fill=hx(ROPE[0])); d.point((x+2, 2+i), fill=hx(ROPE[2]))
    d.rectangle((14, 14, 18, 18), fill=hx(GREEN[1])); d.point((15, 15), fill=hx(GREEN[0])); C['strap_down'] = (im, 17, 66)
    im, d = pad(26, 34)
    for i in range(24): x = 5+i*.45; d.line((x, 2+i, x+1, 2+i), fill=hx(ROPE[1])); d.point((x, 2+i), fill=hx(ROPE[0]))
    C['strap_side'] = (im, 14, 64)
    l = lid(15, 15); C['lid_front'] = (l, l.width//2, l.height//2); l = lid(6, 14); C['lid_side'] = (l, l.width//2, l.height//2); l = lid(13, 15, 2); C['lid_lean'] = (l, l.width//2, l.height-2)
    im, d = pad(20, 14); d.polygon([(4, 0), (19, 2), (15, 13), (0, 10)], fill=hx('#fff0c8')); d.polygon([(4, 0), (9, 1), (3, 4)], fill=hx('#2c8a68')); d.line((8, 4, 15, 5), fill=hx('#b08a5a')); d.line((6, 7, 13, 8), fill=hx('#b08a5a')); d.rectangle((12, 8, 14, 10), fill=hx('#3b4f9a')); im = outline(im); C['slip_flat'] = (im, 10, 12)
    im, d = pad(26, 26)          # 握拳的位置：戴手套的拳头
    d.ellipse((1, 1, 24, 24), fill=hx('#7d4a2e')); d.ellipse((2, 2, 20, 17), fill=hx('#a86b42'))
    for i in range(4): d.line((4+i*5, 7, 3+i*5, 20), fill=hx('#54301f'))
    d.rectangle((3, 8, 6, 10), fill=hx('#c48a5c')); im = outline(im); C['fist'] = (im, 14, 14)
    return C
if __name__ == '__main__':
    from common import sheet; import sys
    C = make(); W = sum(c[0].width*5+10 for c in C.values()); o = Image.new('RGB', (W, 420), (120, 116, 130)); x = 5
    for n, c in C.items(): i = c[0].resize((c[0].width*5, c[0].height*5), 0); o.paste(i, (x, 10), i); x += i.width+10
    o.save(sys.argv[1])
