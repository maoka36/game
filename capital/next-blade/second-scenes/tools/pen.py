"""签字的手。画稿里羽毛笔拿反了：把羽毛剪下来转到手背后面，笔尖由脚本补。锚点是笔尖。"""
import cv2, numpy as np
from PIL import Image, ImageDraw
from common import SRC, key, poly, small
FEATHER = [(70, 40), (160, 50), (236, 140), (250, 196), (236, 206), (222, 200), (190, 216), (110, 172)]
ROOT, GRIP, NIB, K = (238, 200), (228, 212), (150, 330), .5
def make():
    a, m = key(Image.open(SRC/'pen.png')); a = cv2.copyMakeBorder(a, 0, 40, 0, 90, cv2.BORDER_REPLICATE); m = cv2.copyMakeBorder(m.astype('uint8'), 0, 40, 0, 90, cv2.BORDER_REPLICATE) > 0; f = m & poly(m.shape, FEATHER); hand = m & ~f; H, W = 720, 670; ox, oy = 60, 160      # 四周留空，羽毛要伸到手上方
    v = np.array([GRIP[0]-NIB[0], GRIP[1]-NIB[1]], float); v /= np.hypot(*v); u = np.array([85-ROOT[0], 57-ROOT[1]], float); u /= np.hypot(*u); t = np.arctan2(v[1], v[0])-np.arctan2(u[1], u[0]); c, s = np.cos(t), np.sin(t); at = np.array(GRIP)+v*62      # 羽毛从手背露出来的地方
    M = np.array([[c, -s, at[0]+ox-c*ROOT[0]+s*ROOT[1]], [s, c, at[1]+oy-s*ROOT[0]-c*ROOT[1]]]); fa = cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); fm = cv2.warpAffine(f.astype('uint8')*255, M, (W, H)) > 128
    o = np.zeros((H, W, 3), 'uint8'); z = np.zeros((H, W), bool); o[fm] = fa[fm]; z |= fm
    im = Image.fromarray(o); d = ImageDraw.Draw(im); q = Image.fromarray(z.astype('uint8')*255); e = ImageDraw.Draw(q); p = lambda k: (NIB[0]+v[0]*k+ox, NIB[1]+v[1]*k+oy); n = np.array([-v[1], v[0]])
    def bar(k0, k1, w0, w1, col): pts = [(p(k0)[0]+n[0]*w0, p(k0)[1]+n[1]*w0), (p(k1)[0]+n[0]*w1, p(k1)[1]+n[1]*w1), (p(k1)[0]-n[0]*w1, p(k1)[1]-n[1]*w1), (p(k0)[0]-n[0]*w0, p(k0)[1]-n[1]*w0)]; d.polygon(pts, fill=col); e.polygon(pts, fill=255)
    L = float(np.hypot(GRIP[0]-NIB[0], GRIP[1]-NIB[1])); bar(-3, L+70, 4, 9, (38, 22, 31)); bar(0, 40, 1.5, 6, (58, 60, 92)); bar(36, L+70, 6, 6, (238, 236, 244)); bar(36, L+70, 0, 0, (190, 190, 214))
    o, z = np.array(im), np.array(q) > 0; Y, X = np.where(hand); o[Y+oy, X+ox] = a[Y, X]; z[Y+oy, X+ox] = True
    ys, xs = np.where(z); y0, y1, x0, x1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1
    return small(o[y0:y1, x0:x1], z[y0:y1, x0:x1], round((x1-x0)*K), round((y1-y0)*K), 40, .6, erode=False), round((NIB[0]+ox-x0)*K)+1, round((NIB[1]+oy-y0)*K)+1
if __name__ == '__main__':
    import sys; im, ax, ay = make(); print(im.size, ax, ay); b = Image.new('RGB', im.size, (240, 220, 180)); b.paste(im, (0, 0), im); b.resize((im.width*4, im.height*4), 0).save(sys.argv[1])
