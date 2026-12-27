import numpy as np,json,math
from PIL import Image,ImageDraw,ImageFilter
src=Image.open('out/a1_lea.png').convert('RGB'); a=np.array(src).astype('float32'); a0=a.copy()
# 旧刃区域：沿竖直方向用上下像素补回
top=lambda x:np.interp(x,[326,345,400,440,500,560,620,700,832],[868,872,905,925,948,966,980,1003,1034]); bot=lambda x:np.interp(x,[326,345,400,450,520,560,620,700,832],[975,985,1000,1024,1058,1066,1076,1090,1116])
rng=np.random.default_rng(1)
for x in range(326,832):
    y0,y1=int(top(x)),int(bot(x)); u=a0[y0-7:y0-2,x].mean(0); v=a0[y1+2:y1+7,x].mean(0); t=np.linspace(0,1,y1-y0)[:,None]; a[y0:y1,x]=u*(1-t)+v*t
    if x>604: # 草地要有纹理
        n=y1-y0; s=a0[y1+4:y1+4+n,x]; s=np.concatenate([s,s[::-1]]*4)[:n] if len(s) else a[y0:y1,x]; a[y0:y1,x]=s
im=Image.fromarray(a.clip(0,255).astype('uint8'))
sm=im.filter(ImageFilter.GaussianBlur(3)); m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([(326,870),(400,905),(500,948),(606,978),(606,1074),(520,1058),(400,1000),(326,975)],fill=255); im.paste(sm,(0,0),m.filter(ImageFilter.GaussianBlur(2)))
# 贴回握拳
A=(100,752,420,976); h=Image.open('out/A1.png').convert('RGB').resize((320,224),Image.LANCZOS); hm=Image.new('L',(320,224),0)
ImageDraw.Draw(hm).polygon([(x-100,y-752) for x,y in [(232,770),(312,770),(318,840),(352,874),(330,895),(318,930),(312,976),(200,976),(196,925),(204,890),(214,850)]],fill=255); im.paste(h,(100,752),hm.filter(ImageFilter.GaussianBlur(2)))
K=4; im=im.resize((im.width*K,im.height*K),Image.LANCZOS); d=ImageDraw.Draw(im); an=math.atan2(240,722); ux,uy=math.cos(an),math.sin(an)
P=lambda s,t:((297+ux*s-uy*t)*K,(907+uy*s+ux*t)*K)
def poly(p,c,o=None,w=2):
    d.polygon(p,fill=c)
    if o:d.line(p+[p[0]],fill=o,width=int(w*K),joint='curve')
ink=(48,52,84); L=700
poly([P(30,-17),P(L,-14),P(L,14),P(30,17)],(238,244,253),ink,1.8); poly([P(30,3),P(L,3),P(L,12.6),P(30,15.6)],(146,168,208)); poly([P(30,-3),P(L,-2.4),P(L,3),P(30,3)],(200,214,240)); d.line([P(30,3),P(L,3)],fill=(104,124,170),width=K)
for s,w in ((130,26),(166,7),(330,18),(470,30)): poly([P(s,-16),P(s+w,-16),P(s+w-18,2),P(s-18,2)],(255,255,255)); poly([P(s-20,4),P(s+w-20,4),P(s+w-32,14),P(s-32,14)],(196,212,240))
# 剑柄缠绳
g0,g1=-172,-92
poly([P(g0,-9),P(g1,-9.5),P(g1,9.5),P(g0,9)],(35,108,116),(16,36,54),1.8)
for s in range(g0,g1-4,11): poly([P(s,-9),P(s+6,-9),P(s+13,9),P(s+7,9)],(20,66,82)); d.line([P(s+6,-8),P(s+13,8)],fill=(112,196,196),width=K-1)
d.line([P(g0,-5.5),P(g1,-5.5)],fill=(150,220,216),width=3)
im.resize(src.size,Image.LANCZOS).save('g1.png'); im.save('g1x4.png')
def crop(n,b,w,h): im.crop([v*K for v in b]).resize((w,h),Image.LANCZOS).save(n)
def mask(n,b,w,h,p,bl):
    m=Image.new('L',(w,h),0); [ImageDraw.Draw(m).polygon([((x-b[0])*w/(b[2]-b[0]),(y-b[1])*h/(b[3]-b[1])) for x,y in q],fill=255) for q in p]; m.filter(ImageFilter.GaussianBlur(bl)).save(n)
B=(320,850,832,1130); crop('gB.png',B,1168,640); mask('mB.png',B,1168,640,[[(318,862),(420,890),(620,955),(832,1020),(832,1125),(600,1092),(380,1015),(318,985)]],14)
G=(96,800,272,944); crop('gG.png',G,896,736); mask('mG.png',G,896,736,[[(118,826),(232,866),(222,905),(112,868)]],10)
