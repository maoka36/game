"""半身像：整张 512 原画缩到 230 高给近景用，再单独裁脸缩到 64 给对话框用（各自缩，不拿大图硬缩）。"""
import numpy as np
from PIL import Image
from common import SRC, key, outline, small
# 名字 → (画稿, 头像裁剪框 x, y, 边长)
SET = {
 'maeve_calm': ('maeve_bust', 84, 6, 360), 'maeve_soft': ('maeve_soft', 84, 6, 360), 'maeve_talk': ('maeve_talk', 84, 6, 360), 'maeve_blink': ('maeve_blink', 84, 6, 360),
 'finn_calm': ('finn_bust', 84, 6, 360), 'finn_oh': ('finn_oh', 84, 6, 360), 'finn_smile': ('finn_smile', 84, 6, 360), 'finn_blink': ('finn_blink', 84, 6, 360),
 'hark_calm': ('hark_bust', 84, 6, 360), 'hark_look': ('hark_look', 84, 6, 360), 'hark_talk': ('hark_talk', 84, 6, 360), 'hark_soft': ('hark_soft', 84, 6, 360), 'hark_blink': ('hark_blink', 84, 6, 360),
 'eileen_calm': ('eileen_calm', 60, 4, 390), 'eileen_smile': ('eileen_smile', 60, 4, 390), 'eileen_oh': ('eileen_surprise', 60, 4, 390), 'eileen_joy': ('eileen_happy', 60, 4, 390), 'eileen_blink': ('eileen_tired', 60, 4, 390), 'eileen_shy': ('eileen_shy', 60, 4, 390),
}
def make(have, big=230, head=64):
    B, H = {}, {}
    for n, (f, x, y, s) in SET.items():
        if not have(f): continue
        a, m = key(Image.open(SRC/f'{f}.png')); im = small(a, m, big, big, 48, .55); B[n] = (im, big//2+1, big+1)
        h = small(a[y:y+s, x:x+s], m[y:y+s, x:x+s], head, head, 32, .8, ring=False); H['head_'+n] = (outline(h).crop((1, 1, head+1, head+1)), 0, 0)
    return B, H
