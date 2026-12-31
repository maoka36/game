"""出三张图集：cast（小人与小道具）、close（近景分层）、bust（半身像与对话小头像）。
python3 build_art.py <缝合像素字体 ttf> <马善政毛笔 ttf>  缺哪张画稿就跳过哪一项，并列出来。"""
import sys
from PIL import Image
import busts, hands, hark, papers, pen, people, props, rims
from common import SRC, key, panel, sheet, small
from ticket_big import lay
FONT, BRUSH = sys.argv[1:3]; miss = []
def have(n): ok = (SRC/f'{n}.png').exists(); ok or miss.append(n); return ok
cast = props.make(); cast.update(people.maeve())
if have('finn_lid'):      # 桶盖用道具那张大的，盖住他的左手和画稿里过小的那块
    im, ax, ay = people.body('finn_lid'); lid = props.lid(17, 17)
    for n, (dx, dy) in {'finn_carry': (9, -36), 'finn_ready': (9, -39), 'finn_lid': (13, -46), 'finn_grab': (13, -47)}.items():
        c = Image.new('RGBA', (im.width+16, im.height)); c.paste(im, (0, 0)); c.alpha_composite(lid, (ax+dx-lid.width//2, ay+dy-lid.height//2)); cast[n] = (c, ax, ay, {'waist': 55, 'face': 1})
cast.update(hark.make(have)); fist = cast.pop('fist')
sheet('cast', cast); close = {'fist': fist}
close['slip_big'] = (lambda t: (t[0], -t[1], -t[2]))(lay(FONT, [(72, 83.5), (198, 33.6), (270, 141.5), (130, 201)], 0))
close['hero_hand'] = hands.cutout('hands', hands.HERO); close['hero_thumb'] = hands.cutout('hands', hands.HERO_THUMB); close['hero_shade'] = hands.shade(close['hero_thumb'])
close['maeve_press'] = hands.cutout('hands', hands.MAEVE); close['maeve_thumb'] = hands.cutout('hands', hands.MAEVE_THUMB); close['maeve_shade'] = hands.shade(close['maeve_thumb'])
if have('table'): close['bg_table'] = (panel('table'), 0, 0)
close['slip_flat_big'] = papers.sheet_flat(FONT); close['sign_name'] = papers.name(BRUSH); close['sign_stamp'] = papers.stamp(BRUSH); close['invite_big'] = papers.lay_any(papers.invite(FONT, BRUSH), papers.QUAD)
close.update(rims.make(have))
if have('pen'): close['pen_hand'] = pen.make()
close['grip_fist'] = close['finn_fist']      # 哈克也戴皮手套，同一只拳头，袖子由程序画
sheet('close', close)
big, heads = busts.make(have); sheet('bust', {**big, **heads}); print('还缺画稿：', miss)
