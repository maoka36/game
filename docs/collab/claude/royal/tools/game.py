"""把各场景合成游戏底图：python game.py 灰模目录 [seam补画.png] → ../play/art/{front,back,occ}.png、scene.json
front = 平时看到的整片街区；back = 走到公会背后时盖上的河岸（公会剖到脚踝高）。"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); sys.path.insert(0,H+'../../pixel/tools')
import pave; from px import quant; from district import SCENES,P,FLOOR,BLOCK
O=H+'../'; ART=O+'play/art/'; os.makedirs(ART,exist_ok=True); B=sys.argv[1]+'/'; X0,Y0,W,HH=0,-352,2112,1152; ids=json.load(open(B+'ids.json'))
rd=lambda p:np.array(Image.open(p).convert('RGB')).astype('float32')
def idm(n):
    q=SCENES[n]; a=np.array(Image.open(B+n+'_id.png').convert('RGB').resize((q['w'],q['h']),0)).astype(int); v=np.round(a[...,0]/3).astype(int); v[a[...,2]<200]=0; return v
im={n:rd(O+f'scenes/{n}.png') for n in ('square','quay','bakery','east')}; im['street']=rd(H+'../../pixel/art/street.png'); I={n:idm(n) for n in ('square','quay','bakery','east')}
Q=SCENES; F=np.zeros((HH,W,3),'float32'); M=np.zeros((HH,W),int)-1; ys=np.arange(HH)+Y0
F[:]=np.stack([np.interp(ys,[-352,-60,110],v) for v in ((112,150,190),(170,208,228),(232,248,250))],-1)[:,None]
def put(n,ix=None):
    q=Q[n]; s=(slice(q['y']-Y0,q['y']-Y0+q['h']),slice(q['x'],q['x']+q['w'])); F[s]=im[n]; M[s]=I[n] if n in I else 99
for n in ('quay','bakery','east','street','square'): put(n)
# 没有画到的地面：按砖缝网格补石板；明暗从旁边已画好的石面延过去
Y,X=np.mgrid[0:HH,0:W].astype('float64'); E,N=pave.en(X+.5,Y+Y0+.5); empty=(M<0)&(Y+Y0>250); g=np.isin(M,[ids['ground']]); lane=np.isin(M,[ids['lane-ground']])
clean=lambda m,k:cv2.erode(m.astype('uint8'),np.ones((k,k)))>0
def tone(m,sig=70): w=m.astype('float32'); a,b=cv2.GaussianBlur(F*w[...,None],(0,0),sig),cv2.GaussianBlur(w,(0,0),sig); r=a/(b[...,None]+1e-4); mean=F[m].mean(0); k=np.clip(b*30,0,1)[...,None]; return r*k+mean*(1-k)
known=clean(g,7); lane_ok=clean(lane,5); slab=empty&(E<690); cob=empty&(E>=690)
F=pave.fill(F,X0,Y0,known,slab,'slab',tone(known)).astype('float32'); F=pave.fill(F,X0,Y0,lane_ok,cob,'cobble',tone(lane_ok)).astype('float32')
sx,sy,sn=320,300,512; ss=(slice(sy-Y0,sy-Y0+sn),slice(sx,sx+sn))
if '--seam' in sys.argv: Image.fromarray(F[ss].clip(0,255).astype('uint8')).resize((sn*2,sn*2),0).save(sys.argv[-1]); sys.exit()   # 导出接缝一带，送去重画
if os.path.exists(H+'raw/seam.png'):   # 重画块：只用在街角、广场、补铺三者的接缝附近
    from finish_lite import load
    r=np.array(load(H+'raw/seam.png',(sn,sn),256)).astype('float32'); b=F[ss].copy(); d=b-r; low=cv2.GaussianBlur(d,(0,0),18); r=r+low; a=np.zeros((sn,sn),'float32'); y,x=np.mgrid[0:sn,0:sn]; ax,ay=x+sx,y+sy
    band=np.minimum.reduce([np.where(ax<592,np.abs(ay-582),999),np.where(ay>520,np.abs(ax-578),999)]); a=np.clip((46-band)/22,0,1); a*=np.clip(np.minimum.reduce([x,sn-1-x,y,sn-1-y])/24,0,1); own=np.isin(M[ss],[-1,99,ids['ground']]); a*=cv2.GaussianBlur(own.astype('float32'),(0,0),1.5); F[ss]=b*(1-a[...,None])+r*a[...,None]
def pal(a,n=256): im8=Image.fromarray(a.clip(0,255).astype('uint8')); return im8.quantize(n,method=Image.MEDIANCUT,dither=0)
# 分块限色再合回整图，避免整张只剩 256 色
def limit(a,n):
    o=a.copy(); h,w=a.shape[:2]
    return quant(o.clip(0,255).reshape(-1,3),n).reshape(h,w,3)
q=Q['quay']; back=im['quay']
def save(a,p,parts):   # 每段各自 255 色，竖着切开存
    k=a.shape[1]//parts
    for i in range(parts): pal(a[:,i*k:(i+1)*k if i<parts-1 else a.shape[1]]).save(f'{ART}{p}{i}.png',optimize=True)
save(F,'front',4); pal(back).save(ART+'back.png',optimize=True)
# 遮挡件
L=lambda *q:[P(*a) for a in q]; occ=[]; atlas=[]
def cut(state,key,src,ox,oy,mask,base,split=None):
    m=mask.copy(); 
    if m.sum()<30: print('空',key); return
    yy,xx=np.where(m); x0,x1,y0,y1=xx.min(),xx.max()+1,yy.min(),yy.max()+1; a=np.dstack([src[y0:y1,x0:x1].clip(0,255),m[y0:y1,x0:x1]*255.]).astype('uint8'); a[a[...,3]==0]=0; occ.append(dict(key=key,state=state,x=int(x0+ox),y=int(y0+oy),w=int(x1-x0),h=int(y1-y0),base=base)); atlas.append(a)
def tag(m,*t): return np.isin(m,[ids[k] for k in t])
fr=lambda key,base,mask=None:cut('front',key,F,X0,Y0,tag(M,key) if mask is None else mask,base); bk=lambda key,base,mask=None:cut('back',key,back,q['x'],q['y'],tag(I['quay'],key) if mask is None else mask,base); bo=lambda key,base:cut('both',key,F,X0,Y0,tag(M,key),base)
fr('house-west',L((-430,-120),(-434,-254),(-348,-254))); fr('notice-board',L((-256,-168),(-172,-168))); fr('lamp-square',L((-270,-318),(-254,-318)))
left=X<900; fr('lion',L((-146,-214),(-120,-214)),tag(M,'lion')&left); fr('lion',L((120,-214),(146,-214)),tag(M,'lion')&~left); fr('fountain',L((30,-470),(194,-470))); fr('bench',L((168,-70),(236,-70)))
fr('arch',L((238,2),(338,2))); fr('house-east',L((338,70),(338,-46),(522,-46))); fr('lamp-trail',L((330,150),(350,150)))
bk('arch',L((238,2),(338,2))); qx=np.arange(q['w'])[None,:]+q['x']; low=tag(I['quay'],'cut','guild-wing','guild-center','guild-back','house-east','arch-room'); side=(E[q['y']-Y0:q['y']-Y0+q['h'],q['x']:q['x']+q['w']])
bk('guild-low',L((-238,62),(238,62)),low&(qx<P(288,30)[0])); bk('house-low',L((338,70),(520,70)),low&(qx>=P(288,30)[0])); lx=qx<1200; bk('lamp-quay',L((188,212),(204,212)),tag(I['quay'],'lamp-quay')&lx); bk('lamp-quay',L((578,212),(594,212)),tag(I['quay'],'lamp-quay')&~lx); bk('lamp-trail',L((330,150),(350,150)))
bo('guide-post',L((705,62),(786,62))); bo('lamp-guild',L((909,125),(1043,125)))
n,lab,st,_=cv2.connectedComponentsWithStats(tag(M,'yard').astype('uint8'))
for i in range(1,n):
    if st[i,4]>60: x,y,w,h=st[i,:4]; b=int(y+h+Y0-5); cut('both','yard',F,X0,Y0,lab==i,[[int(x),b],[int(x+w),b]])
AW=max(768,max(o["w"] for o in occ)); x=y=rowh=0
for o,a in sorted(zip(occ,atlas),key=lambda t:-t[0]['h']):
    if x+o['w']>AW: x=0; y+=rowh+1; rowh=0
    o['sx'],o['sy']=x,y; x+=o['w']+1; rowh=max(rowh,o['h'])
AT=np.zeros((y+rowh,AW,4),'uint8')
for o,a in zip(occ,atlas): AT[o['sy']:o['sy']+o['h'],o['sx']:o['sx']+o['w']]=a
Image.fromarray(AT).save(ART+'occ.png',optimize=True)
json.dump(dict(origin=[X0,Y0],size=[W,HH],back=[q['x'],q['y'],q['w'],q['h']],occ=occ),open(ART+'scene.json','w')); print(len(occ),'件遮挡',{f:os.path.getsize(ART+f)//1024 for f in os.listdir(ART)})

# 配角：kit/folk 里的单张站姿，拼成一张小图集；没有时先不出人
F2={}; fs=[(n,Image.open(O+f'kit/folk/{n}.png').convert('RGBA')) for n in ('guard','nora','clerk') if os.path.exists(O+f'kit/folk/{n}.png')]
if fs:
    A=Image.new('RGBA',(sum(i.width+2 for _,i in fs),max(i.height for _,i in fs))); x=0
    for n,i in fs:
        A.paste(i,(x,0)); a=np.array(i)[...,3]; h=i.height; foot=np.where(a[h-10:].max(0)>0)[0]; F2[n]=dict(x=x,y=0,w=i.width,h=h,ax=int((foot[0]+foot[-1])/2),ay=h-3,waist=int(h*.58),face=1); x+=i.width+2
    A.save(ART+'folk.png',optimize=True); json.dump(F2,open(ART+'folk.json','w')); print(F2)
