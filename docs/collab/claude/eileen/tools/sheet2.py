"""艾琳第二批脸型：PXFONT=像素字体.ttf python sheet.py 原图目录 输出.png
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
HH=int(os.environ.get('HH','113')); N4=(('A','一：高马尾'),('B','二：短发'),('C','三：长发'),('D','四：侧辫')); new={k:shrink(Image.open(D+'f'+k+'.png'),HH+(6 if k=='A' else 0),64) for k,_ in N4}
# 缩小后眉毛和嘴会糊掉，按像素补回来。坐标是 44×44 大头框里的
SK=(254,238,214); BR=(66,60,92); MO=(196,104,102)
FIX={'A':dict(o=4,clean=((8,19,12,21),(17,19,23,21)),brow=((8,18),(9,19),(10,19),(11,20),(12,20),(18,20),(19,20),(20,19),(21,19),(22,18),(23,18)),mouth=((14,32),(15,32),(16,32),(17,31)),wipe=()),
'B':dict(o=0,clean=((6,18,10,19),(15,17,21,19)),brow=((6,17),(7,18),(8,18),(9,19),(10,19),(16,19),(17,18),(18,18),(19,17),(20,17),(21,16)),mouth=((13,31),(14,31),(15,31),(16,30)),wipe=((14,30),)),
'C':dict(o=0,clean=((8,18,10,18),(16,17,21,18)),brow=((7,16),(8,17),(9,17),(10,18),(11,18),(16,18),(17,17),(18,17),(19,16),(20,16),(21,15)),mouth=((13,30),(14,30),(15,30)),wipe=()),
'D':dict(o=0,clean=((5,18,9,19),(15,17,20,19)),brow=((5,17),(6,17),(7,18),(8,18),(9,19),(15,19),(16,18),(17,18),(18,17),(19,17),(20,16)),mouth=((11,31),(12,31),(13,31),(14,30)),wipe=((10,30),(14,30)))}
def center(im,oy):
    p=im.load(); xs=[x for x in range(im.width) for y in range(18+oy,36+oy) if p[x,y][3] and p[x,y][0]>225 and 150<p[x,y][1]<225 and p[x,y][0]-p[x,y][2]>25]; return int(sum(xs)/len(xs))+4
CX={}
for q,F in FIX.items():
    im=new[q]=new[q].copy(); oy=F['o']; CX[q]=center(im,oy); ox=CX[q]-22; p=im.load(); br=BR if q!='D' else (112,82,62)
    st=lambda x,y,c: p.__setitem__((x+ox,y+oy),(*c,255))
    for y in range(24,30):   # 腮红压淡
        for x in range(5,25):
            r,g_,b,a=p[x+ox,y+oy]
            if a and r>240 and 180<g_<212: st(x,y,(254,224,198))
    for x0,y0,x1,y1 in F['clean']:
        for y in range(y0,y1+1):
            for x in range(x0,x1+1): st(x,y,SK)
    for x,y in F['wipe']: st(x,y,SK)
    for x,y in F['brow']: st(x,y,br)
    for x,y in F['mouth']: st(x,y,MO)
    for y in range(int(im.height*.74),int(im.height*.9)):   # 裙摆和靴子之间穿深色长袜
        for x in range(im.width):
            r,g_,b,a=p[x,y]
            if a and r>190 and r-b>12 and g_>120 and not (g_-b>70): p[x,y]=(40,44,84,255)
W=1560; V=Image.new('RGB',(W,1300),BG); d=ImageDraw.Draw(V); d.text((40,28),'艾琳：白净、好看、飒爽',font=f(48),fill=IN); K=8; N=44*K
for i,(k,t) in enumerate(N4):
    im=new[k]; oy=FIX[k]['o']; cx=CX[k]; a=im.crop((cx-22,oy,cx+22,44+oy)).resize((N,N),0); c=Image.new('RGB',(N,N),(92,74,82)); c.paste(a,(0,0),a); X=40+i*376; V.paste(c,(X,110)); d.text((X,110+N+8),t,font=f(36),fill=IN)
Y=1080; k=4; d.text((40,550),'和现在的人站在一起',font=f(36),fill=IN)
row=[(old('pixel/art/people','ella_down')[0],'艾拉'),(her(),'现在')]+[(new[q],t[0]) for q,t in N4]
for i,(im,n) in enumerate(row): b=im.getbbox(); im=im.crop(b).resize(((b[2]-b[0])*k,(b[3]-b[1])*k),0); cx=165+i*246; V.paste(im,(cx-im.width//2,Y-im.height),im); d.text((cx-18*len(n),Y+14),n,font=f(36),fill=GO if n=='现在' else IN)
V.crop((0,0,W,Y+80)).save(O,optimize=True)
