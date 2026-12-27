import numpy as np
from PIL import Image,ImageDraw,ImageFilter
im=Image.open('g1.png').convert('RGB')
def paste(n,b,poly,bl=3):
    w,h=b[2]-b[0],b[3]-b[1]; t=Image.open(n).convert('RGB').resize((w,h),Image.LANCZOS); m=Image.new('L',(w,h),0); ImageDraw.Draw(m).polygon([(x-b[0],y-b[1]) for x,y in poly],fill=255); im.paste(t,b[:2],m.filter(ImageFilter.GaussianBlur(bl)))
paste('out/B1.png',(320,850,832,1130),[(326,862),(420,885),(585,940),(700,975),(832,1010),(832,1125),(600,1100),(380,1022),(326,990)])
# 裙摆右缘：从 (589,955) 自然垂到 (605,1052)
K=4; big=im.resize((im.width*K,im.height*K),Image.LANCZOS); sh=im.transform(im.size,Image.AFFINE,(1,0,24,0,1,8)).resize(big.size,Image.LANCZOS); m=Image.new('L',big.size,0)
edge=[(588,950),(591,975),(596,1005),(602,1035),(606,1056)]
ImageDraw.Draw(m).polygon([(x*K,y*K) for x,y in edge+[(612,1056),(612,950)]],fill=255)
bl=Image.new('L',big.size,0) # 不动剑刃
import math; an=math.atan2(240,722); ux,uy=math.cos(an),math.sin(an); P=lambda s,t:((297+ux*s-uy*t)*K,(907+uy*s+ux*t)*K)
ImageDraw.Draw(bl).polygon([P(30,-18),P(700,-15),P(700,15),P(30,18)],fill=255); ma=np.array(m)*(np.array(bl)<128); big.paste(sh,(0,0),Image.fromarray(ma.astype('uint8')).filter(ImageFilter.GaussianBlur(2)))
l=Image.new('L',big.size,0); ImageDraw.Draw(l).line([(x*K,y*K) for x,y in edge],fill=210,width=5,joint='curve'); la=np.array(l)*(np.array(bl)<128); big.paste((52,44,66),(0,0),Image.fromarray(la.astype('uint8'))); im=big.resize(im.size,Image.LANCZOS)

# 裙摆阴影里的杂色条
d=Image.new('L',im.size,0); ImageDraw.Draw(d).polygon([(584,1018),(597,1021),(604,1050),(607,1066),(596,1066),(586,1044)],fill=255); im.paste(im.getpixel((574,1052)),(0,0),d.filter(ImageFilter.GaussianBlur(1.6)))
# 左手：先清掉旧手指，再接镜像手套
src=im.copy(); m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([(596,846),(650,846),(652,926),(594,926)],fill=255)
bg=src.crop((654,846,712,926)); q=im.copy(); q.paste(bg.transpose(Image.FLIP_LEFT_RIGHT),(594,846)); sk=np.array(src)
x=np.arange(im.width); e=lambda y:np.interp(y,[840,930],[589,590])
mm=np.array(m); 
for y in range(840,930): mm[y,:int(e(y))]=0
im.paste(q,(0,0),Image.fromarray(mm).filter(ImageFilter.GaussianBlur(1)))
F=Image.open('out/A1.png').convert('RGB'); fm=Image.new('L',F.size,0)
ImageDraw.Draw(fm).polygon([(497,205),(530,178),(620,165),(700,178),(727,207),(720,250),(692,318),(672,395),(650,470),(638,540),(626,598),(575,606),(530,590),(480,566),(430,538),(378,522),(368,505),(386,450),(412,385),(456,320),(488,255)],fill=255)
fm=fm.filter(ImageFilter.GaussianBlur(1.5)); f=np.array(F).astype('float32'); f=f*np.array([.62,.60,.72])+np.array([4,0,6]); f=Image.fromarray(f.clip(0,255).astype('uint8')); f.putalpha(fm)
f=f.crop((350,150,750,630)).transpose(Image.FLIP_LEFT_RIGHT); W=400; f=f.rotate(-7,Image.BICUBIC,expand=False,center=(135,30)); k=.6/3.6; k=.62/3.6
f=f.resize((int(400*k),int(480*k)),Image.LANCZOS); wx,wy=int(135*k),int(30*k); im.paste(f,(624-wx,838-wy),f)
im.save('lea.png'); im.crop((90,740,832,1130)).resize((1484,780),Image.LANCZOS).save('g.png')
