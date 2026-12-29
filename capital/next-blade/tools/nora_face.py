"""诺拉的新脸。只重画脸部像素，头发、衣服、脚底位置都不动。
python3 nora_face.py          直接改写 capital/royal/play/art/folk.png 里诺拉那一格
其他工具用 face(cell, brow, eyes, mouth) 取同一张脸的不同表情。"""
from PIL import Image
from pathlib import Path
FOLK = Path(__file__).resolve().parents[2] / 'royal/play/art/folk.png'
CELL = (75, 0, 130, 112)
hx = lambda s: tuple(int(s[i:i+2], 16) for i in (1, 3, 5)) + (255,)
C = {k: hx(v) for k, v in {
 's': '#feecda', 'l': '#fff6ea', 'd': '#f4ceb6', 'e': '#e0a78f', 'b': '#fbb9a0', 'f': '#eeb595',   # 皮肤：底、亮、影、轮廓、腮红、雀斑
 'K': '#2f1713', 'k': '#5a2a1a', 'i': '#8f4a1c', 'a': '#d9862c', 'y': '#ffc45e', 'w': '#ffffff', 'v': '#e6ddd8',  # 睫毛、眉、虹膜三层、高光、眼白
 'h': '#a54109', 'H': '#752805', 'm': '#a8453c', 'r': '#e07a68', 'M': '#7a2a2c', 't': '#fff8f0'}.items()}
# 每行脸的左右边界（像素坐标，含端点）
ROWS = {19: (26, 34), 20: (18, 35), 21: (17, 35), 22: (17, 35), 23: (17, 35), 24: (18, 35), 25: (18, 35), 26: (19, 35), 27: (19, 35), 28: (19, 35), 29: (19, 35), 30: (19, 35), 31: (20, 34), 32: (20, 34), 33: (21, 33), 34: (23, 32), 35: (25, 30)}
EYES = {  # 左上角各自固定；'.' 不画
 'calm':  (['.KKKK', 'KiwiK', '.iKKi', '.aKKa', '.iyyi'], ['KKKKK.', 'iwwiiK', 'iwKKi.', 'aKKKa.', 'iyyai.']),
 'wide':  (['.KKKK', 'KvwiK', '.iKKi', '.aKKa', '.iyyi'], ['KKKKK.', 'vwwivK', 'iwKKi.', 'aKKKa.', 'iyyai.']),
 'down':  (['.....', '.KKKK', 'KKiiK', '.vaav', '.....'], ['......', 'KKKKK.', 'KiiiKK', '.vaav.', '......']),
 'right': (['.KKKK', 'KviwK', '.vKKi', '.vKKa', '.viyi'], ['KKKKK.', 'viwwiK', 'viwKKi', 'vaKKKa', '.iyyi.']),
 'shut':  (['.....', '.....', 'K...K', '.KKK.', '.....'], ['......', '......', 'K....K', '.KKKK.', '......']),
 'joy':   (['.....', '.KKK.', 'K...K', '.....', '.....'], ['......', '.KKKK.', 'K....K', '......', '......']),
}
MOUTH = {
 'smile': (24, 31, ['m....m', '.mrrm.']), 'calm': (25, 31, ['mmmm']), 'talk': (24, 30, ['mMMMm', '.rrr.']),
 'call': (24, 30, ['.MMM.', 'MttMM', 'MrrrM', '.mmm.']), 'grin': (24, 30, ['mttttm', '.mrrm.']), 'oh': (25, 30, ['.MM.', 'MrrM', '.mm.']),
 'corner': (25, 31, ['mmm.m', '...m.']),
}
BROW = {'calm': (21, 0), 'up': (20, 0), 'knit': (21, 1)}
def face(cell, brow='calm', eyes='calm', mouth='smile'):
    im = cell.copy(); p = im.load()
    def put(x, y, rows):
        for j, r in enumerate(rows):
            for i, c in enumerate(r):
                if c != '.': p[x + i, y + j] = C[c]
    for y, (a, b) in ROWS.items():
        for x in range(a, b + 1): p[x, y] = C['s']
        p[a, y] = C['d']; p[b, y] = C['d']
    # 刘海下的阴影和两侧发缘
    for x in range(18, 36): p[x, 20] = C['d']
    for x, y in ((17, 18), (18, 17), (18, 18), (19, 18), (18, 19), (19, 19), (20, 19), (24, 19), (25, 19), (26, 19), (27, 18), (28, 17), (29, 17), (30, 18), (29, 18), (28, 18), (31, 19)): p[x, y] = C['h']
    for x in range(26, 36): p[x, 19] = C['h'] if x not in (28, 29) else C['d']
    for x in (26, 30, 34, 35): p[x, 19] = C['H']
    for x, y in ((16, 21), (16, 22), (16, 23), (17, 24), (17, 25), (17, 21), (18, 26), (18, 27), (18, 28), (18, 29), (18, 30), (18, 31), (18, 32), (19, 33), (20, 34), (21, 35), (22, 35)): p[x, y] = C['H']
    for x, y in ((18, 20), (18, 21), (22, 20), (23, 20), (23, 21), (31, 20), (32, 20), (34, 20), (35, 20), (34, 21), (35, 21), (35, 22), (35, 23)): p[x, y] = C['h']
    for x, y in ((22, 21), (24, 20), (31, 21), (33, 20), (33, 21), (34, 22), (34, 23), (19, 20), (18, 22)): p[x, y] = C['d']
    for x, y in ((19, 31), (19, 32), (20, 33), (21, 34), (22, 34), (23, 35), (24, 35)): p[x, y] = C['H']
    for x, y in ((31, 35), (32, 35), (33, 34)): p[x, y] = C['e']
    for x in range(36, 40): 
        if p[x, 25][0] < 90: p[x, 25] = C['h']
    for y in range(21, 30): p[35, y] = C['d']
    # 眉、眼、鼻、腮红、雀斑、嘴
    by, tilt = BROW[brow]
    for x in range(19, 22): p[x, by + (1 if tilt and x == 21 else 0)] = C['k']
    for x in range(28, 32): p[x, by + (1 if tilt and x == 28 else 0)] = C['k']
    L, R = EYES[eyes]; put(18, 23, L); put(28, 23, R)
    p[24, 28] = C['e']; p[25, 29] = C['d']
    for x, y in ((19, 29), (20, 29), (21, 29), (30, 29), (31, 29), (32, 29), (33, 29)): p[x, y] = C['b']
    for x, y in ((21, 30), (30, 30), (32, 30)): p[x, y] = C['f']
    mx, my, rows = MOUTH[mouth]; put(mx, my, rows)
    for x in range(25, 31): p[x, 35] = C['d']
    for x, y in ((20, 32), (21, 33), (23, 34), (32, 34), (33, 33), (34, 32)): p[x, y] = C['d']
    return im
if __name__ == '__main__':
    im = Image.open(FOLK).convert('RGBA'); im.paste(face(im.crop(CELL)), CELL[:2]); im.save(FOLK, optimize=True)
    # 正式游戏说话时会往脸上贴表情，贴片也换成新脸，旧眼圈才不会回来
    import json; d = FOLK.parents[3] / 'faces/art'; at = json.loads((d / 'faces.json').read_text())['nora']['faces']['calm']; sheet = Image.open(d / 'faces.png').convert('RGBA')
    for key, eyes in (('all', 'calm'), ('blink', 'shut')):
        x, y, w, h, dx, dy = at[key]; sheet.paste(face(im.crop(CELL), 'calm', eyes, 'smile').crop((dx, dy, dx + w, dy + h)), (x, y))
    sheet.save(d / 'faces.png', optimize=True)
