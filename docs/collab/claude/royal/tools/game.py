"""把各场景合成游戏底图：python game.py 灰模目录 → ../play/art/{front,back,occ}.png、scene.json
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
def weave():   # 第五轮街角接新石板：不走图边的直线，沿老石板自己的砖缝找一条弯弯曲曲的分界
    import heapq
    x0,y0,w,h=0,424,576,152; old=F[y0-Y0:y0-Y0+h,:w].copy(); y,x=np.mgrid[y0:y0+h,0:w]; band=(y>=498)|(x>=508)&(y>=428); T=np.zeros(M.shape,bool); T[y0-Y0:y0-Y0+h,:w]=band
    gd=(M==ids['ground'])|(M<0)&(Y+Y0>250); src=clean((M==ids['ground'])|(M<0)&(Y+Y0>578),5)&(E<690)&(X<900); ci,cj,_,_=pave.cells(X+.5,Y+Y0+.5,'slab'); key=(ci-ci.min())*100000+cj-cj.min(); T|=np.isin(key,np.unique(key[T]))&gd   # 压在图边上的石板整块换，不留半块
    big=pave.fill(F,X0,Y0,src,T,'slab',tone(src,40),11).astype('float32'); new=big[y0-Y0:y0-Y0+h,:w]
    L=cv2.cvtColor((old/255).astype('float32'),cv2.COLOR_RGB2LAB)[...,0]; L=np.minimum(L-cv2.GaussianBlur(L,(0,0),9),0); c=np.where(band,.6+9*np.clip(1+L/7,0,1),1e6); c[:,:]+=np.where(band,.012*np.minimum(np.abs(y-540),30)*(x<500),0)   # 砖缝处便宜
    D=np.full((h,w),1e18); pr=np.zeros((h,w),int)-1; q=[]
    for yy in range(500-y0,574-y0): D[yy,0]=c[yy,0]; heapq.heappush(q,(D[yy,0],yy,0))
    end=(430-y0,574)
    while q:
        d,a,b=heapq.heappop(q)
        if d>D[a,b]: continue
        if (a,b)==end: break
        for da,db,k in ((0,1,1),(1,0,1),(-1,0,1),(0,-1,1),(1,1,1.42),(1,-1,1.42),(-1,1,1.42),(-1,-1,1.42)):
            r,t=a+da,b+db
            if 0<=r<h and 0<=t<w and d+c[r,t]*k<D[r,t]: D[r,t]=d+c[r,t]*k; pr[r,t]=a*w+b; heapq.heappush(q,(D[r,t],r,t))
    wall=np.zeros((h,w),'uint8'); p=end[0]*w+end[1]
    while p>=0: a,b=divmod(p,w); wall[a,b]=1; p=pr[a,b]
    wall[end[0],574:]=1; n,lab=cv2.connectedComponents((1-wall).astype('uint8'),connectivity=4); below=lab==lab[h-1,w-1]
    k=cv2.dilate(wall,np.ones((25,25))).astype('float32'); near=lambda im,m:(cv2.GaussianBlur(im*m[...,None],(0,0),18)/(cv2.GaussianBlur(m,(0,0),18)[...,None]+1e-3)); full=F[y0-Y0:y0-Y0+h+130,:w+130].copy(); H2,W2=full.shape[:2]
    mo=np.zeros((H2,W2),'float32'); mo[:h,:w]=k*~below; mn=np.zeros((H2,W2),'float32'); mn[:h,:w]=k*below; comp=big[y0-Y0:y0-Y0+H2,:W2].copy(); comp[:h,:w]=np.where(below[...,None],new,old); df=near(full,mo)-near(comp,mn); wt=np.zeros((H2,W2),'float32'); wt[:h,:w]=wall; dist=cv2.distanceTransform((wt==0).astype('uint8'),cv2.DIST_L2,5); fad=np.exp(-dist/48)*np.clip(cv2.GaussianBlur(mo+mn,(0,0),18)*8,0,1)
    m=np.ones((H2,W2),bool); m[:h,:w]=below; gg=np.isin(M[y0-Y0:y0-Y0+H2,:W2],[-1,99,ids['ground']]); fad=fad*cv2.GaussianBlur((m&gg).astype('float32'),(0,0),.6); comp=comp+df*fad[...,None]
    wl=np.zeros((H2,W2),bool); wl[:h,:w]=wall>0; comp[wl]=comp[wl]*.55+np.array((22,20,30))*.45; F[y0-Y0:y0-Y0+H2,:W2]=comp
weave()
def unstep(a,g,x,r=70):   # 拼图边上残留的明暗台阶：两边各让一半，往外慢慢淡掉
    f=lambda c:(lambda m:(cv2.GaussianBlur((a[:,c]*g[:,c,None]).sum(1)[:,None,:],(1,121),sigmaX=.1,sigmaY=26).reshape(-1,3),cv2.GaussianBlur(m[:,None],(1,121),sigmaX=.1,sigmaY=26).reshape(-1)))(g[:,c].sum(1).astype('float32'))
    (l,wl),(q,wr)=f(slice(x-22,x)),f(slice(x,x+22)); ok=np.clip(np.minimum(wl,wr)/6,0,1)[:,None]; d=(q/(wr[:,None]+1e-3)-l/(wl[:,None]+1e-3)).clip(-26,26)*ok; k=np.arange(r); e=np.exp(-k/28)*(1-k/r); gs=cv2.GaussianBlur(g.astype('float32'),(0,0),.6)
    a[:,x:x+r]-=d[:,None]*.5*e[None,:min(r,a.shape[1]-x),None]*gs[:,x:x+r,None]; a[:,x-r:x]+=d[:,None]*.5*e[::-1][None,:,None]*gs[:,x-r:x,None]
F=F.astype('float32'); flat=np.isin(M,[-1,ids['ground'],ids['lane-ground'],ids['quay-ground']])&(Y+Y0>250)
for kind in (E<690,E>=690):   # 大石板和小卵石各算各的
    for x in (576,1248,1312,1536,1600,1632): unstep(F,flat&kind,x)
    Ft=F.transpose(1,0,2).copy(); [unstep(Ft,(flat&kind).T,y-Y0) for y in (448,704)]; F=Ft.transpose(1,0,2).copy()
def pal(a): h,w=a.shape[:2]; q=quant(a.clip(0,255).reshape(-1,3),254).reshape(h,w,3).astype('uint8'); return Image.fromarray(q).quantize(256,dither=0)   # 先按色差聚类，少量的暖色才不会被大片灰蓝吃掉
# 铁匠街右侧那栋房子到图边就断了：用一根转角木柱收口，压住两张图的接缝
px,py0,py1=570,30,424
for y in range(py0,py1):
    for k,c in enumerate(((22,16,24),(92,62,50),(112,78,60),(98,66,52),(84,56,46),(70,46,42),(54,36,38),(20,14,24))): v=1-.10*((y*7+k*3)%11==0)-.18*((y+90)%132<2); F[y-Y0,px+k]=np.array(c)*v*(.72 if y>300 else .86)
for y in range(py1-26,py1): F[y-Y0,px-2:px+10]=np.array((88,88,104) if y>py1-24 else (20,16,28))*(.8+.2*((y*5)%7>2)); F[y-Y0,px-2]=F[y-Y0,px+9]=(20,16,28)
F[py1-Y0,px-2:px+10]=(16,14,24)
q=Q['quay']; sl=(slice(q['y']-Y0,q['y']-Y0+q['h']),slice(q['x'],q['x']+q['w'])); iq=I['quay']; same=(M[sl]==iq)&(iq!=ids['house-east']); land=np.isin(iq,[ids[k] for k in ('ground','quay-ground','lane-ground','gutter','quay-gutter')]); core=clean(same,9)|clean(same,5)&land   # 两面都看得见的东西用同一批像素，换面时一个点都不动
k=(same&land).astype('float32'); bl=lambda z:cv2.GaussianBlur(z,(0,0),22); df=bl((F[sl]-im['quay'])*k[...,None])/(bl(k)[...,None]+1e-3)*np.clip(bl(k)*4,0,1)[...,None]; back=im['quay']+df*(land&~core)[...,None]; w=cv2.GaussianBlur(core.astype('float32'),(0,0),.5)[...,None]*core[...,None]; back=back*(1-w)+F[sl]*w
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
