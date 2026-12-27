"""像素资产打包：原图(k/*.png) → art/shop.png、people.png/json、card-*.png。用法：python tools/pack.py 原图目录"""
import sys,os,json; from PIL import Image; import numpy as np, cv2
sys.path.insert(0,os.path.dirname(__file__)); from px import cut,shrink,quant
K=sys.argv[1]+'/'; A=os.path.join(os.path.dirname(__file__),'../art/'); has=lambda n:os.path.exists(K+n+'.png'); op=lambda n:Image.open(K+n+'.png').convert('RGB')
def down(im,size,n):
    a=np.array(im.resize(size,Image.BOX)).astype('float32'); b=cv2.GaussianBlur(a,(0,0),.8); return quant((a+(a-b)*.6).clip(0,255).reshape(-1,3),n).reshape(size[1],size[0],3)
FR={}; LEA2=[(188,144,218,178),(244,142,276,176)]
def add(name,im,face=1,ax=None): FR[name]=(im,face,ax)
def feet(im): a=np.array(im)[...,3]>0; r=a[int(a.shape[0]*.86):].any(0).nonzero()[0]; return int((r[0]+r[-1])/2)
for n,h,face in (('ryan',108,-1),('ella',108,-1),('lea2',112,1),('bran',116,1),('finn',92,1)):
    if has(n) or (n=='lea2' and has('lea')): add('lea' if n=='lea2' else n,shrink(op(n if has(n) else 'lea'),h,56),face)
