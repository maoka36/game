"""艾拉脸型比较：PXFONT=像素字体.ttf python pick.py 原图目录 输出.png
上排是画稿大头，中排是按进游戏的真实像素（整数放大），下排和现有人物同一比例站在一起"""
import sys,os,json; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; C=H+'../../'; sys.path[:0]=[C+'pixel/tools',H]; from px import shrink,cut
import numpy as np, looks
D,O=sys.argv[1]+'/',sys.argv[2]; f=lambda n:ImageFont.truetype(os.environ['PXFONT'],n); BG,IN,GO,DIM,PAD=(27,20,32),(255,241,207),(224,168,84),(190,170,170),(92,74,82)
def old(sheet,n): J=json.load(open(C+sheet+'.json')); q=J.get('frames',J)[n]; return Image.open(C+sheet+'.png').convert('RGBA').crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h']))
def rgba(im):
    a,m=cut(im); r,g,b=[a[...,i].astype(int) for i in range(3)]; a[(r-g>70)&(b-g>35)]=(70,26,30); return Image.fromarray(np.dstack([a,(m*255).astype('uint8')]))
L=looks.LOOKS; W=1560; V=Image.new('RGB',(W,1560),BG); d=ImageDraw.Draw(V); d.text((40,26),'艾拉：邻家姑娘',font=f(48),fill=IN)
row=[(old('pixel/art/people','ella_down'),'现在',GO)]
for i,(k,q) in enumerate(L.items()):
    src=Image.open(D+q['raw']+'.png').convert('RGB'); X=40+i*376; N=352; x0,y0,s=q['head']
    c=Image.new('RGB',(N,N),PAD); h=rgba(src).crop((x0,y0,x0+s,y0+s)).resize((N,N),Image.LANCZOS); c.paste(h,(0,0),h); V.paste(c,(X,100)); d.text((X,460),q['name'],font=f(36),fill=IN); d.text((X,504),q['note'],font=f(22),fill=DIM)
    im=looks.touch(shrink(src,q.get('H',107),64),q); row.append((im,q['name'][0],IN)); b=im.getbbox(); cx=q['px'][0]; g=im.crop((cx-22,q['px'][1],cx+22,q['px'][1]+44)).resize((N,N),0); c=Image.new('RGB',(N,N),PAD); c.paste(g,(0,0),g); V.paste(c,(X,548))
d.text((40,916),'游戏里的样子：上面是小人的脸放大，下面和大家站在一起',font=f(30),fill=IN)
row+=[(Image.open(C+'eileen/art/stand.png').convert('RGBA'),'艾琳',DIM),(old('pixel/art/people','lea'),'莉雅',DIM)]
k=4; Y=1480
for i,(im,n,col) in enumerate(row): b=im.getbbox(); im=im.crop(b).resize(((b[2]-b[0])*k,(b[3]-b[1])*k),0); cx=130+i*217; V.paste(im,(cx-im.width//2,Y-im.height),im); d.text((cx-18*len(n),Y+14),n,font=f(36),fill=col)
V.save(O,optimize=True)
