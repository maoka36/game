"""半身像：整张 512 原画缩到 230 高给近景用，再单独裁脸缩到 64 给对话框用（各自缩，不拿大图硬缩）。"""
import cv2
import numpy as np
from PIL import Image
from common import SRC, key, outline, small
# 名字 → (画稿, 头像裁剪框 x, y, 边长)
SET = {
 'maeve_calm': ('maeve_bust', 84, 6, 360), 'maeve_soft': ('maeve_soft', 84, 6, 360), 'maeve_talk': ('maeve_talk', 84, 6, 360), 'maeve_blink': ('maeve_blink', 84, 6, 360),
 'finn_calm': ('finn_bust', 84, 6, 360), 'finn_oh': ('finn_oh', 84, 6, 360), 'finn_smile': ('finn_smile', 84, 6, 360), 'finn_blink': ('finn_blink', 84, 6, 360),
 'hark_stern': ('hark_bust', 84, 6, 360), 'hark_calm': ('hark_ease', 84, 6, 360), 'hark_look': ('hark_look', 84, 6, 360), 'hark_talk': ('hark_talk', 84, 6, 360), 'hark_soft': ('hark_soft', 84, 6, 360), 'hark_blink': ('hark_blink', 84, 6, 360),
 'eileen_calm': ('eileen_calm', 60, 4, 390), 'eileen_smile': ('eileen_smile', 60, 4, 390), 'eileen_oh': ('eileen_surprise', 60, 4, 390), 'eileen_joy': ('eileen_happy', 60, 4, 390), 'eileen_blink': ('eileen_blink', 60, 4, 390), 'eileen_shy': ('eileen_shy', 60, 4, 390),
}
# 表情画稿只借一块：名字 → (底图, x0, y0, x1, y1)。画师常把眉毛画凶，所以眉眼用平时那张，只换嘴
# 后两个数：缩到几成、贴的时候往下挪几点
PATCH = {'hark_ease': ('hark_soft', 146, 258, 250, 312, 1, 0), 'hark_talk': ('hark_soft', 146, 254, 250, 318, 1, 0), 'finn_oh': ('finn_bust', 176, 252, 262, 322, 1, 0), 'maeve_talk': ('maeve_soft', 182, 264, 228, 306, .66, 0)}
def paste(c, a, x0, y0, x1, y1, z, dy):
    q = a[y0:y1, x0:x1]
    if z == 1: c[y0:y1, x0:x1] = q; return c
    w, h = round((x1-x0)*z), round((y1-y0)*z); q = cv2.resize(q, (w, h), interpolation=cv2.INTER_AREA).astype('float32'); X, Y = (x0+x1-w)//2, (y0+y1-h)//2+dy; m = np.zeros((h, w), 'float32'); m[4:-4, 4:-4] = 1; m = cv2.GaussianBlur(m, (0, 0), 1.6)[..., None]
    # 先把底图原来的嘴抹成皮肤，再贴
    skin = np.median(c[Y-6:Y-1, X:X+w].reshape(-1, 3), 0); g = np.zeros(c.shape[:2], 'float32'); g[(y0+y1)//2-12:(y0+y1)//2+12, x0+2:x1-2] = 1; g = cv2.GaussianBlur(g, (0, 0), 2)[..., None]; c = (c*(1-g)+skin*g); c[Y:Y+h, X:X+w] = c[Y:Y+h, X:X+w]*(1-m)+q*m; return c.clip(0, 255).astype('uint8')
ALIAS = {'hark_ease': 'hark_bust'}      # 没有单独画稿、由两张拼成的
def art(f):
    a, m = key(Image.open(SRC/f'{ALIAS.get(f, f)}.png'))
    if f in PATCH: b, x0, y0, x1, y1, z, dy = PATCH[f]; c, n = key(Image.open(SRC/f'{b}.png')); c, n = c.copy(), n.copy(); return paste(c, a, x0, y0, x1, y1, z, dy), n
    return a, m
def make(have, big=230, head=64):
    B, H = {}, {}
    for n, (f, x, y, s) in SET.items():
        if not have(ALIAS.get(f, f)) or (f in PATCH and not have(PATCH[f][0])): continue
        a, m = art(f); im = small(a, m, big, big, 48, .55); B[n] = (im, big//2+1, big+1)
        h = small(a[y:y+s, x:x+s], m[y:y+s, x:x+s], head, head, 32, .8, ring=False); H['head_'+n] = (outline(h).crop((1, 1, head+1, head+1)), 0, 0)
    return B, H
