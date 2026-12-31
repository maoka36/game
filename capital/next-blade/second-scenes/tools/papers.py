"""签收单和请柬。签收单是同一张小票平放；请柬和小票同一个角度，这样两次交接能对上。"""
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
from common import INK, quant
from ticket_big import LAMP, flat, lay
QUAD = [(72, 83.5), (198, 33.6), (270, 141.5), (130, 201)]
FLAT = [(76, 28), (268, 24), (272, 200), (80, 204)]
def on(u, v): a, b, c, d = [np.array(p, float) for p in FLAT]; u, v = u/140, v/128; return (a*(1-u)+b*u)*(1-v)+(d*(1-u)+c*u)*v
def sheet_flat(font): im, x, y = lay(font, FLAT, 0); return im, -x, -y
def name(brush):
    """哈克的签名：毛笔字，压在空白处，略斜"""
    F = ImageFont.truetype(brush, 46*4); im = Image.new('L', (130*4, 60*4)); ImageDraw.Draw(im).text((6*4, 0), '哈克', font=F, fill=255); im = im.rotate(3, resample=Image.BICUBIC).resize((130, 60), Image.BOX); a = np.array(im) > 118; o = np.zeros((60, 130, 4), 'uint8'); o[a] = (44, 40, 74, 255); x, y = on(24, 98); return Image.fromarray(o), round(-x), round(-y)
def stamp(brush):
    """红印：收"""
    n = 40; im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); d.rectangle((0, 0, n-1, n-1), fill=(196, 58, 40, 255)); d.rectangle((3, 3, n-4, n-4), outline=(255, 232, 196, 255)); t = Image.new('L', (n*4, n*4)); ImageDraw.Draw(t).text((n*2, n*2-6), '收', font=ImageFont.truetype(brush, 34*4), fill=255, anchor='mm'); t = np.array(t.resize((n, n), Image.BOX)) > 110; a = np.array(im); a[t] = (255, 232, 196, 255); r = np.random.default_rng(4)
    for _ in range(26): x, y = r.integers(0, n, 2); a[y, x] = 0
    x, y = on(98, 74); return Image.fromarray(a), round(-x), round(-y)
def invite(font, brush, K=6, W=140, H=128):
    im = Image.new('RGB', (W*K, H*K), '#1f6a55'); d = ImageDraw.Draw(im); R = lambda x, y, w, h, c: d.rectangle((x*K, y*K, (x+w)*K-1, (y+h)*K-1), fill=c)
    R(4, 4, W-8, H-8, '#d9b25c'); R(5, 5, W-10, H-10, '#1f6a55'); R(9, 9, W-18, H-18, '#fff0c8')
    for j, q in enumerate(LAMP):
        for i, c in enumerate(q):
            if c != '.': R(56+i*4, 16+j*4, 4, 4, {'#': '#1c6a52', 'w': '#fff6c8', 'y': '#ffc94a'}[c])
    for cx, cy in ((9, 9), (W-17, 9), (9, H-17), (W-17, H-17)): R(cx, cy, 8, 8, '#d9b25c'); R(cx+2, cy+2, 4, 4, '#1f6a55')
    d.text((70*K, 72*K), '街灯公会', font=ImageFont.truetype(brush, 27*K), fill='#234c40', anchor='mm'); d.text((78*K, 104*K), '请 入会', font=ImageFont.truetype(font, 20*K), fill='#8a3a24', anchor='mm')
    a = np.array(im); return a
def lay_any(a, quad, K=4):
    h, w = a.shape[:2]; q = np.float32(quad); x0, y0 = np.floor(q.min(0)).astype(int)-2; x1, y1 = np.ceil(q.max(0)).astype(int)+2; W, H = x1-x0, y1-y0
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), (q-[x0, y0]).astype('float32')*K); im = cv2.warpPerspective(a, M, (W*K, H*K), flags=cv2.INTER_AREA); m = cv2.warpPerspective(np.full((h, w), 255, 'uint8'), M, (W*K, H*K))
    A = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA) > 127; C = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype('float32'); b = cv2.GaussianBlur(C, (0, 0), .8); C = (C+(C-b)*.9).clip(0, 255); o = np.zeros((H, W, 4), 'uint8'); o[A, :3] = quant(C[A], 26); o[A, 3] = 255
    e = cv2.dilate(A.astype('uint8'), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], 'uint8')).astype(bool) & ~A; o[e] = (*INK, 255); return Image.fromarray(o), -int(x0), -int(y0)
