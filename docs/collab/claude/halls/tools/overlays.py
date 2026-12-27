"""可单独替换的小图：python overlays.py 原图目录 → ../play/art/overlays.png、overlays.json；散件另存 ../kit/
states：两种陈设的叠图（候补簿铅笔字、剑架上的交货凭据）；props：梅芙桌上会挪开的东西；cards：点开看时的特写"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); from px import cut,shrink,quant
K=sys.argv[1]+'/'; ART=H+'../play/art/'; KIT=H+'../kit/'; os.makedirs(KIT,exist_ok=True); C,S=np.cos(np.pi/10),np.sin(np.pi/10); has=lambda n:os.path.exists(K+n+'.png'); op=lambda n:Image.open(K+n+'.png').convert('RGB')
def P(o,h):   # 东北高 → 房间坐标
    return lambda e,n,y=0:(950+e*C-n*S-o[0],384-.5*(e*S+n*C)-h-y-o[1])
hall,lamp=P((576,-224),54),P((1632,-128),0); L=[]; OUT=dict(states={},cards={},props={})
def add(kind,key,im,**k): L.append((kind,key,np.array(im.convert('RGBA')),k))
# 候补簿：左页四行铅笔字，最后一行是刚写上去的，尾巴留一个空格子等以后上墨
pts=[hall(e,n,53) for e in (-4,17) for n in (238,266)]; x0,y0=int(min(p[0] for p in pts))-1,int(min(p[1] for p in pts))-1; w,h=int(max(p[0] for p in pts))-x0+2,int(max(p[1] for p in pts))-y0+2; a=np.zeros((h,w,4),'uint8'); rng=np.random.default_rng(7)
for r,n in enumerate((262,256,250,243)):
    for e in np.arange(-1.5,14 if r<3 else 9,1.0):
        if rng.random()<(.24 if r<3 else .12): continue
        x,y=hall(e,n,53); a[int(round(y))-y0,int(round(x))-x0]=(*((132,122,128) if r<3 else (62,54,74)),255)
for e,n in ((12,242),(14,242),(12,245),(14,245),(13,242),(13,245)): x,y=hall(e,n,53); a[int(round(y))-y0,int(round(x))-x0]=(150,96,60,255)
add('states','register-pencilled',Image.fromarray(a),x=x0,y=y0)
# 剑架：两张特写的差就是挂上去的三样东西，斜切到墙面角度
if has('rack_empty') and has('rack_full'):
    A,B=[np.array(op(n)).astype('float32') for n in ('rack_empty','rack_full')]; CF=json.load(open(H+'overlays.json')); rack=CF['rack']
    d=np.abs(cv2.GaussianBlur(A,(0,0),1.5)-cv2.GaussianBlur(B,(0,0),1.5)).max(-1); base=Image.new('RGBA',(400,300)); ax,ay=None,None; pcs=[]
    for it in rack['items']:
        bx=it['box']; m=(d[bx[1]:bx[3],bx[0]:bx[2]]>it.get('t',20)).astype('uint8'); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9))); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5))); cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE); z=np.zeros_like(m); c=max(cs,key=cv2.contourArea); cv2.drawContours(z,[c],-1,1,-1); k=it['h']/(bx[3]-bx[1]); W,Hh=max(2,round((bx[2]-bx[0])*k)),it['h']
        q=cv2.resize(B[bx[1]:bx[3],bx[0]:bx[2]]*z[...,None],(W,Hh),interpolation=cv2.INTER_AREA); al=cv2.resize(z.astype('float32'),(W,Hh),interpolation=cv2.INTER_AREA); q=q/np.maximum(al,1e-3)[...,None]; ex,ey=lamp(it['e'],344,it['y']); ox=int(round(ex-W/2)); 
        for i in range(W):
            sh=int(round(-(i-W/2)*.5*S/C)); 
            for j in range(Hh):
                if al[j,i]>.5: pcs.append((ox+i,int(round(ey))+j+sh,q[j,i]))
        im=np.dstack([B[bx[1]:bx[3],bx[0]:bx[2]],z*255]).astype('uint8'); Image.fromarray(im).save(KIT+'rack-'+it['name']+'.png',optimize=True)
    xs,ys=[p[0] for p in pcs],[p[1] for p in pcs]; x0,y0=min(xs)-1,min(ys)-1; a=np.zeros((max(ys)-y0+2,max(xs)-x0+2,4),'uint8'); col=quant(np.array([p[2] for p in pcs],'float32'),24)
    for (x,y,_),q in zip(pcs,col): a[y-y0,x-x0]=(*q,255)
    s=a[...,3]>0; r=(cv2.dilate(s.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8'))>0)&~s; a[r]=(38,22,34,255); add('states','rack-delivered',Image.fromarray(a),x=x0,y=y0)
# 桌上的小东西
if has('props'):
    CF=json.load(open(H+'overlays.json')); im=op('props'); arr,m=cut(im); n,l,st,_=cv2.connectedComponentsWithStats(cv2.dilate(m.astype('uint8'),np.ones((9,9)))); comp=sorted([i for i in range(1,n) if st[i,4]>900],key=lambda i:st[i,0]); OUT['props']['lamp-backroom']=[]
    for it in CF['props']:
        i=comp[it['i']]; x,y,w,h=st[i,:4]; q=np.array(im).copy(); q[l!=i]=(255,0,255) if False else arr[2,2]; s=shrink(Image.fromarray(q[max(0,y-4):y+h+4,max(0,x-4):x+w+4]),it['h'],20); px,py=lamp(it['e'],it['n'],37); s.save(KIT+'table-'+it['name']+'.png',optimize=True); add('props','lamp-backroom',s,x=int(round(px-s.width/2)),y=int(round(py-s.height+2)),dx=it.get('dx',0),dy=it.get('dy',0),name=it['name'])
for key,st_,n in (('register','plain','book_plain'),('register','pencilled','book_pencil'),('rack','empty','rack_empty'),('rack','delivered','rack_full')):
    if not has(n): print('缺',n); continue
    a=np.array(op(n).resize((240,180),Image.BOX)).astype('float32'); a=(a+(a-cv2.GaussianBlur(a,(0,0),.8))*.6).clip(0,255); q=quant(a.reshape(-1,3),96).reshape(180,240,3); f=np.zeros((188,248,3),'uint8'); f[:]=(38,22,34); f[1:-1,1:-1]=(201,138,60); f[2:-2,2:-2]=(255,220,140); f[3:-3,3:-3]=(38,22,34); f[4:-4,4:-4]=q; add('cards',key,Image.fromarray(f),state=st_)
x=y=rh=0; W=512; pos=[]
for i in sorted(range(len(L)),key=lambda i:-L[i][2].shape[0]):
    h,w=L[i][2].shape[:2]
    if x+w>W: x=0; y+=rh+1; rh=0
    pos.append((i,x,y)); x+=w+1; rh=max(rh,h)
A=np.zeros((y+rh,W,4),'uint8')
for i,x,y in sorted(pos):
    kind,key,im,k=L[i]; h,w=im.shape[:2]; A[y:y+h,x:x+w]=im; o=dict(sx=x,sy=y,w=w,h=h,**{a:b for a,b in k.items() if a!='state'})
    if kind=='states': OUT['states'][key]=o; Image.fromarray(im).save(KIT+key+'.png',optimize=True)
    elif kind=='props': OUT['props'][key].append(o)
    else: OUT['cards'].setdefault(key,{})[k['state']]=o
Image.fromarray(A).save(ART+'overlays.png',optimize=True); json.dump(OUT,open(ART+'overlays.json','w'),ensure_ascii=False); print({k:len(v) for k,v in OUT.items()},A.shape,os.path.getsize(ART+'overlays.png')//1024,'KB')
