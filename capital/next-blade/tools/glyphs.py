"""把样片文字里现有像素字体没有的字，从缝合像素字体里补一份小字库。
python3 glyphs.py <fusion-pixel-12px-proportional-sc 完整 woff2>  →  ../art/px-next.woff2 和 ../font.css"""
import re, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
D = Path(__file__).resolve().parents[1]; src = sys.argv[1]
text = ''.join(re.sub(r'(^|\s)//.*', '', f.read_text()) for f in D.glob('*.js')) + ''.join(chr(c) for c in range(0x3001, 0x3003))
have = set()
for f in D.parent.rglob('px-*.woff2'):
    if f.name != 'px-next.woff2': have |= set(TTFont(f).getBestCmap())
full = TTFont(src).getBestCmap(); need = sorted({ord(c) for c in text if ord(c) > 0x7f} - have); lost = [chr(c) for c in need if c not in full]; need = [c for c in need if c in full]
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; f = TTFont(src); q = subset.Subsetter(o); q.populate(unicodes=need); q.subset(f); f.flavor = 'woff2'; f.save(D/'art/px-next.woff2')
(D/'font.css').write_text("/* Extra glyphs for the trial page, cut from Fusion Pixel (OFL, see ../pixel/art/FusionPixel-OFL.txt). Made by tools/glyphs.py. */\n@font-face { font-family: PX; src: url(art/px-next.woff2) format('woff2'); unicode-range: " + ','.join('U+%X' % c for c in need) + "; }\n")
print(len(need), ''.join(map(chr, need)), '| not in font:', ''.join(lost))
