"""补字：台词里现有像素字体没有的字，从缝合像素字体补一份小字库。
python3 glyphs.py <fusion-pixel-12px-proportional-sc 的 woff2，可以给几个分片>  →  ../art/px-second.woff2 和 ../font.css"""
import re, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
D = Path(__file__).resolve().parents[1]; text = ''.join(re.sub(r'(^|\s)//.*', '', f.read_text()) for f in [*D.glob('*.js'), *D.glob('preview/*.js')]); have = set()
for f in D.parents[1].rglob('px-*.woff2'):
    if f.name != 'px-second.woff2': have |= set(TTFont(f).getBestCmap())
need = sorted({ord(c) for c in text if ord(c) > 0x7f} - have); rows = []
for i, p in enumerate(sys.argv[1:]):
    F = TTFont(p); q = [c for c in need if c in F.getBestCmap()]; need = [c for c in need if c not in q]
    if not q: continue
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; s = subset.Subsetter(o); s.populate(unicodes=q); s.subset(F); F.flavor = 'woff2'; n = f'px-second{i or ""}.woff2'; F.save(D/'art'/n); rows.append((n, q))
(D/'font.css').write_text('/* 本目录台词补的字，取自缝合像素字体（OFL，许可见 ../../pixel/art/FusionPixel-OFL.txt）。由 tools/glyphs.py 生成。 */\n' + ''.join(f"@font-face {{ font-family: PX; src: url(art/{n}) format('woff2'); unicode-range: {','.join('U+%X' % c for c in q)}; }}\n" for n, q in rows)); print([(n, ''.join(map(chr, q))) for n, q in rows], '字体里没有：', ''.join(map(chr, need)))
