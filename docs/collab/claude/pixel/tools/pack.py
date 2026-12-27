"""像素资产打包：原图(k/*.png) → art/shop.png、people.png/json、card-*.png。用法：python tools/pack.py 原图目录"""
import sys,os,json; from PIL import Image; import numpy as np, cv2
sys.path.insert(0,os.path.dirname(__file__)); from px import cut,shrink,quant
K=sys.argv[1]+'/'; A=os.path.join(os.path.dirname(__file__),'../art/'); has=lambda n:os.path.exists(K+n+'.png'); op=lambda n:Image.open(K+n+'.png').convert('RGB')
def down(im,size,n):
    a=np.array(im.resize(size,Image.BOX)).astype('float32'); b=cv2.GaussianBlur(a,(0,0),.8); return quant((a+(a-b)*.6).clip(0,255).reshape(-1,3),n).reshape(size[1],size[0],3)
FR={}; LEA2=[(188,144,218,178),(244,142,276,176)]
def add(name,im,face=1,ax=None): FR[name]=(im,face,ax)
def feet(im): a=np.array(im)[...,3]>0; r=a[int(a.shape[0]*.86):].any(0).nonzero()[0]; return int((r[0]+r[-1])/2)
for n,h,face in (('ryan',108,-1),('ella',108,-1),('lea2',112,1),('bran',116,1),('finn',92,1),('finn_hit',92,1)):
    if has(n) or (n=='lea2' and has('lea')): add('lea' if n=='lea2' else n,shrink(op(n if has(n) else 'lea'),h,56),face)
# 莱恩行走：各帧与立姿共用同一比例，脚底对齐，横向按头肩中心对齐
if has('d0'):
    bb=lambda im:(lambda m:(lambda ys,xs:(xs.min(),ys.min(),xs.max()+1,ys.max()+1))(*np.where(m)))(cut(im)[1]); ref=bb(op('ref_r')); SC=108/(ref[3]-ref[1])
    def fr(n,ref2=None):
        im=op(n); b=bb(im); k=SC*1.07 if ref2 is None else ref2;
        f=shrink(im,round((b[3]-b[1])*k),56); a=np.array(f)
        if ref2 is None: c=a[...,3]>0; a[c,:3]=(a[c,:3]*np.array([1.10,1.10,1.16])).clip(0,255); f=Image.fromarray(a)  # 侧面原图偏暗，补亮
        t=(a[:int(a.shape[0]*.4),:,3]>0).any(0).nonzero()[0]; return f,int((t[0]+t[-1])/2)
    def legs(f,c): # 上身不变，腿左右互换
        a=np.array(f); y=int(a.shape[0]*.40); o=a.copy(); o[y:]=0; w=a.shape[1]
        for x in range(w):
            q=2*c-x
            if 0<=q<w: o[y:,x]=a[y:,q]
        return Image.fromarray(o)
    def far(f,front,split=None): # 远侧的腿压暗一档：front=True 压前（左）腿
        a=np.array(f); y=int(a.shape[0]*.74); m=a[...,3]>0; m[:y]=0; xs=m[y:].any(0).nonzero()[0]; c=int((xs[0]+xs[-1])/2) if split is None else split; m[:,c:]&=not front; m[:,:c]&=front; a[m,:3]=(a[m,:3]*np.array([.62,.60,.74])).astype('uint8'); return Image.fromarray(a)
    def passing(): # 上身取 s1，腿取并腿站立的 s1b，整体抬高 2 像素
        f,c=fr('s1'); g=shrink(op('s1b'),f.height,56); a,b=np.array(f),np.array(g); y=int(a.shape[0]*.775); H,W=a.shape[0]+2,a.shape[1]; o=np.zeros((H,W,4),'uint8'); o[:y]=a[:y]
        hip=lambda q,r:(lambda z:(z[0]+z[-1])/2)((q[r-3:r,:,3]>0).any(0).nonzero()[0]); body=(a[y-3:y,:,3]>0).any(0).nonzero()[0]; dx=int(round((body[0]+body[-1])/2-hip(b,y))); 
        for yy in range(y,H):
            for x in range(b.shape[1]):
                X=x+dx
                if 0<=X<W and b[yy-2,x,3]: o[yy,X]=b[yy-2,x]
        z=(o[y+9,:,3]>0).nonzero()[0]; t=o[y:y+9]; r,b2=t[...,0].astype(int),t[...,2].astype(int); X=np.arange(W); bad=(r>b2+18)|((X<z[0]-1)|(X>z[-1]))[None]; t[bad]=0  # 清掉另一张图带来的围裙角
        e=t[...,3]>0; t[e&~np.roll(e,1,1)]=(38,22,34,255); t[e&~np.roll(e,-1,1)]=(38,22,34,255)
        return Image.fromarray(o),c
    for n,k,front in (('s2','side0',True),('s0','side2',False)): f,c=fr(n); add('ryan_'+k,far(f,front),-1,c)
    f,c=passing() if has('s1b') else fr('s1'); add('ryan_side1',f,-1,c); add('ryan_side3',f,-1,c)
    for d,t in (('d','down'),('u','up')):
        h0=bb(op(d+'0')); k0=108/(h0[3]-h0[1]); f,c=fr(d+'0',k0); add('ryan_'+t,f,1,c); add(f'ryan_{t}1',f,1,c); add(f'ryan_{t}3',f,1,c); g,c=fr(d+'1',k0); add(f'ryan_{t}0',g,1,c); add(f'ryan_{t}2',legs(g,c),1,c)
