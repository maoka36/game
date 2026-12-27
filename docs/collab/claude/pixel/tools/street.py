"""街角：raw/street.png（可叠修补块）→ art/street.png；地面图 → street/threshold.png、corner.png。用法：python tools/street.py"""
import os,sys,numpy as np,cv2; from PIL import Image,ImageFilter
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from px import quant
D=os.path.dirname(os.path.abspath(__file__))+'/'; R=D+'raw/'
def down(im,size,n):
    a=np.array(im.resize(size,Image.BOX)).astype('float32'); b=cv2.GaussianBlur(a,(0,0),.8); return Image.fromarray(quant((a+(a-b)*.6).clip(0,255).reshape(-1,3),n).reshape(size[1],size[0],3))
def patch(im,name,x,y,keep):  # keep：修补块里要贴回去的矩形，边缘 12 像素渐变
    p=R+name+'.png'
    if not os.path.exists(p): return
    q=Image.open(p).convert('RGB'); m=Image.new('L',q.size,0); x0,y0,x1,y1=keep; m.paste(255,(x0,y0,x1,y1)); im.paste(q,(x,y),m.filter(ImageFilter.GaussianBlur(4)))
im=Image.open(R+'street.png').convert('RGB'); src=im.copy(); patch(im,'st_a',400,0,(74,112,146,238)); patch(im,'st_a',400,0,(158,-20,198,754))  # 烟囱去掉招牌；接缝
from PIL import ImageDraw
d=ImageDraw.Draw(im); O=(16,10,18)
def wood(x0,y0,x1,y1,c): # 竖木料：左亮右暗，几道木纹
    d.rectangle((x0,y0,x1,y1),fill=O); w=x1-x0-7
    for i in range(0,w,2): k=1.25-.65*i/w; d.rectangle((x0+4+i,y0,x0+5+i,y1),fill=tuple(int(v*k) for v in c))
    for i,y in enumerate(range(y0+10,y1-30,46)): d.rectangle((x0+6+(i*5)%max(2,w-4),y,x0+7+(i*5)%max(2,w-4),y+26),fill=tuple(int(v*.55) for v in c))
wood(566,0,588,350,(82,50,42)); wood(562,350,590,628,(78,54,46)); d.rectangle((558,344,594,360),fill=O); d.rectangle((562,348,590,354),fill=(120,80,58))
# 角柱落在石础上
d.rectangle((556,622,596,704),fill=O); d.rectangle((560,626,592,700),fill=(98,100,116)); d.rectangle((560,626,592,632),fill=(156,158,168)); d.rectangle((560,632,564,698),fill=(136,138,150)); d.rectangle((584,634,592,700),fill=(66,66,86)); d.rectangle((560,664,592,666),fill=O)
# 铁砧招牌：从原图取下，挂在角柱伸出的铁架上
sg=src.crop((480,150,542,216)); d.rectangle((590,384,664,390),fill=O); d.rectangle((590,386,660,387),fill=(120,122,140)); d.line((592,418,622,390),fill=O,width=5); d.rectangle((606,390,609,404),fill=O); d.rectangle((650,390,653,404),fill=O); im.paste(sg,(599,402))
# 底图左右两半的明暗在 x=576 处断开，按行量出两侧平均色差，摊到两边 150 像素里
a=np.array(im).astype('float32'); X=576; Y0=700; L=cv2.GaussianBlur(a[Y0:,X-46:X-4].mean(1),(1,121),0); Q=cv2.GaussianBlur(a[Y0:,X+4:X+46].mean(1),(1,121),0); r=(Q/np.maximum(L,1)).clip(.5,1.6); W=150
for i in range(-W,W):
    w=(1-abs(i)/W)**1.5/2; a[Y0:,X+i]*=(1+(r-1)*w) if i<0 else (1+(1/r-1)*w)
for y in range(Y0+6,a.shape[0]):  # 接缝那一条亮边用两侧的石面补上
    for i in range(-3,4): t=(i+3)/6; a[y,X+i]=a[y,X-4]*(1-t)+a[y,X+4]*t
im=Image.fromarray(a.clip(0,255).astype('uint8'))
if '--ref' in sys.argv: im.crop((384,640,768,1152)).save(sys.argv[-1]); sys.exit()   # 导出接缝一带，拿去重画石缝
patch(im,'st_s',384,640,(112,76,272,540)); a=np.array(im).astype('float32')
# 重画后两侧石缝对上了，中间多出一条竖线：沿两个石缝方向把线接过去，其余填两侧石面
XL,XR=(566,588); H=a.shape[0]; lum=a.mean(2); med=lambda x:np.stack([cv2.medianBlur(np.repeat(a[:,x-1:x+2,c].mean(1).astype('uint8')[:,None],3,1),31)[:,1] for c in range(3)],1).astype('float32'); CL,CR=med(XL-5),med(XR+5)
base={x:CL*(1-(x-XL)/(XR-XL))+CR*(x-XL)/(XR-XL) for x in range(XL,XR+1)}; dark=lambda x:cv2.erode(lum[:,x-1:x+2].min(1).astype('float32')[:,None],np.ones((3,1)))[:,0]
DL,DR=lum[:,XL-1],lum[:,XR+1]
for x in range(XL,XR+1):
    f=(x-XL+1)/(XR-XL+2)
    for y in range(Y0+4,H-1):
        v=base[x][y]; best=None
        for g in np.arange(-.7,.71,.1):
            if abs(g)<.3: continue
            yl,yr=int(round(y-g*(x-XL+1))),int(round(y+g*(XR+1-x)))
            if 0<=yl<H and 0<=yr<H and DL[yl]<48 and DR[yr]<48: best=a[yl,XL-1]*(1-f)+a[yr,XR+1]*f if best is None else np.minimum(best,a[yl,XL-1]*(1-f)+a[yr,XR+1]*f)
        a[y,x]=v if best is None else best
im=Image.fromarray(a.clip(0,255).astype('uint8')); o=down(im,(576,576),128); q=ImageDraw.Draw(o)
for L in ([(282,399),(295,408)],[(282,423),(295,432)],[(282,455),(295,462)],[(288,459),(295,456)],[(283,500),(295,509)],[(286,379),(295,384)],[(278,528),(301,517)],[(282,399),(295,394),(308,402)]): q.line(L,fill=(26,24,34),width=1)  # 剩下几处断头
o.quantize(256,method=Image.MEDIANCUT,dither=0).save(D+'../art/street.png',optimize=True)
# 两块地表：从成品街角的 (32,228)-(544,484) 裁出，沿墙脚线以外留透明，不含门、墙、木桶
GROUND=[(32,376),(62,364),(110,356),(144,356),(150,360),(206,340),(230,344),(262,344),(300,352),(330,338),(356,322),(378,304),(392,286),(408,268),(424,254),(440,242),(462,228),(474,228),(470,252),(482,284),(486,322),(512,352),(536,386),(544,394),(544,484),(32,484)]
z=np.zeros((576,576),'uint8'); cv2.fillPoly(z,[np.array(GROUND,'int32')],1); q=o.quantize(255,method=Image.MEDIANCUT,dither=0); g=((np.array(q).astype(int)+1)*z).astype('uint8')[228:484,32:544]; pal=[0,0,0]+q.getpalette()[:765]
for n,x in (('threshold',0),('corner',256)): t=Image.fromarray(g[:,x:x+256],'P'); t.putpalette(pal); t.save(D+f'../street/{n}.png',optimize=True,transparency=0)
print(os.path.getsize(D+'../art/street.png')//1024,'KB')
