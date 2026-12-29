"""诺拉的脸：栗色侧马尾，正面、侧面、背面，外加一套表情。
python3 nora_face.py          改写 folk.png 里诺拉那一格和 faces.png 的说话贴脸；加目录参数则把全部表情拼成一张图
其他工具用 front(表情)、profile(表情)、rear()、tail(side) 取整格或零件，格子都是 55×112。"""
import json, sys
from pathlib import Path
from PIL import Image
import nora_heads as N
from nora_heads import L, W, H, OX, OY, HAIR, RAMP, IR, INK, hx, lum, ed, crisp, wave, bow, place, edge_out, body, comp
ROOT = Path(__file__).resolve().parents[2]
FOLK = ROOT / 'royal/play/art/folk.png'; CELL = (75, 0, 130, 112)
R = [hx(c) for c in RAMP['chest']]; I = [hx(c) for c in IR['amber']]; SKIN = hx('#fdeadb')
C = {'K': hx('#2a1016'), '1': I[0], '2': I[1], '3': I[2], 'w': hx('#ffffff'), 'e': hx('#e9e6f2'), 's': hx('#e3a48c'), 'M': hx('#a85f55'), 'R': hx('#ee8672'), 'O': hx('#8c3036'), 'T': hx('#fff7ee'), 'B': hx('#f3907f'), 'D': hx('#8fd6ef'), 'd': hx('#e8fbff')}
# 眼睛：左眼 x14–20、右眼 x27–33，从 y17 起；'.' 是皮肤。右眼写 None 就按轮廓镜像
EYES = {
 'calm':  (['.......', '.KKKKK.', 'KK1w11K', 'Ke1wK2.', '.e21K2.', '..2332.'], ['.......', '.KKKKK.', 'K1w11KK', '.2wK1eK', '.21K2e.', '.2332..']),
 'wide':  (['.KKKKK.', 'KK1w11K', '.e1wK2e', '.e1KK2e', '.e2332.', '..eee..'], ['.KKKKK.', 'K1w11KK', 'e1wK2e.', 'e1KK2e.', '.2332e.', '..eee..']),
 'soft':  (['.......', '..sss..', '.KKKKK.', 'KK1wK2K', '.e21K2.', '..2332.'], ['.......', '..sss..', '.KKKKK.', 'K2wK1KK', '.21K2e.', '.2332..']),
 'left':  (['.......', '.KKKKK.', 'K1w1eeK', 'K1wK2e.', '.21K2e.', '.2332..'], ['.......', '.KKKKK.', 'K1w1eKK', '1wK2eeK', '21K2ee.', '2332e..']),
 'right': (['.......', '.KKKKK.', 'KKe1w1K', 'Kee1wK2', '.ee21K2', '..e2332'], ['.......', '.KKKKK.', 'Kee1w1K', '.e1wK2K', '.e21K2.', '..2332.']),
 'up':    (['.......', '.KKKKK.', 'KKwK12K', '.e2332.', '..eee..', '.......'], ['.......', '.KKKKK.', 'KwK12KK', '.2332e.', '..eee..', '.......']),
 'down':  (['.......', '.......', '..sss..', '.KKKKK.', 'K.1221.', '...33..'], None),
 'joy':   (['.......', '.......', '..KKK..', '.K...K.', 'K.....K', '.......'], None),
 'shut':  (['.......', '.......', '.......', 'K.....K', '.K...K.', '..KKK..'], None)}
# 眉：每眼六点的高度（外到内）
BROW = {'hide': None, 'soft': (16, 15, 15, 15, 15, 16), 'up': (15, 14, 13, 13, 13, 14), 'worry': (16, 16, 15, 15, 14, 14), 'knit': (14, 14, 15, 15, 16, 16)}
MOUTH = {
 'smile': (21, 27, ['M....M', '.MRRM.']), 'calm': (21, 27, ['M....M', '.MMMM.']), 'talk': (21, 27, ['MTTTTM', '.ORRO.', '..MM..']), 'grin': (21, 26, ['M....M', 'OTTTTO', '.ORRO.', '..MM..']),
 'call': (21, 26, ['.OOOO.', 'OTTTTO', 'ORRRRO', '.MMMM.']), 'oh': (22, 26, ['.OO.', 'ORRO', '.OO.']), 'press': (22, 28, ['MMMM']), 'corner': (21, 27, ['.....M', '.MMMM.']), 'wave': (21, 27, ['.MM..M', 'M..MM.']), 'pout': (22, 27, ['.MM.', 'M..M'])}
