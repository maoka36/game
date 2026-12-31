"""小人帧：芬恩举桶盖取自画稿 src/finn_lid.png；梅芙沿用公会那张原图，只改眼睛和嘴的几个像素。"""
import json
import numpy as np
from PIL import Image
from common import HERE, SRC, key, small
C = HERE.parents[2]; P = json.loads((C/'halls/play/art/people.json').read_text()); I = Image.open(C/'halls/play/art/people.png').convert('RGBA')
F = json.loads((C/'faces/art/faces.json').read_text()); FI = Image.open(C/'faces/art/faces.png').convert('RGBA')
def body(name, h=94, colours=40):
    """整身画稿 → 游戏里的身高；脚底是锚点"""
    a, m = key(Image.open(SRC/f'{name}.png')); ys, xs = np.where(m); y0, y1, x0, x1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1; H = h-2; W = round((x1-x0)*H/(y1-y0)); im = small(a[y0:y1, x0:x1], m[y0:y1, x0:x1], W, H, colours); b = np.array(im)[-8:, :, 3]; q = np.where(b.any(0))[0]; return im, round(q.mean()), im.height-3
def cell(n): m = P[n]; return I.crop((m['x'], m['y'], m['x']+m['w'], m['y']+m['h'])), m
def maeve():
    out = {}; im, m = cell('maeve_greet'); keep = {k: m[k] for k in ('waist', 'face')}; r = F['maeve_greet']['faces']['calm']
    def patch(im, r): o = im.copy(); q = FI.crop((r[0], r[1], r[0]+r[2], r[1]+r[3])); o.paste(q, (r[4], r[5]), q); return o
    bl = cell('maeve_greet_blink')[0]; calm, cb = patch(im, r['all']), patch(bl, r['blink']); out['maeve_calm'] = (calm, m['ax'], m['ay'], keep); out['maeve_calm_blink'] = (cb, m['ax'], m['ay'], keep)
    talk, tb = calm.copy(), cb.copy()
    for q in (talk, tb): [q.putpixel((x, 30), (122, 38, 44, 255)) for x in (20, 21, 22)]; [q.putpixel((x, 31), (214, 122, 104, 255)) for x in (20, 21)]
    out['maeve_talk'] = (talk, m['ax'], m['ay'], keep); out['maeve_talk_blink'] = (tb, m['ax'], m['ay'], keep); out['maeve_soft'] = (im, m['ax'], m['ay'], keep); out['maeve_soft_blink'] = (bl, m['ax'], m['ay'], keep)
    im, m = cell('maeve_sweep1'); out['maeve_press'] = (im, m['ax'], m['ay'], keep); return out
