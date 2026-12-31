"""素材小工具：抠洋红底、按面积缩小、归到有限颜色、硬边描边、拼图集。只处理本目录 src/ 里的画稿。"""
import json
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).resolve().parent; SRC = HERE/'src'; ART = HERE.parent/'art'; INK = (38, 22, 34)
def quant(rgb, n):
    lab = lambda c: cv2.cvtColor((c.reshape(-1, 1, 3)/255).astype('float32'), cv2.COLOR_RGB2LAB).reshape(-1, 3)*np.array([.9, 1.35, 1.35], 'float32')
    L = lab(rgb.astype('float32')); cv2.setRNGSeed(1); sub = L if len(L) < 40000 else L[np.random.default_rng(0).choice(len(L), 40000, False)]
    w = np.linalg.norm(sub[:, 1:], axis=1); sub = np.concatenate([sub, np.repeat(sub[w > np.percentile(w, 85)], 2, 0)]); k = min(n, len(sub))
    _, _, c = cv2.kmeans(sub, k, None, (3, 30, .3), 2, cv2.KMEANS_PP_CENTERS); pal = cv2.cvtColor((c/np.array([.9, 1.35, 1.35], 'float32')).reshape(-1, 1, 3).astype('float32'), cv2.COLOR_LAB2RGB).reshape(-1, 3)*255
    out = np.empty((len(L), 3), 'uint8')
    for a in range(0, len(L), 20000): out[a:a+20000] = pal[((L[a:a+20000, None]-c[None])**2).sum(2).argmin(1)].clip(0, 255)
    return out
def key(im):
    """洋红底按色相抠掉，连地上的暗影一起"""
    a = np.array(im.convert('RGB')); h = cv2.cvtColor(a, cv2.COLOR_RGB2HSV); r, g, b = [a[..., i].astype(int) for i in range(3)]
    mg = ((h[..., 0] > 150) & (h[..., 0] < 173) & (h[..., 1] > 150) & (r > 105) & (b > 55) & (b-g > 28)).astype('uint8'); n, l, st, _ = cv2.connectedComponentsWithStats(mg, connectivity=4)
    e = set(np.unique(np.concatenate([l[0], l[-1], l[:, 0], l[:, -1]])))-{0}; m = ~np.isin(l, [k for k in range(1, n) if k in e or st[k, 4] > 12])
    n, l, st, _ = cv2.connectedComponentsWithStats(m.astype('uint8')); return a, np.isin(l, [k for k in range(1, n) if st[k, 4] > 400])
def small(a, m, W, H, colours=40, sharp=.75, ring=True, erode=True):
    """a 彩图、m 遮罩（同尺寸）→ W×H 的硬边像素图；ring 在外面补一圈描边"""
    m = m.astype('float32'); m = cv2.erode(m, np.ones((3, 3))) if erode else m
    A = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA); C = cv2.resize(a.astype('float32')*m[..., None], (W, H), interpolation=cv2.INTER_AREA)/np.maximum(A, 1e-3)[..., None]
    b = cv2.GaussianBlur(C, (0, 0), 1.); C = (C+(C-b)*sharp).clip(0, 255); al = A > .5; t = np.zeros((H, W, 4), 'uint8'); t[al, :3] = quant(C[al], colours); t[al, 3] = 255
    return outline(t) if ring else Image.fromarray(t)
def outline(t):
    t = np.array(t); o = np.zeros((t.shape[0]+2, t.shape[1]+2, 4), 'uint8'); o[1:-1, 1:-1] = t; s = o[..., 3] > 0; r = cv2.dilate(s.astype('uint8'), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], 'uint8')).astype(bool) & ~s; o[r] = (*INK, 255); return Image.fromarray(o)
def panel(name, W=340, H=230, colours=64, sharp=.6):
    a = np.array(Image.open(SRC/f'{name}.png').convert('RGB')); return small(a, np.ones(a.shape[:2]), W, H, colours, sharp, False, False)
def poly(shape, pts):
    m = Image.new('1', (shape[1], shape[0])); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=1); return np.array(m)
def sheet(name, cells, width=1024):
    """cells: 名字 → (图, 锚点x, 锚点y, 另外的字段)"""
    P, x, y, h = {}, 0, 0, 0; order = sorted(cells, key=lambda n: -cells[n][0].height); W = max(width, max(c[0].width for c in cells.values()))
    for n in order:
        im = cells[n][0]
        if x+im.width > W: x, y, h = 0, y+h+1, 0
        P[n] = dict(x=x, y=y, w=im.width, h=im.height, ax=round(cells[n][1]), ay=round(cells[n][2]), **(cells[n][3] if len(cells[n]) > 3 else {})); x += im.width+1; h = max(h, im.height)
    o = Image.new('RGBA', (W, y+h))
    for n in order: o.paste(cells[n][0], (P[n]['x'], P[n]['y']))
    ART.mkdir(exist_ok=True); o.save(ART/f'{name}.png', optimize=True); (ART/f'{name}.json').write_text(json.dumps(P, separators=(',', ':'))+'\n'); print(name, o.size, len(P))