# 走路、打铁：由 rig.py 的分件骨架逐帧摆出来，零件坐标在 rigs.py。同一个人的所有帧共用一套颜色
import rig, rigs
STEPS=12; WALK=[('ryan','side','ryan_side'),('ryan','down','ryan_down'),('ryan','up','ryan_up'),('ella','side','ella_side'),('ella','down','ella_down'),('ella','up','ella_up'),('finn','side','finn_side'),('finn','down','finn_down'),('lea','side','lea_side'),('lea','up','lea_up'),('bran','side','bran_side'),('bran','down','bran_down'),('bran','up','bran_up')]
def bake(cel,pal,name):
    a=cel.done(pal); H,W=a.shape[:2]; ys,xs=np.where(a[...,3]>0); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; FR[name]=(Image.fromarray(a[y0:y1,x0:x1]),FACE.get(name.rstrip('0123456789').split('_')[-1],1),W//2-x0,H-rig.FOOT-y0)
FACE={'side':-1}; SETS={}
for who,d,fn in WALK:
    if not hasattr(rigs,fn) or who not in ('ryan','ella') and '--hero' in sys.argv: continue
    r=getattr(rigs,fn)(); go=(lambda p,**k:rig.side(r,p,**k)) if d=='side' else (lambda p,**k:rig.depth(r,p,d=='up',**k))
    SETS.setdefault(who,[]).append((who+'_'+d,go(0,still=True))); n=r.get('steps',STEPS)
    for i in range(n): SETS[who].append((f'{who}_{d}{i}',go(i/n)))
SETS.setdefault('finn',[]).extend((f'finn_hit{i}',c) for i,c in enumerate(rigs.finn_hit()))
for who,L in SETS.items():
    px_=np.concatenate([c.c[::5,::5][c.al[::5,::5]>0] for n,c in L]); quant(px_[::max(1,len(px_)//60000)],60); pal=quant.pal
    for n,c in L: bake(c,pal,n)
if 'ryan' in FR: # 四分之三站姿：走路时空着手，站着也别凭空多出一把锤子
    im=op('ref_r'); a=np.array(im); z=np.zeros(a.shape[:2],'uint8'); cv2.fillPoly(z,[np.array(rigs.RYAN_HAMMER,'int32')],1); a[z>0]=a[4,4]; Image.fromarray(a).save(K+'ref_r2.png'); FR['ryan']=(shrink(Image.fromarray(a),108,56),-1,None)
# 眨眼：在成品像素上盖住眼睛，留一道睫毛线。坐标是原图里的眼眶
EYES={'bran_down':('bran_d',[(212,118,244,150),(258,118,292,150)]),'finn_down':('finn_i',[(196,146,230,178),(268,146,304,178)]),'ryan':('ref_r2',[(188,147,216,180),(246,143,284,177)]),'finn':('finn',[(238,186,274,240),(324,188,362,238)]),'bran':('bran',[(232,170,268,212),(300,170,340,212)]),'lea':('lea2',LEA2),'ella_down':('ella_d2',[(196,146,232,184),(260,146,302,184)]),'ryan_down':('d0',[(203,144,237,178),(267,144,303,178)])}
for n,(src,box) in EYES.items():
    if n not in FR or not has(src) or not box: continue
    f,face,ax=FR[n][:3]; ay=FR[n][3] if len(FR[n])>3 else None; m=cut(op(src))[1]; ys,xs=np.where(m); k=(f.height-2)/(ys.max()+1-ys.min()); a=np.array(f)
    for x0,y0,x1,y1 in box:
        X0,X1=[int(round((v-xs.min())*k))+1 for v in (x0,x1)]; Y0,Y1=[int(round((v-ys.min())*k))+1 for v in (y0,y1)]; skin=np.percentile(a[Y1+1:Y1+3,X0:X1,:3].reshape(-1,3),80,axis=0); a[Y0:Y1,X0:X1,:3]=skin; L=Y0+int((Y1-Y0)*.62); a[L,X0:X1,:3]=(58,28,34); a[L-1,[X0,X1-1],:3]=(120,70,60)
    FR[n+'_blink']=(Image.fromarray(a),face,ax,ay)
x=y=rh=0; W=1024; pos={}; ORD=sorted(FR,key=lambda n:-FR[n][0].height)  # 按高度排，少留空
for n in ORD:
    im=FR[n][0]
    if x+im.width>W: x=0; y+=rh+1; rh=0
    pos[n]=(x,y); x+=im.width+1; rh=max(rh,im.height)
o=Image.new('RGBA',(W,y+rh)); M={}
for n,v in FR.items(): im,face,ax=v[:3]; o.paste(im,pos[n]); M[n]=dict(x=pos[n][0],y=pos[n][1],w=im.width,h=im.height,ax=feet(im) if ax is None else int(ax),ay=im.height-3 if len(v)<4 or v[3] is None else int(v[3]),waist=round(im.height*.58),face=face)
a=np.array(o); c=a[...,3]>0; rgb=a[c,:3].astype('float32'); quant(rgb[::max(1,len(rgb)//60000)],250); pal_=quant.pal; u,inv=np.unique(a[c,:3].reshape(-1,3),axis=0,return_inverse=True); q=quant(u.astype('float32'),0,pal_)  # 整张图集收进 250 色，存成索引图
idx=np.zeros(a.shape[:2],'uint8'); P8=pal_.clip(0,255).astype('uint8'); look={tuple(v):i+1 for i,v in reversed(list(enumerate(P8)))}; idx[c]=np.array([look[tuple(v)] for v in q],'uint8')[inv.reshape(-1)]
im=Image.fromarray(idx,'P'); im.putpalette([0,0,0]+P8.reshape(-1).tolist()); im.save(A+'people.png',optimize=True,transparency=0); json.dump(M,open(A+'people.json','w'),separators=(',',':'))
def pal(a,p): Image.fromarray(a).quantize(256,method=Image.MEDIANCUT,dither=0).save(p,optimize=True)
sh=op('shop') # 把换过工具的两块贴回去，边缘 12 像素渐变
for n,(x0,y0,x1,y1) in (('cA3',(236,60,604,444)),('cB2',(48,624,320,800))):
    if has(n): w,h=x1-x0,y1-y0; m=Image.new('L',(w,h),0); m.paste(255,(10,10,w-10,h-10)); from PIL import ImageFilter; sh.paste(op(n).resize((w,h),Image.LANCZOS),(x0,y0),m.filter(ImageFilter.GaussianBlur(4)))
pal(down(sh,(448,560),96),A+'shop.png')
if has('card_bg'): pal(down(op('card_bg'),(416,608),96),A+'card-bg.png')
if has('card_lea2'):
    im=op('card_lea2'); s,m=cut(im); v=s.astype(int); m&=~((v[...,0]>150)&(v[...,2]>85)&(v[...,1]<95)&(v[...,2]-v[...,1]>45)); a=down(im,(416,608),96); al=np.array(Image.fromarray(m.astype('uint8')*255).resize((416,608),Image.BOX))>140; Image.fromarray(np.dstack([a,al.astype('uint8')*255])).save(A+'card-lea.png',optimize=True)
print({f:os.path.getsize(A+f)//1024 for f in os.listdir(A)})
