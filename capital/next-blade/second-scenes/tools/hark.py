"""哈克的小人帧。站姿和验剑姿势各一张画稿；走路把长大衣和靴子拆开，靴子由程序前后换。"""
import cv2, numpy as np
from PIL import Image
from common import SRC, key, outline, poly, small
HEAD = 108          # 站直的身高，比别人高小半头
# 帧名 → 画稿
SET = {'hark': 'hark_three', 'hark_front': 'hark_front', 'hark_side': 'hark_side', 'hark_up': 'hark_up', 'hark_take': 'hark_take', 'hark_sight': 'hark_sight', 'hark_grip': 'hark_grip'}
# 看刃那张画稿里带了一根棍子：伸出去的那截抠掉，剑由程序画；两只手另存一层，盖在剑上
STICK = [(29, 73), (40, 73), (137, 106), (137, 124), (29, 91)]
HANDS = {'hark_sight': [[(134, 117), (187, 112), (194, 149), (176, 160), (180, 195), (138, 195)], [(200, 126), (213, 117), (259, 140), (259, 171), (229, 198), (198, 160)]], 'hark_grip': 'fist'}
def cut(name):
    a, m = key(Image.open(SRC/f'{name}.png'))
    if name == 'hark_sight': m = m & ~poly(m.shape, STICK)
    ys, xs = np.where(m); return a, m, ys.min(), ys.max()+1, xs.min(), xs.max()+1
def scale(name): a, m, y0, y1, x0, x1 = cut(name); return (HEAD-2)/(y1-y0)
def frame(name, k):
    a, m, y0, y1, x0, x1 = cut(name); W, H = round((x1-x0)*k), round((y1-y0)*k); im = small(a[y0:y1, x0:x1], m[y0:y1, x0:x1], W, H, 44, .7); b = np.array(im)[-9:, :, 3]; q = np.where(b.any(0))[0]; return im, round((q.min()+q.max())/2), im.height-3
def split(im, ax, ay):
    """大衣下摆在哪一行：从脚往上找，宽度突然变大的地方"""
    a = np.array(im); w = [int((a[y, :, 3] > 0).sum()) for y in range(a.shape[0])]
    return next(y for y in range(a.shape[0]-10, 0, -1) if w[y]-w[min(y+4, a.shape[0]-1)] > 9)-1
def make(have):
    out = {}
    if not have('hark_three'): return out
    for n, f in SET.items():
        if have(f): im, ax, ay = frame(f, scale(f)); out[n] = (im, ax, ay, {'waist': round(ay*.6), 'face': 1})
    for n, P in HANDS.items():
        if n not in out: continue
        a, m, y0, y1, x0, x1 = cut(n); k = scale(n); q = np.zeros(m.shape, bool)
        im, ax, ay, _ = out[n]
        if P == 'fist': q[:, x0:x0+round(13/k)] = True; q[y0+round(60/k):] = False
        else:
            for r in P: q |= poly(m.shape, r).astype(bool)
        w = small(a[y0:y1, x0:x1], (m & q)[y0:y1, x0:x1], round((x1-x0)*k), round((y1-y0)*k), 44, .7); out['hark_fist' if P == 'fist' else n+'_hands'] = (w, ax, ay)
    for n in ('hark_front', 'hark_side', 'hark_up'):
        if n not in out: continue
        im, ax, ay, _ = out[n]; y = split(im, ax, ay); a = np.array(im); c = a.copy(); c[y+1:] = 0; out[n+'_coat'] = (Image.fromarray(c), ax, ay)
        if n in ('hark_side', 'hark_front'):      # 一只靴子，靴筒往上接长，藏进大衣里
            q = a[y+1:]; cols = np.where((q[..., 3] > 0).any(0))[0]; mid = ax if n == 'hark_front' else a.shape[1]; l = [x for x in cols if x <= mid]; x0, x1 = min(l), max(l)+1; boot = q[:, x0:x1]; row = boot[1:2]; tall = np.concatenate([np.repeat(row, 12, 0), boot[1:]], 0); t = outline(Image.fromarray(tall)); out['hark_boot_side' if n == 'hark_side' else 'hark_boot'] = (t, t.width//2 + (2 if n == 'hark_side' else 0), t.height-3)
    return out