# 表情：眉、左眼、右眼、嘴、附加
MOOD = {
 'smile': ('hide', 'calm', 'calm', 'smile'), 'calm': ('hide', 'calm', 'calm', 'calm'), 'blink': ('hide', 'shut', 'shut', 'smile'), 'talk': ('hide', 'calm', 'calm', 'talk'),
 'tender': ('soft', 'soft', 'soft', 'smile'), 'grin': ('up', 'joy', 'joy', 'grin'), 'laugh': ('up', 'joy', 'joy', 'call', 'blush'), 'wink': ('up', 'calm', 'joy', 'talk'),
 'call': ('up', 'wide', 'wide', 'call'), 'oh': ('up', 'wide', 'wide', 'oh'), 'glance': ('soft', 'left', 'left', 'corner'), 'proud': ('up', 'shut', 'shut', 'corner'),
 'low': ('soft', 'down', 'down', 'calm'), 'think': ('worry', 'up', 'up', 'press'), 'worry': ('worry', 'calm', 'calm', 'wave'), 'shy': ('worry', 'right', 'right', 'smile', 'blush sweat'),
 'pout': ('knit', 'left', 'left', 'pout', 'blush'), 'firm': ('knit', 'calm', 'calm', 'press')}
NAMES = dict(smile='微笑', calm='平静', talk='说话', tender='温柔', grin='开心', laugh='大笑', wink='眨眼', call='喊人', oh='惊讶', glance='斜看', proud='得意', low='低头看', think='思考', worry='担心', shy='不好意思', pout='嗔怪', firm='认真', blink='闭眼')

def draw(p, mood):
    brow, le, re_, mo, *more = MOOD[mood]; more = ' '.join(more)
    def put(x, y, rows, clear=False):
        for j, r in enumerate(rows):
            for i, c in enumerate(r):
                if c != '.': p[x+i, y+j] = C[c]
                elif clear and y+j > 17: p[x+i, y+j] = SKIN
    put(14, 17, EYES[le][0], True); r = EYES[re_][1] or [q[::-1] for q in EYES[re_][0]]; put(27, 17, r, True)
    for x in (14, 33): 
        for y in (22,): p[x, y] = R[1]
    if BROW[brow]:
        for i, y in enumerate(BROW[brow]):
            for x in (15+i, 32-i): p[x, y] = hx('#3a1610')
    for x in range(20, 28):
        for y in range(26, 30): p[x, y] = SKIN
    put(*MOUTH[mo])
    if 'blush' in more:
        for x0 in (15, 28):
            for x in range(x0, x0+5): p[x, 23] = hx('#f9b3a2'); p[x, 24] = C['B'] if x % 2 else hx('#f9b3a2')
    if 'sweat' in more: put(34, 9, ['..D', '.DD', 'DdD', 'DDD', '.D.'])
def cell(im): return im.crop((OX, OY, OX+55, OY+112))
def tail(side='front'):
    """搭在肩前的马尾；背面时在另一侧"""
    HAIR.update(dict(zip('KDdmlh', RAMP['chest']))); f = L(); m = (lambda x: 58-x) if side == 'rear' else (lambda x: x); s = -1 if side == 'rear' else 1
    for x, y, w, h, n, d, t, lit in ((39.4, 34, 4, 22, 1.4, -1, 'd', 1), (43.6, 34, 4.6, 22, 1.4, 1, 'd', 1), (41.4, 33, 5.2, 27, 1.6, 1, 'm', 2)): wave(f, m(x), y, w, h, n, d*s, t, lit, 1.2 if t == 'd' else 1.3, .08)
    im = ed(crisp(f.small()), hx(HAIR['K'])); t = L(); bow(t, m(41.6), 38.6); return im, ed(t.small(), hx('#1a0c14'))
# 脖子和衬衫立领：从第 36 行起逐格画。o 轮廓 h 颈后的头发 n 颈侧线 s 下巴的影子 k 皮肤 W c g 领子亮、灰、折痕
P = {'o': INK, 'h': R[0], 'H': R[1], 'n': hx('#8a4a40'), 's': hx('#dd9079'), 'k': hx('#f3bfa4'), 'W': hx('#fefef9'), 'c': hx('#d6ccba'), 'g': hx('#9a8f80')}
NECK = {
 'front': (22, 36, ['.........HHHhhh', '....nssssnHHhhh', '..oWnssssnWohhh', '.oWWckssskcWWo.', 'oWWWWckkkcWWWco']),
 'side':  (18, 35, ['.....nsssssshhhhhhh', '.....nssssskhhhhhhh', '......nssskkhhhhhhh', '.....oWcsskkcWohhhh', '....oWWWcskcWWWohhh', '...oWWWWWccWWWWco..']),
 'rear':  (22, 35, ['.....hhhhhh....', '....nsssssn....', '...oWsssssWo...', '..oWWccccccWo..', '..oWWWWWWWWco..', '..ogccccccggo..'])}
def torso(view='front'):
    """身体加脖子、领子，头另外叠上去"""
    im = Image.new('RGBA', (W, H)); im.alpha_composite(body()); p = im.load(); x0, y0, rows = NECK[view]
    for y in range(30, 41):
        for x in range(20, 37): p[OX+x, OY+y] = (0, 0, 0, 0)
    for j, row in enumerate(rows):
        for i, c in enumerate(row):
            if c != '.': p[OX+x0+i, OY+y0+j] = P[c]
    return im
