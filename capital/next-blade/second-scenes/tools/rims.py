"""盾沿机位的两张底图和拳头。plate：两手都不在前面；arm：袖子和手肘在前，前臂由程序接到拳头上。"""
import numpy as np
from PIL import Image
from common import SRC, outline, poly, small, panel
SETS = {
 'finn': dict(sleeve=[(150, 170), (212, 235), (212, 300), (166, 330), (150, 392), (60, 392), (60, 270)], fill=[(164, 336), (186, 336), (186, 394), (150, 394)], shift=74, fist=[(178, 319), (200, 312), (232, 326), (238, 334), (262, 323), (290, 324), (318, 335), (333, 356), (331, 378), (318, 402), (294, 411), (264, 406), (240, 394), (228, 386), (212, 388), (170, 386), (163, 378)], centre=(292, 366)),
 'eileen': dict(sleeve=[], fill=[], shift=0, fist=[], centre=(0, 0)),
}
def make(have):
    out = {}
    for who, q in SETS.items():
        if not have(f'rim_{who}') or not have(f'rim_{who}_arm') or not q['sleeve']: continue
        a, b = [np.array(Image.open(SRC/f'{n}.png').convert('RGB')) for n in (f'rim_{who}', f'rim_{who}_arm')]
        out[f'{who}_plate'] = (panel(f'rim_{who}'), 0, 0); m = poly(b.shape, q['sleeve']); mix = np.where(m[..., None], b, a); f = poly(b.shape, q['fill']); yy, xx = np.where(f); mix[yy, xx] = b[yy, xx-q['shift']]; out[f'{who}_plate_arm'] = (small(mix, np.ones(m.shape), 340, 230, 64, .6, False, False), 0, 0)
        m = poly(b.shape, q['fist']); ys, xs = np.where(m); x0, x1, y0, y1 = xs.min()-3, xs.max()+4, ys.min()-3, ys.max()+4; z = 340/688; W, H = round((x1-x0)*z), round((y1-y0)*z)
        im = small(b[y0:y1, x0:x1], m[y0:y1, x0:x1], W, H, 24, .6, ring=False); im = outline(im); out[f'{who}_fist'] = (im, round((q['centre'][0]-x0)*z)+1, round((q['centre'][1]-y0)*z)+1)
    return out
if __name__ == '__main__':
    import sys; r = make(lambda n: (SRC/f'{n}.png').exists()); o = Image.new('RGB', (1040, 700), (90, 90, 90))
    for i, (n, c) in enumerate(r.items()): k = 2 if c[0].width > 100 else 5; j = c[0].resize((c[0].width*k, c[0].height*k), 0); o.paste(j, ((i % 2)*0 + (340*1.5 if i == 1 else 0).__int__(), 0 if i < 2 else 462), j)
    o.save(sys.argv[1])
