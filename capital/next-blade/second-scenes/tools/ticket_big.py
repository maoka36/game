"""近景里的小票：先按 6 倍画平，再按画稿里那张纸的四个角斜着贴上去，缩回真实像素。字用缝合像素字体 24 像素。"""
import sys
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
from common import quant
TOWER = ['#.#.#.#', '#######', '.#####.', '.##.##.', '.##.##.', '.#####.', '#######']
LAMP = ['..###..', '.#...#.', '#######', '#.www.#', '#.wyw.#', '#.www.#', '#######', '.#####.']
TEXT = ['巡防剑一把', '街灯出料', '哈克验剑']
def flat(font, K=6, W=140, H=128):
    im = Image.new('RGB', (W*K, H*K), '#fff0c8'); d = ImageDraw.Draw(im); R = lambda x, y, w, h, c: d.rectangle((x*K, y*K, (x+w)*K-1, (y+h)*K-1), fill=c); r = np.random.default_rng(3)
    for _ in range(150): x, y = r.integers(2, W-12), r.integers(2, H-3); R(x, y, r.integers(2, 11), 1, ['#f6e2ae', '#f8e6b8', '#ecd197'][r.integers(3)])
    d.polygon([(0, 0), (38*K, 0), (0, 38*K)], fill='#2c8a68'); d.polygon([(38*K, 0), (35*K, 0), (0, 35*K), (0, 38*K)], fill='#1c6a52')
    for j, q in enumerate(LAMP):
        for i, c in enumerate(q):
            if c != '.': R(6+i*2, 5+j*2, 2, 2, {'#': '#0c3d30', 'w': '#fff0b0', 'y': '#ffc94a'}[c])
    F = ImageFont.truetype(font, 20*K)          # 左下角留给掌柜的拇指，右上角留给梅芙的
    for i, t in enumerate(TEXT):
        x, y = (26, 37, 42)[i], (26, 51, 76)[i]; d.text((x*K, y*K), t, font=F, fill='#3a1c1e' if i == 0 else '#5a3428', stroke_width=K//4, stroke_fill='#3a1c1e' if i == 0 else '#5a3428'); R(x, y+22, 100 if i == 0 else 80, 1, '#d3aa70')
    d.ellipse((98*K, 101*K, 122*K, 125*K), outline='#3b4f9a', width=int(1.7*K))
    for j, q in enumerate(TOWER):
        for i, c in enumerate(q):
            if c == '#': R(103+i*2, 106+j*2, 2, 2, '#3b4f9a')
    return np.array(im)
def lay(font, quad, size, K=4):
    """quad：纸的四角（左上、右上、右下、左下），以近景画布像素计。返回 (RGBA 图, 左上角 x, y)"""
    a = flat(font); h, w = a.shape[:2]; q = np.float32(quad); x0, y0 = np.floor(q.min(0)).astype(int)-2; x1, y1 = np.ceil(q.max(0)).astype(int)+2; W, H = x1-x0, y1-y0
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), (q-[x0, y0]).astype('float32')*K); im = cv2.warpPerspective(a, M, (W*K, H*K), flags=cv2.INTER_AREA); m = cv2.warpPerspective(np.full((h, w), 255, 'uint8'), M, (W*K, H*K))
    A = cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA) > 127; C = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype('float32'); b = cv2.GaussianBlur(C, (0, 0), .8); C = (C+(C-b)*.9).clip(0, 255); o = np.zeros((H, W, 4), 'uint8'); o[A, :3] = quant(C[A], 22); o[A, 3] = 255
    e = cv2.dilate(A.astype('uint8'), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], 'uint8')).astype(bool) & ~A; o[e] = (38, 22, 34, 255); return Image.fromarray(o), int(x0), int(y0)
if __name__ == '__main__':
    im, x, y = lay(sys.argv[1], [(72, 83), (198, 33), (271, 141), (129, 202)], 0); im.resize((im.width*4, im.height*4), 0).save(sys.argv[2]); print(im.size, x, y)
