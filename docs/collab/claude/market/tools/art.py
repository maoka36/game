"""市场的成品图：python art.py 灰模目录 [成稿目录]
成稿目录里有 st_*.png / mk_kit.png / mk_shop.png / mk_tavern.png 就用成稿，缺哪张哪张先用灰模。
出 ../play/art/：street.png（只有新画的部分，西边沿一条弯缝接老图）、props.png/json（可搬动的件）、两间屋子的底图与遮挡、cut.json"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); from px import quant
B=sys.argv[1]+'/'; SRC=(sys.argv[2] if len(sys.argv)>2 else '/none')+'/'; ART=H+'../play/art/'; M=json.load(open(H+'../market.json')); ids=json.load(open(B+'ids.json')); os.makedirs(ART,exist_ok=True)
rd=lambda p:np.array(Image.open(p).convert('RGB')).astype('float32'); lab=lambda a:cv2.cvtColor((a/255).clip(0,1).astype('float32'),cv2.COLOR_RGB2LAB); rgb=lambda a:cv2.cvtColor(a.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; bl=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def idm(n,w,h): a=np.array(Image.open(B+n+'_id.png').convert('RGB').resize((w,h),0)).astype(int); v=np.round(a[...,0]/3).astype(int)+80*np.round(a[...,1]/100).astype(int); v[a[...,2]<200]=0; return v
def pal(a,n=250): h,w=a.shape[:2]; return quant(a.clip(0,255).reshape(-1,3).astype('float32'),n).reshape(h,w,3).astype('uint8')
def half(a,w,h): a=cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA); return (a+(a-bl(a,.8))*.6).clip(0,255)
def seam(A,C,cost0=None):   # 两张同宽的重叠条 → 每行切在哪一列
    d=np.abs(lab(A)-lab(C)).sum(-1); dark=np.minimum(lab(A)[...,0],lab(C)[...,0]); c=bl(d,1.2)*(.35+dark/90)+.02; h,k=c.shape; c[:,:8]=c[:,-8:]=1e4
    if cost0 is not None: c+=cost0
    E=c.copy()
    for i in range(1,h): p=np.pad(E[i-1],2,constant_values=1e18); E[i]+=np.minimum.reduce([p[2:-2],p[1:-3]+.6,p[3:-1]+.6,p[:-4]+1.6,p[4:]+1.6])
    path=np.zeros(h,int); path[-1]=E[-1].argmin()
    for i in range(h-2,-1,-1): j=path[i+1]; l,r=max(0,j-2),min(k,j+3); path[i]=l+(E[i,l:r]+.6*np.abs(np.arange(l,r)-j)).argmin()
    return path
def glue(a,b,k):   # a 左 b 右，重叠 k
    A,C=a[:,-k:],b[:,:k]; df=bl(lab(A)-lab(C),36); full=np.zeros((b.shape[0],b.shape[1],3),'float32'); full[:,:k]=df; full[:,k:]=df[:,-1:]*np.exp(-np.arange(b.shape[1]-k)/110)[None,:,None]; b=rgb(lab(b)+full*.8); C=b[:,:k]; p=seam(A,C); al=bl((np.arange(k)[None,:]>p[:,None]).astype('float32'),.9)[...,None]; return np.concatenate([a[:,:-k],A*(1-al)+C*al,b[:,k:]],1)
# ── 街 ──
W,Hh=2048,1904; G=rd(B+'street_ink.png'); Z,Q=768,640; YS=(0,568,1136)
def tile(n,x,y):
    g=G[y:y+Z,x:x+Z]; p=SRC+n+'.png'
    if not os.path.exists(p): print('缺',n); return g.copy()
    t=np.array(Image.open(p).convert('RGB').resize((Z,Z))).astype('float32')
    if os.path.exists(SRC+n+'_copper.png'):   # 塔顶：第一稿的铜皮画对了，按灰模位置取回来
        m=(FI[y:y+Z,x:x+Z]==ids['tavern-turret']); m[466:]=False; m=bl(cv2.dilate(m.astype('uint8'),np.ones((5,5))).astype('float32'),1)[...,None]; c=rd(SRC+n+'_copper.png'); t=t*(1-m)+(c*(1.0,.93,.86))*m
    if n=='st_20':   # 这张只有左上的地面和斜墙画对了，串进来的邻图不要，退回灰模石板
        m=np.zeros((Z,Z),'float32'); m[:415,:690]=1; m[:125,585:]=0; m[165:275,665:]=0; m=bl(m,14)[...,None]*(m>0)[...,None]; L=lab(t); q=lab(g); L+=(bl(q,40)-bl(L,40))*np.array((.8,.8,.8)); t=rgb(L)*m+g*(1-m)
    if n=='st_21':   # 斜着下去的矮墙被画成了木头：保留明暗纹理，颜色换回灰模的石头
        m=(FI[y:y+Z,x:x+Z]==ids['mk-wall'])&(lab(g)[...,0]>62); m[:,300:]=False; m=cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_CLOSE,np.ones((5,5))); m=bl(m.astype('float32'),.8)[...,None]; L,q=lab(t),lab(g); r=L.copy(); r[...,0]=(L[...,0]-bl(L,16)[...,0])*.8+q[...,0]; r[...,1:]=q[...,1:]; t=t*(1-m)+rgb(r)*m
    L,q=lab(t),lab(g); d=bl(q,70)-bl(L,70); L[...,0]+=d[...,0]*.35; L[...,1:]+=d[...,1:]*.3; return rgb(L)
FI=idm('street',W,Hh); rows=[]
for j,y in enumerate(YS): r=tile(f'st_{j}0',0,y); r=glue(r,tile(f'st_{j}1',Q,y),Z-Q); rows.append(glue(r,tile(f'st_{j}2',Q*2,y),Z-Q))
T=rows[0]
for r in rows[1:]: k=Z-(YS[1]-YS[0]); T=glue(T.transpose(1,0,2),r.transpose(1,0,2),k).transpose(1,0,2)
w,h=W//2,Hh//2; S=half(T,w,h); I=idm('street',w,h)
if os.path.exists(SRC+'st_12.png') and os.path.exists(SRC+'st_10.png'):   # 能进的门都透暖光：酒馆门洞借面包房门里的那块光
    g=half(G,w,h); warm=lambda y0,y1,x0,x1:cv2.morphologyEx(((g[y0:y1,x0:x1,0]>170)&(g[y0:y1,x0:x1,1]>105)&(g[y0:y1,x0:x1,2]<130)).astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3))); m=warm(346,446,664,724); ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; m=m[y0:y1,x0:x1]; src=cv2.resize(S[446:506,232:250],(x1-x0,y1-y0),interpolation=cv2.INTER_LINEAR); al=bl(m.astype('float32'),.5)[...,None]; q=S[346+y0:346+y1,664+x0:664+x1]; q[:]=q*(1-al)+src*np.linspace(.93,1.02,y1-y0)[:,None,None]*al
old=np.array(Image.open(H+'../../royal/play/art/front5.png').convert('RGB')).astype('float32')[:h,2016-1760:]   # 老图最东 96 列
k=old.shape[1]; sky=I==0
def skies(a):   # 天空：老图的天是一条竖向渐变，照着接过去
    ref=np.array([np.median(old[y,-24:],0) if y<150 else 0*old[0,0] for y in range(h)]); y0=np.where(sky[:,-1])[0]; top=ref[:120]; f=np.array([np.interp(np.arange(h),np.arange(120),top[:,c]) for c in range(3)]).T; cl=lab(a)[...,0]; m=sky.astype('float32'); al=bl(cv2.erode(m,np.ones((3,3))),1)[...,None]; det=lab(a)-bl(lab(a)*m[...,None],30)/(bl(m,30)[...,None]+1e-3); base=lab(np.repeat(f[:,None],a.shape[1],1).astype('float32')); return a*(1-al)+rgb(base+det*.55)*al
# 左下还是灰模的石板：逐块给一点深浅和冷暖，和老街的石板一个手感
gy=half(G,w,h); GL=lab(gy)[...,0]; zone=((I==ids['lane-ground'])|(I==ids['mk-ground']))&(np.arange(h)[:,None]>560)&(np.arange(w)[None,:]<470); fl=bl(GL,3); st=((GL>fl-1.5)&zone).astype('uint8'); n_,lb=cv2.connectedComponents(cv2.erode(st,np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8')),connectivity=4); rng=np.random.default_rng(8); lb=cv2.dilate(lb.astype('float32'),np.ones((3,3))).astype(int)
dl=rng.normal(0,3.2,n_); db=rng.normal(0,2.2,n_); dl[0]=db[0]=0; L=lab(S); wz=bl(zone.astype('float32'),10)*zone*np.clip((np.arange(h)[:,None]-560)/90,0,1); L[...,0]+=(dl[lb]+rng.normal(0,1.1,(h,w))-(GL<fl-4)*3)*wz; L[...,2]+=db[lb]*wz; S=rgb(L.astype('float32'))
if any(os.path.exists(SRC+f'st_0{i}.png') for i in range(3)): S=skies(S)
if os.path.exists(SRC+'st_02.png'):   # 城墙垛口被画成了红瓦：明暗留着，颜色收回到石头
    m=bl(cv2.dilate((I==ids['gate']).astype('uint8'),np.ones((3,3))).astype('float32'),.8)[...,None]; L=lab(S); t=L.copy(); t[...,1:]=t[...,1:]*.18+np.median(L[I==ids['gate-tower']],0)[1:]*.82; t[...,0]+=np.clip((L[...,1]-6)*.7,0,12); m=m*(np.arange(h)[:,None]<205+(np.arange(w)[None,:]-864)*1.82)[...,None]; S=rgb(L*(1-m)+t*m)
df=bl(lab(old)-lab(S[:,:k]),14); F=np.zeros((h,w,3),'float32'); F[:,:k]=df; F[:,k:]=df[:,-1:]*np.exp(-np.arange(w-k)/170)[None,:,None]; SK=bl(sky.astype('float32'),1)[...,None]; fade=np.clip(1-np.arange(w)/k,0,1)[None,:,None]; F=F*(1-SK)+F*SK*fade*.6; S=rgb(lab(S)+F*.85)
p=seam(old,S[:,:k]); al=np.ones((h,w),bool); al[:,:k]=np.arange(k)[None,:]>p[:,None]
q=pal(S,254); o=np.dstack([q,al*255]).astype('uint8'); o[~al]=0
# 存成索引图，透明另占一格
u,inv=np.unique(o[al][:,:3],axis=0,return_inverse=True); idx=np.zeros((h,w),'uint8'); idx[al]=inv.reshape(-1)+1; im=Image.fromarray(idx,'P'); im.putpalette([0,0,0]+u.reshape(-1).tolist()); im.save(ART+'street.png',optimize=True,transparency=0); print('街',im.size,os.path.getsize(ART+'street.png')//1024,'KB')
# ── 可搬动的件 ──
AT=dict(fruit=(86,134),pots=(262,134),well=(72,318),lamp=(134,322),tree=(182,322),bench=(246,236),barrel=(230,330),crate=(278,336),sign=(314,300))
kp=SRC+'mk_kit.png'; a=np.array(Image.open(kp if os.path.exists(kp) else B+'kit_ink.png').convert('RGB').resize((704,704))).astype('float32'); KG=rd(B+'kit_ink.png'); KC=np.array(Image.open(B+'kit_color.png').convert('RGB').resize((704,704))).astype('float32')
for n,b in dict(fruit=(8,0,344,324),pots=(360,0,696,324),tree=(304,400,428,672)).items():   # 放大单画的三件贴回原位
    p=SRC+'mk_'+n+'.png'
    if os.path.exists(p): t=np.array(Image.open(p).convert('RGB').resize((b[2]-b[0],b[3]-b[1]),Image.LANCZOS)).astype('float32'); a[b[1]:b[3],b[0]:b[2]]=t
KI=np.array(Image.open(B+'kit_id.png').convert('RGB').resize((704,704),0)).astype(int); KV=np.round(KI[...,0]/3).astype(int)+80*np.round(KI[...,1]/100).astype(int); KV[KI[...,2]<200]=0; J={}; pcs={}
def tone(c,g,v,n):   # 单件是在洋红底上画的，颜色偏艳：往灰模的底色收一点；路牌的牌面直接用灰模的颜色
    w=v.astype('float32'); f=lambda t:bl(t*w[...,None],9)/(bl(w,9)[...,None]+1e-3); L,q=lab(c),lab(g); d=f(q)-f(L); L=L+d*np.array((.8,.7,.7) if n=='tree' else (.45,.5,.5)) if n!='sign' else np.dstack([L[...,0]*.45+q[...,0]*.55,q[...,1:]*.9+L[...,1:]*.1]); return rgb(L.astype('float32'))
for n,(ax,ay) in AT.items():
    m=KV==ids['p-'+n]; m=cv2.dilate(m.astype('uint8'),np.ones((5,5)))>0; mg=(a[...,0]>150)&(a[...,2]>85)&(a[...,1]<100)&(a[...,2]-a[...,1]>50); m&=~cv2.dilate((mg).astype('uint8'),np.ones((2,2))).astype(bool); al=cv2.resize(m.astype('float32'),(352,352),interpolation=cv2.INTER_AREA); c=cv2.resize(a*m[...,None],(352,352),interpolation=cv2.INTER_AREA)/np.maximum(al,1e-3)[...,None]; c=(c+(c-bl(c,.8))*.5).clip(0,255); v=al>.5
    if os.path.exists(kp): c=tone(c,cv2.resize(KG*m[...,None],(352,352),interpolation=cv2.INTER_AREA)/np.maximum(al,1e-3)[...,None],v,n)
    n_,lb,st,_=cv2.connectedComponentsWithStats(v.astype('uint8')); v&=np.isin(lb,[i for i in range(1,n_) if st[i,4]>14]); ys,xs=np.where(v); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; c=np.dstack([c,v*255])[y0:y1,x0:x1].copy(); vv=v[y0:y1,x0:x1]; c[~vv]=0; rim=vv&~(cv2.erode(np.pad(vv,1).astype('uint8'),np.ones((3,3)))[1:-1,1:-1]>0); dk=c[...,:3].mean(-1)>70; c[rim&dk,:3]=c[rim&dk,:3]*.35+np.array((38,22,34))*.65; pcs[n]=c.astype('uint8'); J[n]=dict(w=int(x1-x0),h=int(y1-y0),ax=int(ax-x0),ay=int(ay-y0))
if os.path.exists(H+'icons.py') and os.path.exists(kp): import icons; icons.sign(pcs["sign"],J["sign"],dict(bread=(15,-88),kettle=(13,-68),lamp=(-12,-43)))
x=y=rh=0
for n in sorted(pcs,key=lambda n:-J[n]['h']):
    q=J[n]
    if x+q['w']>420: x=0; y+=rh+1; rh=0
    q['x'],q['y']=x,y; x+=q['w']+1; rh=max(rh,q['h'])
Z_=np.zeros((y+rh,420,4),'uint8')
for n,q in J.items(): Z_[q['y']:q['y']+q['h'],q['x']:q['x']+q['w']]=pcs[n]; os.makedirs(H+'../kit',exist_ok=True); Image.fromarray(pcs[n]).save(H+f'../kit/{n}.png',optimize=True)
Image.fromarray(Z_).save(ART+'props.png',optimize=True); json.dump(J,open(ART+'props.json','w')); print('件',Z_.shape,os.path.getsize(ART+'props.png')//1024,'KB')
# ── 屋子 ──
SOOT=[(16,13,28),(34,28,50),(54,46,72),(78,70,98)]; cutmeta={}
def ramp(a,m,stops): L=lab(a)[...,0]; v=L[m]; p,q=np.percentile(v,4),np.percentile(v,96); t=np.clip((v-p)/(q-p+1e-3),0,1); k=np.linspace(0,1,len(stops)); c=np.array(stops,'float32'); a[m]=np.stack([np.interp(t,k,c[:,i]) for i in range(3)],-1)
for rid,(n,src) in {'bakery-front':('shop','mk_shop'),'kettle-tavern':('tavern','mk_tavern')}.items():
    r=M['rooms'][rid]; W,Hh=r['size']; p=SRC+src+'.png'; pt=os.path.exists(p); a=rd(p if pt else B+n+'_ink.png')
    if pt and n=='shop': m=np.zeros(a.shape[:2],'uint8'); z=a[536:584,260:410]; m[536:584,260:410]=cv2.dilate(((z.mean(-1)<46)&(np.arange(48)[:,None]<np.interp(np.arange(150),[0,150],[46,8]))).astype('uint8'),np.ones((3,3))); a=cv2.inpaint(a.astype('uint8'),m,4,cv2.INPAINT_TELEA).astype('float32')   # 门槛里多画的一道黑框
    if pt and n=='tavern':   # 炉膛里那块黄方块改成柴
        z=a[318:372,198:264]; m=cv2.morphologyEx(((z[...,0]>225)&(z[...,1]>195)).astype('uint8'),cv2.MORPH_CLOSE,np.ones((7,7))); m[:4]=0; y,x=np.mgrid[:54,:66]; u=(y+x*.16)%14; t=np.where((u<2)[...,None],(44,20,18),np.where((u<5)[...,None],(236,128,44),np.where((u<9)[...,None],(150,72,34),(96,44,28)))).astype('float32'); a[318:372,198:264]=np.where(m[...,None]>0,t,z)
    a=half(a,W,Hh); V=idm(n,W,Hh); shape=cv2.morphologyEx((V>0).astype('uint8'),cv2.MORPH_CLOSE,np.ones((5,5)))>0; pre=n[:2] if n=='shop' else 'tv'
    if pt: ramp(a,V==ids[pre+'-cut'],SOOT)
    q=pal(a); rim=shape&~(cv2.erode(shape.astype('uint8'),np.ones((3,3)))>0); q[rim]=(18,14,26); Image.fromarray(np.dstack([q,shape*255]).astype('uint8')).save(ART+rid+'.png',optimize=True); occ=[]; pc=[]
    for o in r['occluders']:
        m=np.isin(V,[ids[k] for k in o['ids']]); m=cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3)))>0; m=(cv2.dilate(m.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8'))>0)&shape; yy,xx=np.where(m); x0,x1,y0,y1=[int(v) for v in (xx.min(),xx.max()+1,yy.min(),yy.max()+1)]; c=np.dstack([q[y0:y1,x0:x1],m[y0:y1,x0:x1]*255]).astype('uint8'); c[c[...,3]==0]=0; occ.append(dict(key=o['key'],tall=o.get('tall',False),x=x0,y=y0,w=x1-x0,h=y1-y0,base=o['base'])); pc.append(c)
    AW=max(420,max(o['w'] for o in occ)); x=y=rh=0
    for o in sorted(occ,key=lambda t:-t['h']):
        if x+o['w']>AW: x=0; y+=rh+1; rh=0
        o['sx'],o['sy']=x,y; x+=o['w']+1; rh=max(rh,o['h'])
    A=np.zeros((y+rh,AW,4),'uint8')
    for o,c in zip(occ,pc): A[o['sy']:o['sy']+o['h'],o['sx']:o['sx']+o['w']]=c
    Image.fromarray(A).save(ART+rid+'-occ.png',optimize=True); cutmeta[rid]=occ; print(rid,len(occ),'件遮挡',[os.path.getsize(ART+rid+s)//1024 for s in ('.png','-occ.png')],'KB')
json.dump(cutmeta,open(ART+'cut.json','w'))