def front(mood='smile', hair=True):
    h = N.head('amber', 'smile', 'chest', '#8a4c26', 1); draw(h.load(), mood); im = torso(); a, b = tail()
    if hair: im.alpha_composite(a)
    im.alpha_composite(place(h, 5, 6))
    if hair: im.alpha_composite(b)
    return cell(edge_out(im))
def eileen(name, rows):
    d = ROOT / 'a09/cast/eileen'; m = json.loads((d / 'art.json').read_text())['frames'][name]; return Image.open(d / 'art.png').convert('RGBA').crop((m['x'], m['y'], m['x']+m['w'], m['y']+rows))
def tint(l): return R[0] if l < 48 else R[1] if l < 118 else R[2] if l < 186 else R[3] if l < 244 else R[4]
def profile(mood='smile'):
    """侧脸：走路和跑步用"""
    s = eileen('side0', 29); q = s.load(); o = Image.new('RGBA', s.size); p = o.load()
    for y in range(29):
        for x in range(s.width):
            c = q[x, y]; l = lum(c)
            if not c[3] or (y >= 27 and x > 21): continue
            fc = 13 <= x <= 20 and y >= 17 or x in (15, 16) and 14 <= y < 17; ear = 27 <= x <= 29 and 18 <= y <= 21
            if N.ink(c): p[x, y] = INK
            elif fc and x <= 20: p[x, y] = hx('#f0b79c') if l < 170 and y > 21 else hx('#fcc9b8') if c[0] > 245 and c[1] < 215 and c[2] < 205 else SKIN
            elif ear: p[x, y] = hx('#f6c0a6') if x < 29 else SKIN
            else: p[x, y] = tint(l) if not (c[0] > c[2]+14 or c[2] > c[0]+40) else R[1]
    def put(x, y, rows):
        for j, r in enumerate(rows):
            for i, c in enumerate(r):
                if c != '.': p[x+i, y+j] = C[c]
    if mood == 'shut': put(15, 18, ['.....', 'K...K', '.KKK.'])
    else: put(15, 16, ['.KKKK', 'Kw11K', '.wK2.', '.1K2.', '.233.'])
    for x in (16, 17, 18, 19): p[x, 22] = hx('#fcc9b8')
    put(*{'smile': (15, 24, ['..M', 'MM.']), 'shut': (15, 24, ['..M', 'MM.']), 'call': (15, 23, ['OOO', 'TTO', 'RO.'])}[mood])
    im = torso('side'); a, b = tail(); im.alpha_composite(a); im.alpha_composite(place(o, 3, 8)); im.alpha_composite(b); return cell(edge_out(im))
def rearhead():
    s = eileen('up0', 28); q = s.load(); o = Image.new('RGBA', s.size); p = o.load()
    for y in range(27):
        for x in range(s.width):
            if q[x, y][3] and not (y > 25 and N.ink(q[x, y]) and x > 30): p[x, y] = INK if N.ink(q[x, y]) else tint(lum(q[x, y])*.96)
    return place(o, 3, 8)
def sheet(path, k=4):
    names = list(MOOD); out = Image.new('RGBA', (6*46*k, 3*46*k), hx('#5a5a6e'))
    for i, m in enumerate(names): c = front(m).crop((6, 1, 50, 45)); out.alpha_composite(c.resize((44*k, 44*k), 0), (i % 6*46*k, i//6*46*k))
    out.convert('RGB').save(path)
if __name__ == '__main__':
    if len(sys.argv) > 1: sheet(Path(sys.argv[1]) / 'moods.png', 7); sys.exit()
    sheet_ = Image.open(FOLK).convert('RGBA'); base = front(); sheet_.paste(base, CELL[:2]); sheet_.save(FOLK, optimize=True)
    # 正式游戏说话时往脸上贴的表情：每张只存和微笑不同的那一块，排在原图下面一行
    d = ROOT / 'faces/art'; meta = json.loads((d / 'faces.json').read_text()); old = Image.open(d / 'faces.png').convert('RGBA').crop((0, 0, 824, 20)); faces = {'smile': {}}; x = 0; cut = []; b = base.load()
    for m in MOOD:
        if m == 'smile': continue
        c = front(m); q = c.load(); ds = [(i, j) for j in range(112) for i in range(55) if q[i, j] != b[i, j]]; x0, y0 = min(i for i, _ in ds), min(j for _, j in ds); x1, y1 = max(i for i, _ in ds)+1, max(j for _, j in ds)+1
        cut.append((c.crop((x0, y0, x1, y1)), x)); faces[m] = {'all': [x, 21, x1-x0, y1-y0, x0, y0]}; x += x1-x0+1
    out = Image.new('RGBA', (824, 21 + max(c.height for c, _ in cut))); out.paste(old, (0, 0))
    for c, x in cut: out.paste(c, (x, 21))
    meta['nora'] = {'at': {'nora': [0, 0]}, 'faces': faces}; out.save(d / 'faces.png', optimize=True); (d / 'faces.json').write_text(json.dumps(meta, separators=(',', ':'), ensure_ascii=False)); print(out.size, list(faces))
