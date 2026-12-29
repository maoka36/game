"""艾拉定稿造型图：PXFONT=字体 python final.py → ../艾拉定稿造型.png、../艾拉表情.png，单张在 ../art/
造型按游戏两倍的像素做（高 214），看得清服饰；art/stand.png 是游戏里的实际大小（高 107）"""
import sys,os,json,numpy as np; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; C=H+'../../'; sys.path[:0]=[C+'pixel/tools',H]; from px import shrink,cut,quant; from looks import touch
R=H+'../raw/final/'; A=H+'../art/'; os.makedirs(A,exist_ok=True); f=lambda n:ImageFont.truetype(os.environ['PXFONT'],n); BG,IN,GO,DIM,PN=(27,20,32),(255,241,207),(224,168,84),(190,170,170),(58,46,62)
op=lambda n:Image.open(R+n+'.png').convert('RGB'); up=lambda im,k:im.resize((im.width*k,im.height*k),0)
def tidy(im):   # 边上残留的洋红点改成描边色
    a=np.array(im); r,g,b=[a[...,i].astype(int) for i in range(3)]; a[(a[...,3]>0)&(r-g>45)&(b-g>12)&(b>60)]=(38,22,34,255); return Image.fromarray(a)
big={}
for n in ('three','front','side','back'): big[n]=tidy(shrink(op(n),214,72)); big[n].save(A+n+'.png')
stand=touch(tidy(shrink(op('three'),107,64)),dict(at=json.load(open(H+'at.json')),clip=True)); stand.save(A+'stand.png')
W=1800; V=Image.new('RGB',(W,1860),BG); d=ImageDraw.Draw(V); d.text((40,28),'艾拉  定稿造型',font=f(60),fill=IN); d.text((40,104),'王都铁匠街七号铺的掌柜，二十岁左右，街坊都认识她',font=f(24),fill=GO)
G=820
for (n,t),x in zip((('three','平常'),('front','正面'),('side','侧面'),('back','背面')),(250,720,1130,1540)):
    im=up(big[n],3); V.paste(im,(x-im.width//2,G-im.height),im); d.text((x-36,G+14),t,font=f(36),fill=IN)
Y=920; d.text((40,Y),'服饰细节',font=f(36),fill=IN)
for i,(n,x0,y0,s,t,u) in enumerate(json.load(open(H+'crops.json'))):
    q=op(n).crop((x0,y0,x0+s,y0+s)); a,m=cut(op(n)); z=np.array(q); z[~m[y0:y0+s,x0:x0+s]]=PN; e=z.astype(int); z[(e[...,0]-e[...,1]>45)&(e[...,2]-e[...,1]>12)&(e[...,2]>60)]=PN; q=Image.fromarray(z).resize((68,68),Image.BOX); X=40+i*290; V.paste(up(q,4),(X,Y+56)); d.text((X,Y+340),t,font=f(36),fill=IN); d.text((X,Y+386),u,font=f(24),fill=DIM)
Y2=1360; d.text((40,Y2),'游戏里的大小，和大家站在一起',font=f(36),fill=IN)
def old(sheet,n):
    J=json.load(open(C+sheet+'.json')); q=J[n]; im=Image.open(C+sheet+'.png').convert('RGBA').crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h'])); return im.crop(im.getbbox())
row=[(old('pixel/art/people','ella_down'),'以前的艾拉'),(stand,'艾拉'),(old('pixel/art/people','ryan_down'),'莱恩'),(Image.open(C+'eileen/art/stand.png').convert('RGBA'),'艾琳'),(old('pixel/art/people','lea'),'莉雅'),(old('pixel/art/people','bran_down'),'布兰')]
for i,(im,t) in enumerate(row): im=up(im,3); x=150+i*210; V.paste(im,(x-im.width//2,Y2+430-im.height),im); d.text((x-12*len(t),Y2+440),t,font=f(24),fill=GO if t=='艾拉' else IN)
d.text((1330,Y2),'配色',font=f(36),fill=IN)
for i,(c,t) in enumerate((('e8602c','铜红头发'),('f0a92e','琥珀眼睛'),('24b8a4','蝴蝶结青绿'),('1f7f78','背带裙青'),('fdf0da','奶油衬衫'),('b87a38','焦糖围裙'),('8a5a30','长靴皮棕'),('f2c84c','铁砧金'))): x,y=1330+(i%2)*230,Y2+64+(i//2)*96; d.rectangle((x,y,x+63,y+63),fill='#'+c); d.text((x+76,y+20),t,font=f(24),fill=DIM)
V.save(H+'../艾拉定稿造型.png',optimize=True)
E_=(('calm','平常','看铺子的时候'),('smile','招呼客人','有人进门'),('happy','开心','客人喜欢她的剑'),('proud','得意','今天这把打得好'),('focus','专注','打铁、看剑'),('surprise','吃惊','剑比想象中还好'),('worry','担心','你要出城的时候'),('shy','不好意思','被当面夸了'),('pout','生气','有人把价压太低'),('sad','委屈','剑做坏了'),('tired','松口气','忙完一天'))
P=128; K=3; V=Image.new('RGB',(40+4*(P*K+24)+16,130+3*(P*K+110)),BG); d=ImageDraw.Draw(V); d.text((40,28),'艾拉的表情',font=f(60),fill=IN)
for i,(k,t,u) in enumerate(E_):
    if not os.path.exists(R+'p_'+k+'.png'): continue
    a,m=cut(op('p_'+k)); a=a.copy(); a[~m]=0; w=np.array(Image.fromarray((m*255).astype('uint8')).resize((P,P),Image.BOX)).astype(float)/255; c=np.array(Image.fromarray(a).resize((P,P),Image.BOX)).astype('float32')/np.maximum(w,.01)[...,None]; o=np.zeros((P,P,4),'uint8'); g=w>.5
    o[g,:3]=quant(c.clip(0,255)[g].astype('float32'),72,None if i==0 else pal)
    if i==0: pal=quant.pal
    o[g,3]=255; im=tidy(Image.fromarray(o)); im.save(A+'face_'+k+'.png'); X,Y=40+(i%4)*(P*K+24),124+(i//4)*(P*K+110); d.rectangle((X,Y,X+P*K-1,Y+P*K-1),fill=PN); V.paste(up(im,K),(X,Y),up(im,K)); d.text((X,Y+P*K+8),t,font=f(36),fill=IN); d.text((X,Y+P*K+54),u,font=f(24),fill=DIM)
V.save(H+'../艾拉表情.png',optimize=True)
