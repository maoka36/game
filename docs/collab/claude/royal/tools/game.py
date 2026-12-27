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
def even(tags,side):   # 同一种铺地跨了几张图：大块色相拉到一个基调，明暗只留六成起伏
    global F
    g=(np.isin(M,[ids[k] for k in tags])|(M<0)&(Y+Y0>250))&side; L=cv2.cvtColor((F/255).clip(0,1).astype('float32'),cv2.COLOR_RGB2LAB); f=lambda z:cv2.GaussianBlur(L*g[...,None],(0,0),z)/(cv2.GaussianBlur(g.astype('float32'),(0,0),z)[...,None]+1e-3); a,b=f(14),f(70); m=L[g].mean(0); t=a.copy(); t[...,1:]=m[1:]+(a[...,1:]-b[...,1:])*.45+(b[...,1:]-m[1:])*.2; t[...,0]=a[...,0]+(m[0]-b[...,0])*.55; r=cv2.cvtColor((L+(t-a)).astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; w=cv2.GaussianBlur(g.astype('float32'),(0,0),.6)[...,None]; F=(F*(1-w)+r*w).astype('float32')
even(['ground'],E<690); even(['lane-ground','quay-ground'],(E>=690)|(M>=0))
st=im['street']; edge=st[540:572,60:560].reshape(-1,3).mean(0); gm=(M==ids['ground'])|(M<0)&(Y+Y0>250); near=F[(gm)&(Y+Y0>580)&(Y+Y0<640)&(X<560)].mean(0); dist=np.hypot(np.maximum(X-576,0),np.maximum(Y+Y0-576,0)); dist=np.where((X<576)&(Y+Y0<576),0,dist)
wk=cv2.GaussianBlur((gm&(E<690)).astype('float32'),(0,0),.7)*np.exp(-dist/95)*.75; F+=(edge-near)[None,None]*wk[...,None]   # 靠近铁匠街的石板，颜色慢慢往街上靠
SX,SY,SW,SH=0,490,640,200; ss=(slice(SY-Y0,SY-Y0+SH),slice(SX,SX+SW))   # 第五轮街角的底边和右下角：老石板接新石板
if '--seam' in sys.argv: Image.fromarray(F[ss].clip(0,255).astype('uint8')).resize((SW*2,SH*2),0).save(sys.argv[-1]); sys.exit()   # 导出接缝一带，送去重画
if os.path.exists(H+'raw/seam.png'):
    from finish_lite import load
    r=np.array(load(H+'raw/seam.png',(SW,SH),256)).astype('float32'); b=F[ss].copy(); low=cv2.GaussianBlur(b-r,(0,0),16); r=r+low; y,x=np.mgrid[SY:SY+SH,SX:SX+SW]
    band=np.where(x<576,np.abs(y-580),np.hypot(x-576,np.maximum(np.abs(y-548)-32,0))); wob=9*np.sin(x*.071)+6*np.sin(x*.19+y*.05); a=np.clip((44+wob-band)/16,0,1); a*=np.clip(np.minimum.reduce([SX+SW-1-x,y-SY,SY+SH-1-y])/14,0,1); own=np.isin(M[ss],[-1,99,ids['ground']]); a*=cv2.GaussianBlur(own.astype('float32'),(0,0),1.2); F[ss]=b*(1-a[...,None])+r*a[...,None]
def pal(a): h,w=a.shape[:2]; q=quant(a.clip(0,255).reshape(-1,3),254).reshape(h,w,3).astype('uint8'); return Image.fromarray(q).quantize(256,dither=0)   # 先按色差聚类，少量的暖色才不会被大片灰蓝吃掉
# 铁匠街右侧那栋房子到图边就断了：用一根转角木柱收口，压住两张图的接缝
px,py0,py1=570,30,424
for y in range(py0,py1):
    for k,c in enumerate(((22,16,24),(92,62,50),(112,78,60),(98,66,52),(84,56,46),(70,46,42),(54,36,38),(20,14,24))): v=1-.10*((y*7+k*3)%11==0)-.18*((y+90)%132<2); F[y-Y0,px+k]=np.array(c)*v*(.72 if y>300 else .86)
for y in range(py1-26,py1): F[y-Y0,px-2:px+10]=np.array((88,88,104) if y>py1-24 else (20,16,28))*(.8+.2*((y*5)%7>2)); F[y-Y0,px-2]=F[y-Y0,px+9]=(20,16,28)
F[py1-Y0,px-2:px+10]=(16,14,24)
q=Q['quay']; back=im['quay']
def save(a,p,parts):   # 每段各自 255 色，竖着切开存
    k=a.shape[1]//parts
    for i in range(parts): pal(a[:,i*k:(i+1)*k if i<parts-1 else a.shape[1]]).save(f'{ART}{p}{i}.png',optimize=True)
save(F,'front',6); pal(back).save(ART+'back.png',optimize=True)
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
