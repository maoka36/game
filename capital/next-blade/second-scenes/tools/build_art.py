"""出三张图集：cast（小人与小道具）、close（近景分层）、bust（半身像与对话小头像）。
python3 build_art.py <缝合像素字体 ttf>  缺哪张画稿就跳过哪一项，并列出来。"""
import sys
from PIL import Image
import hands, people, props
from common import SRC, key, panel, sheet, small
from ticket_big import lay
FONT = sys.argv[1]; miss = []
def have(n): ok = (SRC/f'{n}.png').exists(); ok or miss.append(n); return ok
cast = props.make(); cast.update(people.maeve())
if have('finn_lid'):
    for n in ('finn_lid', 'finn_grab', 'finn_ready', 'finn_carry'): cast[n] = (*people.body('finn_lid'), {'waist': 55, 'face': 1})
fist = cast.pop('fist')
sheet('cast', cast); close = {'fist': fist}
close['slip_big'] = (lambda t: (t[0], -t[1], -t[2]))(lay(FONT, [(72, 83.5), (198, 33.6), (270, 141.5), (130, 201)], 0))
close['hero_hand'] = hands.cutout('hands', hands.HERO); close['hero_thumb'] = hands.cutout('hands', hands.HERO_THUMB); close['hero_shade'] = hands.shade(close['hero_thumb'])
close['maeve_press'] = hands.cutout('hands', hands.MAEVE); close['maeve_thumb'] = hands.cutout('hands', hands.MAEVE_THUMB); close['maeve_shade'] = hands.shade(close['maeve_thumb'])
if have('table'): close['bg_table'] = (panel('table'), 0, 0)
sheet('close', close)
bust = {}
sheet('bust', bust or {'none': (Image.new('RGBA', (1, 1)), 0, 0)}); print('还缺画稿：', miss)