# 眨眼：在成品像素上盖住眼睛，留一道睫毛线。坐标是原图里的眼眶
EYES={'ryan':('ryan',[(230,186,270,232),(310,188,352,230)]),'finn':('finn',[(238,186,274,240),(324,188,362,238)]),'bran':('bran',[(232,170,268,212),(300,170,340,212)]),'lea':('lea2',LEA2),'ryan_down':('d0',[(203,144,237,178),(267,144,303,178)])}
for n,(src,box) in EYES.items():
    if n not in FR or not has(src) or not box: continue
    f,face,ax=FR[n]; m=cut(op(src))[1]; ys,xs=np.where(m); k=(f.height-2)/(ys.max()+1-ys.min()); a=np.array(f)
    for x0,y0,x1,y1 in box:
        X0,X1=[int(round((v-xs.min())*k))+1 for v in (x0,x1)]; Y0,Y1=[int(round((v-ys.min())*k))+1 for v in (y0,y1)]; skin=np.percentile(a[Y1+1:Y1+3,X0:X1,:3].reshape(-1,3),80,axis=0); a[Y0:Y1,X0:X1,:3]=skin; L=Y0+int((Y1-Y0)*.62); a[L,X0:X1,:3]=(58,28,34); a[L-1,[X0,X1-1],:3]=(120,70,60)
    add(n+'_blink',Image.fromarray(a),face,ax)
x=y=rh=0; W=512; pos={}
for n,(im,face,ax) in FR.items():
    if x+im.width>W: x=0; y+=rh+1; rh=0
    pos[n]=(x,y); x+=im.width+1; rh=max(rh,im.height)
o=Image.new('RGBA',(W,y+rh)); M={}
for n,(im,face,ax) in FR.items(): o.paste(im,pos[n]); M[n]=dict(x=pos[n][0],y=pos[n][1],w=im.width,h=im.height,ax=feet(im) if ax is None else ax,ay=im.height-3,waist=round(im.height*.58),face=face)
a=np.array(o); c=a[...,3]>0; a[c,:3]=quant(a[c,:3].astype('float32'),200); Image.fromarray(a).save(A+'people.png',optimize=True); json.dump(M,open(A+'people.json','w'))
def pal(a,p): Image.fromarray(a).quantize(256,method=Image.MEDIANCUT,dither=0).save(p,optimize=True)
sh=op('shop') # 把换过工具的两块贴回去，边缘 12 像素渐变
for n,(x0,y0,x1,y1) in (('cA3',(236,60,604,444)),('cB2',(48,624,320,800))):
    if has(n): w,h=x1-x0,y1-y0; m=Image.new('L',(w,h),0); m.paste(255,(10,10,w-10,h-10)); from PIL import ImageFilter; sh.paste(op(n).resize((w,h),Image.LANCZOS),(x0,y0),m.filter(ImageFilter.GaussianBlur(4)))
pal(down(sh,(448,560),96),A+'shop.png')
if has('card_bg'): pal(down(op('card_bg'),(416,608),96),A+'card-bg.png')
if has('card_lea2'):
    im=op('card_lea2'); s,m=cut(im); v=s.astype(int); m&=~((v[...,0]>150)&(v[...,2]>85)&(v[...,1]<95)&(v[...,2]-v[...,1]>45)); a=down(im,(416,608),96); al=np.array(Image.fromarray(m.astype('uint8')*255).resize((416,608),Image.BOX))>140; Image.fromarray(np.dstack([a,al.astype('uint8')*255])).save(A+'card-lea.png',optimize=True)
print({f:os.path.getsize(A+f)//1024 for f in os.listdir(A)})
