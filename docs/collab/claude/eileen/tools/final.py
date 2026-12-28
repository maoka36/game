"""艾琳定稿造型图：PXFONT=字体 python final.py → ../艾琳定稿造型.png、../艾琳表情.png，单张在 ../art/
造型按游戏两倍的像素做（高 226），看得清服饰；art/stand.png 是游戏里的实际大小（高 113）"""
import sys,os,json,numpy as np; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; C=H+'../../'; sys.path.insert(0,C+'pixel/tools'); from px import shrink,cut
R=H+'../raw/'; A=H+'../art/'; os.makedirs(A,exist_ok=True); f=lambda n:ImageFont.truetype(os.environ['PXFONT'],n); BG,IN,GO,DIM,PN=(27,20,32),(255,241,207),(224,168,84),(190,170,170),(58,46,62)
op=lambda n:Image.open(R+n+'.png').convert('RGB')
def tidy(im):   # 头发边上残留的洋红点改成描边色
    a=np.array(im); r,g,b=[a[...,i].astype(int) for i in range(3)]; a[(a[...,3]>0)&(r-g>45)&(b-g>12)&(r>b+12)&(b>60)]=(38,22,34,255); return Image.fromarray(a)
up=lambda im,k:im.resize((im.width*k,im.height*k),0)
big={}
for n,h in (('three',226),('front',226),('side',226),('back',226)): big[n]=tidy(shrink(op(n),h,72)); big[n].save(A+n+'.png')
stand=tidy(shrink(op('three'),113,64)); stand.save(A+'stand.png')
# ── 造型 ──
W=1800; V=Image.new('RGB',(W,1900),BG); d=ImageDraw.Draw(V); d.text((40,28),'艾琳·白垒  定稿造型',font=f(60),fill=IN); d.text((40,104),'城卫圣盾骑士，守北门。白披风，磕了缺口的塔盾',font=f(24),fill=GO)
G=860; xs=(250,720,1130,1540)
for (n,t),x in zip((('three','带盾'),('front','正面'),('side','侧面'),('back','背面')),xs):
    im=up(big[n],3); V.paste(im,(x-im.width//2,G-im.height),im); d.text((x-36,G+14),t,font=f(36),fill=IN)
Y=960; d.text((40,Y),'服饰细节',font=f(36),fill=IN); B=json.load(open(H+'crops.json'))
for i,(n,x0,y0,s,t,u) in enumerate(B):
    q=op(n).crop((x0,y0,x0+s,y0+s)); a,m=cut(op(n)); z=np.array(q); mm=m[y0:y0+s,x0:x0+s]; z[~mm]=PN; e=z.astype(int); z[(e[...,0]-e[...,1]>45)&(e[...,2]-e[...,1]>12)&(e[...,0]>e[...,2]+12)&(e[...,2]>60)]=PN; q=Image.fromarray(z).resize((68,68),Image.BOX); X=40+i*290; V.paste(up(q,4),(X,Y+56)); d.text((X,Y+340),t,font=f(36),fill=IN); d.text((X,Y+386),u,font=f(24),fill=DIM)
Y2=1400; d.text((40,Y2),'游戏里的大小，和大家站在一起',font=f(36),fill=IN)
def old(sheet,n):
    J=json.load(open(C+sheet+'.json')); q=J[n]; im=Image.open(C+sheet+'.png').convert('RGBA').crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h'])); return im.crop(im.getbbox())
row=[(old('pixel/art/people',n+'_down'),t) for n,t in (('ryan','莱恩'),('ella','艾拉'))]+[(stand,'艾琳'),(old('pixel/art/people','bran_down'),'布兰'),(old('pixel/art/people','lea'),'莉雅'),(old('royal/play/art/folk','guard'),'公会卫兵')]
for i,(im,t) in enumerate(row): im=up(im,3); x=150+i*210; V.paste(im,(x-im.width//2,Y2+430-im.height),im); d.text((x-12*len(t),Y2+440),t,font=f(24),fill=GO if t=='艾琳' else IN)
d.text((1330,Y2),'配色',font=f(36),fill=IN)
for i,(c,t) in enumerate((('f4f2f6','披风白'),('24305c','深海蓝'),('c4c8d4','亮银'),('d9a83c','金边'),('8a5630','皮带棕'),('8a4fc4','眼睛紫'),('dcdce8','头发银白'),('4aa6dc','耳坠蓝'))): x,y=1330+(i%2)*220,Y2+64+(i//2)*96; d.rectangle((x,y,x+63,y+63),fill='#'+c); d.text((x+76,y+20),t,font=f(24),fill=DIM)
V.save(H+'../艾琳定稿造型.png',optimize=True)
# ── 表情 ──
E=(('calm','平常','站岗时就是这张脸'),('smile','认出你的炉印','难得的一点笑'),('happy','开心','关系很好以后才看得到'),('determined','有把握','开打之前'),('guard','戒备','有人靠近城门'),('angry','喝止','站住！'),('surprise','吃惊','没想到剑这么好'),('worry','担心','你要出城的时候'),('shy','不好意思','被当面夸了'),('pain','咬牙撑住','替人挡下重击'),('tired','松口气','换岗以后'))
P=128; K=3; V=Image.new('RGB',(40+4*(P*K+24)+16,130+3*(P*K+110)),BG); d=ImageDraw.Draw(V); d.text((40,28),'艾琳的表情',font=f(60),fill=IN)
al=np.concatenate([np.array(op('p_'+k).resize((P,P),Image.BOX)).reshape(-1,3) for k,_,_ in E]); 
from px import quant
for i,(k,t,u) in enumerate(E):
    a,m=cut(op('p_'+k)); a=a.copy(); a[~m]=0; w=np.array(Image.fromarray((m*255).astype('uint8')).resize((P,P),Image.BOX)).astype(float)/255; c=np.array(Image.fromarray(a).resize((P,P),Image.BOX)).astype('float32')/np.maximum(w,.01)[...,None]; o=np.zeros((P,P,4),'uint8'); g=w>.5
    b=np.array(Image.fromarray(c.clip(0,255).astype('uint8'))).astype('float32'); o[g,:3]=quant(b[g],72,None if i==0 else pal); 
    if i==0: pal=quant.pal
    o[g,3]=255; im=Image.fromarray(o); im.save(A+'face_'+k+'.png'); X,Y=40+(i%4)*(P*K+24),124+(i//4)*(P*K+110); d.rectangle((X,Y,X+P*K-1,Y+P*K-1),fill=PN); V.paste(up(im,K),(X,Y),up(im,K)); d.text((X,Y+P*K+8),t,font=f(36),fill=IN); d.text((X,Y+P*K+54),u,font=f(24),fill=DIM)
V.save(H+'../艾琳表情.png',optimize=True)
