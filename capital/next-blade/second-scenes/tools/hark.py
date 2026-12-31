"""哈克的小人帧。站姿和验剑姿势各一张画稿；走路把长大衣和靴子拆开，靴子由程序前后换。"""
import cv2, numpy as np
from PIL import Image
from common import SRC, key, outline, small
HEAD = 108          # 站直的身高，比别人高小半头
# 帧名 → 画稿
SET = {'hark': 'hark_three', 'hark_front': 'hark_front', 'hark_side': 'hark_side', 'hark_up': 'hark_up', 'hark_take': 'hark_take', 'hark_sight': 'hark_sight', 'hark_grip': 'hark_grip'}
def cut(name):
    a, m = key(Image.open(SRC/f'{name}.png')); ys, xs = np.where(m); return a, m, ys.min(), ys.max()+1, xs.min(), xs.max()+1
def scale(name): a, m, y0, y1, x0, x1 = cut(name); return (HEAD-2)/(y1-y0)
def frame(name, k):
    a, m, y0, y1, x0, x1 = cut(name); W, H = round((x1-x0)*k), round((y1-y0)*k); im = small(a[y0:y1, x0:x1], m[y0:y1, x0:x1], W, H, 44, .7); b = np.array(im)[-9:, :, 3]; q = np.where(b.any(0))[0]; return im, round((q.min()+q.max())/2), im.height-3
def split(im, ax, ay):
    """大衣下摆在哪一行：从脚往上找，宽度突然变大的地方"""
    a = np.array(im); w = [(a[y, :, 3] > 0).sum() for y in range(a.shape[0])]; body = max(w[int(a.shape[0]*.55):int(a.shape[0]*.8)])
    return next(y for y in range(a.shape[0]-6, 0, -1) if w[y] > body*.82)
def make(have):
    out = {}
    if not have('hark_three'): return out
    for n, f in SET.items():
        if have(f): im, ax, ay = frame(f, scale(f)); out[n] = (im, ax, ay, {'waist': round(ay*.6), 'face': 1})
    for n in ('hark_front', 'hark_side', 'hark_up'):
        if n not in out: continue
        im, ax, ay, _ = out[n]; y = split(im, ax, ay); a = np.array(im); c = a.copy(); c[y+1:] = 0; out[n+'_coat'] = (Image.fromarray(c), ax, ay)
        if n in ('hark_side', 'hark_front'):      # 一只靴子，靴筒往上接长，藏进大衣里
            q = a[y+1:]; cols = np.where((q[..., 3] > 0).any(0))[0]; mid = ax if n == 'hark_front' else a.shape[1]; l = [x for x in cols if x <= mid]; x0, x1 = min(l), max(l)+1; boot = q[:, x0:x1]; row = boot[1:2]; tall = np.concatenate([np.repeat(row, 12, 0), boot[1:]], 0); t = outline(Image.fromarray(tall)); out['hark_boot_side' if n == 'hark_side' else 'hark_boot'] = (t, t.width//2 + (2 if n == 'hark_side' else 0), t.height-3)
    return out
