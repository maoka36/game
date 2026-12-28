"""艾琳脸型参考图：PXFONT=像素字体.ttf python sheet.py 原图目录 输出.png
大头是把原图按进游戏的办法缩到真实像素后再整数放大；下排是和现有人物同一比例并排站"""
import sys,os,json; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; C=H+'../../'; sys.path.insert(0,C+'pixel/tools'); from px import shrink
D,O=sys.argv[1]+'/',sys.argv[2]; f=lambda n:ImageFont.truetype(os.environ['PXFONT'],n); BG,IN,GO,DIM=(27,20,32),(255,241,207),(224,168,84),(190,170,170)
def old(sheet,n):
    J=json.load(open(C+sheet+'.json')); q=J.get('frames',J)[n]; return Image.open(C+sheet+'.png').convert('RGBA').crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h'])),q['ay']
def her():
    c=Image.new('RGBA',(110,130))
    for n in ('look','down_arm'):
        J=json.load(open(C+'market/play/art/eileen.json'))['frames'][n]; c.alpha_composite(old('market/play/art/eileen',n)[0],(50-J['ax'],118-J['ay']))
    b=c.getbbox(); return c.crop(b)
HH=113; new={k:shrink(Image.open(D+k+'.png'),HH,56) for k in ('jia','yi','bing','jia_smile')}
W=1560; V=Image.new('RGB',(W,1500),BG); d=ImageDraw.Draw(V); d.text((40,28),'艾琳的脸：三种性格',font=f(48),fill=IN); d.text((40,92),'都改成了三头身，和其他人一样。白发、深肤色保留',font=f(24),fill=GO)
K=8; N=44*K
def head(im,X,Y,hx=None):
    a=im.crop((0,0,im.width,42)); b=a.getbbox(); cx=(b[0]+b[2])//2 if hx is None else hx; a=im.crop((cx-22,0,cx+22,44)).resize((N,N),0); c=Image.new('RGB',(N,N),(92,74,82)); c.paste(a,(0,0),a); V.paste(c,(X,Y))
o=her(); T=[(o,'现在的脸','头小脸窄，像另一个游戏',True),(new['jia'],'甲：守门人','半垂眼，稳，累了也不说',False),(new['yi'],'乙：骑士长','浓眉利眼，站着就有威严',False),(new['bing'],'丙：新骑士','圆眼睛，认真得有点呆',False)]
for i,(im,a,b,q) in enumerate(T): X=40+i*376; head(im,X,150); d.text((X,150+N+8),a,font=f(36),fill=GO if q else IN); d.text((X,150+N+54),b,font=f(24),fill=DIM)
Y=1180; d.text((40,620),'和现在的人站在一起',font=f(36),fill=IN); k=4
row=[(old('pixel/art/people','ella_down')[0],'艾拉'),(o,'现在'),(new['jia'],'甲'),(new['yi'],'乙'),(new['bing'],'丙'),(old('royal/play/art/folk','guard')[0],'公会卫兵')]
for i,(im,n) in enumerate(row): b=im.getbbox(); im=im.crop(b).resize(((b[2]-b[0])*k,(b[3]-b[1])*k),0); cx=165+i*246; V.paste(im,(cx-im.width//2,Y+30-im.height),im); d.text((cx-36,Y+44),n,font=f(36),fill=GO if n=='现在' else IN)
V.crop((0,0,W,Y+110)).save(O,optimize=True)
# 甲的平常脸和难得一笑
V=Image.new('RGB',(40*2+N*2+24,N+150),BG); d=ImageDraw.Draw(V)
for i,(k2,t) in enumerate((('jia','平常'),('jia_smile','认出你的炉印'))): head(new[k2],40+i*(N+24),40); d.text((40+i*(N+24),N+56),t,font=f(36),fill=IN)
V.save(O.replace('.png','-笑.png'),optimize=True)
