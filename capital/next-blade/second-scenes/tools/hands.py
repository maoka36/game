"""接票近景的分层：桌面、手套（指头在纸后、拇指在纸前）、梅芙的手（压着 / 松开）。坐标都是整张画布 340×230，直接画在 (0,0) 再加位移。"""
import numpy as np, cv2
from PIL import Image
from common import SRC, small, poly
Z = 340/688; PADX, PADY = 48, 48
HERO = [(20,928),(60,880),(112,828),(125,805),(160,797),(165,780),(163,720),(168,680),(170,655),(186,640),(190,605),(208,598),(225,595),(240,578),(280,552),(320,522),(355,507),(378,506),(390,525),(402,560),(415,590),(436,625),(455,600),(480,572),(510,551),(535,547),(560,557),(575,580),(577,605),(566,631),(546,651),(521,679),(501,711),(495,740),(496,755),(510,778),(520,798),(484,802),(456,851),(426,886),(400,907),(386,928)]
HERO_THUMB = [(434,630),(455,600),(480,572),(510,551),(535,547),(560,557),(575,580),(577,605),(566,631),(546,651),(521,679),(501,711),(495,742),(486,742)]
MAEVE = [(1376,0),(1250,0),(1200,28),(1150,55),(1146,78),(1155,86),(1100,91),(1060,86),(1000,71),(970,71),(945,94),(900,129),(850,159),(838,178),(848,205),(872,230),(885,255),(898,282),(880,292),(856,318),(849,345),(858,365),(880,375),(910,371),(950,363),(962,358),(972,382),(990,387),(1003,374),(1025,372),(1045,368),(1052,345),(1045,320),(1060,311),(1120,315),(1170,311),(1210,291),(1238,258),(1265,281),(1295,293),(1330,273),(1376,241)]
MAEVE_THUMB = [(905,286),(880,292),(856,318),(849,345),(858,365),(880,375),(910,371),(950,363),(985,345),(990,300),(960,272)]
def cutout(name, pts, colours=34, div=2):
    a = np.array(Image.open(SRC/f'{name}.png').convert('RGB')); m = poly(a.shape, [(x/div, y/div) for x, y in pts]); a = cv2.copyMakeBorder(a, PADY, PADY, PADX, PADX, cv2.BORDER_REPLICATE); m = cv2.copyMakeBorder(m.astype('uint8'), PADY, PADY, PADX, PADX, cv2.BORDER_REPLICATE)
    h, w = m.shape; W, H = round(w*Z), round(h*Z); im = small(a, m, W, H, colours, .6, ring=False, erode=False); box = im.getbbox(); return im.crop(box), PADX*Z-box[0], PADY*Z-box[1]
def shade(c, dx=2, dy=3):
    im, ax, ay = c; a = np.array(im); o = np.zeros_like(a); o[a[..., 3] > 0] = (94, 44, 34, 74); return Image.fromarray(o), ax-dx, ay-dy
if __name__ == '__main__':
    import sys; from ticket_big import lay
    o = Image.new('RGBA', (340, 230), (120, 110, 130, 255)); t, x, y = lay(sys.argv[1], [(72, 83.5), (198, 33.6), (270, 141.5), (130, 201)], 0)
    L = [cutout('hands', HERO), cutout('hands', MAEVE), (t, -x, -y), shade(cutout('hands', HERO_THUMB)), shade(cutout('hands', MAEVE_THUMB)), cutout('hands', HERO_THUMB), cutout('hands', MAEVE_THUMB)]
    for im, ax, ay in L: q = Image.new('RGBA', o.size); q.paste(im, (round(-ax), round(-ay))); o.alpha_composite(q)
    o.resize((1360, 920), 0).save(sys.argv[2])
