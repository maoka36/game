"""底图 → 像素成品与分层。python finish.py 灰模目录 [raw目录]
raw/<场景>.png（2 倍）缩到 1 倍、限色；广场与河岸互相取用同一批像素，再按灰模的编号图拆层。"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); sys.path.insert(0,H+'../../pixel/tools'); from px import quant; from district import SCENES
B=sys.argv[1]+'/'; RAW=sys.argv[2]+'/' if len(sys.argv)>2 else H+'raw/'; O=H+'../'
ids=json.load(open(B+'ids.json')); name={v:k for k,v in ids.items()}
def down(im,size):
    a=np.array(im.convert('RGB').resize(size,Image.BOX)).astype('float32'); b=cv2.GaussianBlur(a,(0,0),.8); return (a+(a-b)*.6).clip(0,255)
def idmap(n,size): a=np.array(Image.open(B+n+'_id.png').convert('RGB').resize(size,Image.NEAREST)).astype(int); v=np.round(a[...,0]/3).astype(int); v[a[...,2]<200]=0; return v   # 0 = 天空
A,I={},{}
for n in ('square','quay','bakery','east'):
    if os.path.exists(RAW+n+'.png'): s=(SCENES[n]['w'],SCENES[n]['h']); A[n]=down(Image.open(RAW+n+'.png'),s); I[n]=idmap(n,s)
FAR={0}|{ids[k] for k in ids if k in ('river','bridge','far-bank','clock-tower','quay-ground','quay-wall','lamp-quay','lamp-trail','boat','quay-gutter')}
def soft(m,e=2): m=cv2.erode(m.astype('uint8'),np.ones((e*2+1,e*2+1)),borderValue=1).astype('float32'); return cv2.GaussianBlur(m,(0,0),1.2)[...,None]
VOID={n:np.repeat(cv2.dilate(((A[n].max(-1)<3).mean(1)>.9).astype('uint8')[:,None],np.ones((5,1)))>0,A[n].shape[1],1) for n in A}   # 顶上没画的部分
def skyline(n):   # 天空的真正范围：灰模轮廓外 10 像素内，若底图画的不是天色，就算建筑
    s=I[n]==0; a=A[n]; ref=np.stack([np.median(np.where((s&~VOID[n])[...,None],a,np.nan)[y],0) if (s&~VOID[n])[y].sum()>20 else np.full(3,np.nan) for y in range(a.shape[0])]); ok=~np.isnan(ref[:,0]);
    if not ok.any(): return s
    y=np.arange(len(ref)); ref=np.stack([np.interp(y,y[ok],ref[ok,c]) for c in range(3)],-1)[:,None]
    near=cv2.dilate((~s).astype('uint8'),np.ones((21,21)))>0; return s&~(near&(np.abs(a-ref).max(-1)>34)&(a.min(-1)<205))
def teal(n,hw): c=np.array(Image.open(B+n+'_color.png').convert('RGB').resize(hw[::-1],0)).astype(int); return (c[...,1]-c[...,0]>14)&(c[...,1]>c[...,0]*1.4)&(c[...,1]>c[...,2]*.75)
def grade(n,a):   # 石头收一点紫，旗和盾底回到藏蓝
    L=cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); g=I[n]; stone=np.isin(g,[v for k,v in ids.items() if k in STONE or (n=='quay' and k in ('house-east','lamp-trail'))]); m=cv2.GaussianBlur(stone.astype('float32'),(0,0),1); L[...,1]-=m*np.clip(L[...,1],0,20)*.45; L[...,2]+=m*4.5; L[...,0]*=1-m*.06
    b=cv2.GaussianBlur(np.isin(g,[ids['guild-banner'],ids['guild-crest']]).astype('float32'),(0,0),.7)*(L[...,2]<12); t=np.stack([np.clip((L[...,0]-14)*.52+8,7,52),9+0*L[...,0],-33+0*L[...,0]],-1); L=L*(1-b[...,None]*.8)+t.astype('float32')*b[...,None]*.8
    c=cv2.GaussianBlur((np.isin(g,[ids[k] for k in ('lamp-trail','lamp-guild','guide-post')])&teal(n,g.shape)).astype('float32'),(0,0),.6)*np.clip((6-L[...,2])/10,0,1)*np.clip((L[...,0]-22)/12,0,1); L[...,1]+=(-24-L[...,1])*c*.85; L[...,2]+=(-3-L[...,2])*c*.85   # 青绿铜帽：街灯公会的记号
    f=cv2.GaussianBlur((g==ids['ground']).astype('float32'),(0,0),.7); L[...,1]-=f*(L[...,1]-1)*.5; L[...,2]-=f*np.minimum(L[...,2]+3,0)*.5   # 石板的紫收一半，和铁匠街的灰接近
    if n in('bakery','east','square'): u=np.isin(g,[ids[k] for k in ('bakery','lamp-guild','house-lane','house-east','house-west','bakery-chimney','lane-river')])*np.clip((L[...,1]-1)/4,0,1)*np.clip((-4-L[...,2])/5,0,1); L[...,1]-=u*L[...,1]*.55; L[...,2]-=u*L[...,2]*.5   # 民居石基收紫
    h=cv2.GaussianBlur(((g==ids['house-west'])|(g==ids['house-east'])&(n=='east')).astype('float32'),(0,0),.7); y=np.clip((L[...,2]-14)/45,0,1); L[...,1]+=h*(3+y*np.where(n=='east',5,17)); L[...,2]-=h*y*14; L[...,0]-=h*np.clip(L[...,0]-55,0,40)*.2   # 民居的窗和墙从黄绿收回暖黄
    return cv2.cvtColor(L.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255
STONE=('ground','gutter','stairs','guild-center','guild-wing','guild-tower','arch','arch-room','quay-ground','quay-wall','bridge','lane-ground','fountain','cut','guild-back')
SKYL={n:skyline(n) for n in A}
for n in A: A[n]=grade(n,A[n])
def haze(n,a):   # 对岸罩一层空气蓝，退到后面去；钟塔少罩一点
    k=.30*(I[n]==ids['far-bank'])+.17*(I[n]==ids['clock-tower'])+.06*(I[n]==ids['bridge']); k=cv2.GaussianBlur(k.astype('float32'),(0,0),.6)[...,None]; glow=np.clip((a[...,:1]-a[...,2:]-60)/60,0,1); return a*(1-k*(1-glow*.6))+np.array([146,184,222.])*k*(1-glow*.6)
def river(n,a):   # 河水的大块颜色拉匀，只留波纹和倒影
    g=I[n]==ids['river']
    if g.sum()<500: return a
    w=cv2.GaussianBlur(g.astype('float32'),(0,0),14)[...,None]+1e-3; low=cv2.GaussianBlur(a*g[...,None],(0,0),14)/w; t=np.array([48,96,178.]); r=a+(t-low)*.65; m=cv2.GaussianBlur(g.astype('float32'),(0,0),.6)[...,None]; return (a*(1-m)+r*m).clip(0,255)
for n in A: A[n]=river(n,A[n].astype('float32')).astype('float32')
for n in ('quay','bakery'):
    if n in A: A[n]=haze(n,A[n].astype('float32')).astype('float32')
def lane(n,a):   # 小卵石地面：去掉脏斑，蓝压成冷灰，门窗的暖光留着
    import pave; q=SCENES[n]; g=np.isin(I[n],[ids[k] for k in ('lane-ground','quay-ground','lane-river','quay-wall')]); L=cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); w=cv2.GaussianBlur(g.astype('float32'),(0,0),22)+1e-3; low=cv2.GaussianBlur(L*g[...,None],(0,0),22)/w[...,None]; hi=L-low
    hi[...,1:]*=.4; hi[...,0]*=.92; low[...,0]=low[...,0]*.68+15; low[...,1]=low[...,1]*.36+1; low[...,2]=np.where(low[...,2]<-16,low[...,2]*.36-2,low[...,2]*.6+1.8); r=cv2.cvtColor((low+hi).astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; m=cv2.GaussianBlur(g.astype('float32'),(0,0),.7)[...,None]; return a*(1-m)+r*m
def slabs(n,a):   # 大石板对到广场那张的颜色
    g=I[n]==ids['ground']
    if n=='square' or 'square' not in A or g.sum()<500: return a
    s=cv2.cvtColor(A['square'].astype('float32')/255,cv2.COLOR_RGB2LAB)[I['square']==ids['ground']]; L=cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); t=L[g]; r=(L-t.mean(0))*np.minimum(1,s.std(0)/t.std(0))+s.mean(0); m=cv2.GaussianBlur(g.astype('float32'),(0,0),.7)[...,None]; return a*(1-m)+cv2.cvtColor(r.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255*m
def spots(n,a,tag,kind):   # 脏斑：整块石头换成附近干净的一块
    import pave; q=SCENES[n]; g=I[n]==ids[tag]
    if g.sum()<4000: return a
    L=cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); H,W=g.shape; Y,X=np.mgrid[0:H,0:W].astype(float); i,j,u,v=pave.cells(X+q['x']+.5,Y+q['y']+.5,kind); w,h=pave.KIND[kind]; key=((i-i.min())*10000+(j-j.min())); body=g&(u>2.5)&(v>2.5)&(u<w-1)&(v<h-1); _,k=np.unique(key,return_inverse=True); k=k.reshape(H,W); c=np.bincount(k[body],minlength=k.max()+1)+1e-6; me=np.stack([np.bincount(k[body],L[body][:,z],k.max()+1)/c for z in range(3)],-1)[k]; dev=np.abs(L-me); near=cv2.GaussianBlur(me*g[...,None],(0,0),26)/(cv2.GaussianBlur(g.astype('float32'),(0,0),26)[...,None]+1e-3)
    dirt=body&((dev[...,0]>17)|(dev[...,1:].max(-1)>13)|(np.abs(me-near)[...,1:].max(-1)>17)|(np.abs(me-near)[...,0]>15)); share=(np.bincount(k[dirt],minlength=k.max()+1)/c)[k]; bad=g&(share>.16); ok=g&(share<.04)&(c[k]>w*h*.5*.5); print(n,tag,'换掉',round(bad.sum()/g.sum(),2)); return pave.fill(a,q['x'],q['y'],ok,bad,kind,tone=near_rgb(a,ok))
def near_rgb(a,m):   # 近处没有干净石头，就往远处取
    f=lambda z:(cv2.GaussianBlur(a*m[...,None],(0,0),z),cv2.GaussianBlur(m.astype('float32'),(0,0),z)[...,None]); (p,w),(q,v)=f(26),f(90); far=q/(v+1e-6); return (p+far*.12)/(w+.12)
for n in A:
    if n=='square': continue
    A[n]=slabs(n,A[n])
    for tag in ('lane-ground','quay-ground'): A[n]=spots(n,A[n].astype('float32'),tag,'cobble').astype('float32')
    A[n]=lane(n,A[n])
if 'quay' in A:   # 剖面：深蓝底、细斜纹，靠墙边留一道亮线，一眼看出是切开的，不是窟窿
    m=I['quay']==ids['cut']; q=SCENES['quay']; yy,xx=np.mgrid[0:q['h'],0:q['w']]; c=np.zeros_like(A['quay'])+np.array([38,36,62.]); c[((xx+yy*2)%14)<2]=(52,50,82); inner=cv2.erode(m.astype('uint8'),np.ones((3,3)))>0; edge=(cv2.erode(m.astype('uint8'),np.ones((7,7)))==0)&inner; c[edge]=(104,98,130); A['quay']=np.where(inner[...,None],c,A['quay'])
CL=Image.open(H+'cloud.png'); CLOUDS=[(640,-190,1),(1010,-262,-1),(1240,-120,.7),(1480,-205,1),(1890,-110,-.8),(2010,-225,.6)]   # 街区坐标：左上角、缩放，负数为镜像
def sky(sc):
    q=SCENES[sc]; y=np.arange(q['h'])+q['y']; g=np.stack([np.interp(y,[-352,-60,110],v) for v in ((112,150,190),(170,208,228),(232,248,250))],-1); im=Image.fromarray(np.repeat(g[:,None],q['w'],1).astype('uint8')).convert('RGBA')
    for x,yy,k in CLOUDS:
        c=CL.resize((round(CL.width*abs(k)),round(CL.height*abs(k))),0); c=c.transpose(0) if k<0 else c; t=Image.new('RGBA',im.size); t.paste(c,(x-q['x'],yy-q['y'])); im.alpha_composite(t)
    return np.array(im.convert('RGB')).astype('float32')
for n in A:   # 天空统一重铺，深色描边留着
    m=SKYL[n].astype('float32'); L=cv2.cvtColor(A[n].astype('float32')/255,cv2.COLOR_RGB2LAB)[...,0]; m*=np.clip((L-45)/15,0,1); A[n]=A[n]*(1-m[...,None])+sky(n)*m[...,None]; A[n][VOID[n]]=sky(n)[VOID[n]]
SKYM={n:cv2.GaussianBlur((SKYL[n]).astype('float32'),(0,0),.5)[...,None] for n in A}
p=H+'masks/bakery-roofs.png'
if os.path.exists(p):   # 对岸新画的烟囱别被当成天空
    r=np.array(Image.open(p)).astype('float32')/255; k=SCENES['bakery']; big=np.zeros((2200,2700),'float32'); big[k['y']+800:k['y']+800+r.shape[0],k['x']:k['x']+r.shape[1]]=r
    for n in A: q=SCENES[n]; SKYM[n]=SKYM[n]*(1-big[q['y']+800:q['y']+800+q['h'],q['x']:q['x']+q['w'],None])
def resky():
    for n in A: d=np.clip((np.abs(A[n]-SK[n]).max(-1)-70)/40,0,1)[...,None]; k=SKYM[n]*(1-d); A[n]=A[n]*(1-k)+SK[n]*k
SK={n:sky(n) for n in A}
def align(dst,src,b,a,m,far=.7):   # 把 dst 的大块明暗色调对到 src；离重叠区越远，越只用平均差
    ref=np.zeros_like(dst); ref[b]=src[a]; k=np.zeros(dst.shape[:2],'float32'); k[b]=m; den=cv2.GaussianBlur(k,(0,0),30)+1e-3; d=(ref-dst)*k[...,None]; mean=d.sum((0,1))/max(k.sum(),1); low=cv2.GaussianBlur(d,(0,0),30)/den[...,None]; w=np.clip(den*2,0,1)[...,None]; return (dst+low*w+mean*far*(1-w)).clip(0,255)
if 'square' in A and 'quay' in A:   # 两张图重叠处：远景取河岸图，近处取广场图；两边写同一个结果，切换时一个像素都不动
    q,s=SCENES['quay'],SCENES['square']; x0,x1=q['x'],s['x']+s['w']; y0,y1=max(q['y'],s['y']),min(q['y']+q['h'],s['y']+s['h'])
    a=(slice(y0-s['y'],y1-s['y']),slice(x0-s['x'],x1-s['x'])); b=(slice(y0-q['y'],y1-q['y']),slice(0,x1-x0)); same=I['square'][a]==I['quay'][b]; far=np.isin(I['square'][a],list(FAR))
    A['quay']=align(A['quay'],A['square'],b,a,(same&~far&(I['square'][a]>0)).astype('float32'),.35); w=np.ones(x1-x0,'float32'); w[:48]=np.linspace(0,1,48); f=soft(same&far)*w[None,:,None]; mf=A['square'][a]*(1-f)+A['quay'][b]*f
    w=np.ones(x1-x0,'float32'); w[-32:]=np.linspace(1,0,32); g=soft(same&~far)*w[None,:,None]; mg=A['quay'][b]*(1-g)+A['square'][a]*g; A['square'][a]=np.where((same&far)[...,None],mf,A['square'][a]); A['quay'][b]=np.where((same&far)[...,None],A['quay'][b],np.where(same[...,None],mg,A['quay'][b]))
if 'quay' in A and 'bakery' in A:   # 64 像素重叠带渐变
    q,k=SCENES['quay'],SCENES['bakery']; w=q['x']+q['w']-k['x']; oy=k['y']-q['y']; hh=min(k['h'],q['h']-oy); a=(slice(oy,oy+hh),slice(q['w']-w,q['w'])); b=(slice(0,hh),slice(0,w)); A['bakery']=align(A['bakery'],A['quay'],b,a,(np.isin(I['bakery'][b],[ids[k] for k in ('river','far-bank','lane-river','lane-ground','ground')])&(I['quay'][a]>0)).astype('float32'),0); t=np.clip((np.linspace(0,1,w)[None,:,None]-.62)*3,0,1); mix=A['quay'][a]*(1-t)+A['bakery'][b]*t; A['quay'][a]=mix; A['bakery'][b]=mix
def blend_in(dst,src,own):   # dst 与 src 重叠处：own(标签相同)的地方取 src，边上 40 像素渐变
    d,q=SCENES[dst],SCENES[src]; x0,x1=max(d['x'],q['x']),min(d['x']+d['w'],q['x']+q['w']); y0,y1=max(d['y'],q['y']),min(d['y']+d['h'],q['y']+q['h']); a=(slice(y0-d['y'],y1-d['y']),slice(x0-d['x'],x1-d['x'])); b=(slice(y0-q['y'],y1-q['y']),slice(x0-q['x'],x1-q['x'])); same=(I[dst][a]==I[src][b])&own(I[src][b]); A[dst]=align(A[dst],A[src],a,b,(same&(I[src][b]>0)).astype('float32'),.5); yy,xx=np.mgrid[y0:y1,x0:x1]; e=np.minimum.reduce([xx-q['x'],q['x']+q['w']-1-xx,yy-q['y'],q['y']+q['h']-1-yy]).astype('float32'); m=soft(same)*np.clip(e/40,0,1)[...,None]; A[dst][a]=np.where(same[...,None],A[dst][a]*(1-m)+A[src][b]*m,A[dst][a])
if 'east' in A:   # 东侧补块：左边让给广场，远景和右边让给河岸、后巷
    if 'square' in A:
        blend_in('east','square',lambda g:g!=ids['house-east']); d,q=SCENES['east'],SCENES['square']; w=q['x']+q['w']-d['x']; y0=max(d['y'],q['y']); y1=min(d['y']+d['h'],q['y']+q['h']); a=(slice(y0-d['y'],y1-d['y']),slice(0,w)); b=(slice(y0-q['y'],y1-q['y']),slice(d['x']-q['x'],q['w']))   # 东边民居只认补块这一版
        h=I['square'][b]==ids['house-east']; t=np.clip((np.arange(w)-2)/26,0,1)[None,:,None]; mix=A['square'][b]*(1-t)+A['east'][a]*t; A['square'][b]=np.where(h[...,None],mix,A['square'][b]); A['east'][a]=np.where(h[...,None],mix,A['east'][a])
    if 'quay' in A: blend_in('east','quay',lambda g:np.isin(g,list(FAR)))
    if 'bakery' in A: blend_in('east','bakery',lambda g:g>=0)
resky()
GROUP=lambda t:'far' if t in ('sky','river','far-bank','clock-tower','bridge','boat') else 'ground' if t.endswith('ground') or 'gutter' in t or t=='stairs' else 'sign' if t in('guild-crest','guild-banner','lamp-sign','awning') else 'front' if t in ('house-west','notice-board','lamp-square','lion','fountain','bench','arch','lamp-quay','lamp-trail','guide-post','lamp-guild','yard','lantern-row') else 'building'
os.makedirs(O+'scenes',exist_ok=True); os.makedirs(O+'layers',exist_ok=True); info={}
for n,a in A.items():
    h,w=a.shape[:2]; z=I[n]==0; q=a.clip(0,255); q[z]=quant(q[z],72); q[~z]=quant(q[~z],180); q=q.astype('uint8'); Image.fromarray(q).quantize(256,dither=0).save(O+f'scenes/{n}.png',optimize=True)
    g=np.vectorize(lambda v:['far','ground','building','front','sign'].index(GROUP(name.get(v,'sky'))))(I[n]); info[n]={}
    for i,l in enumerate(['far','ground','building','front','sign']):
        m=g==i
        if m.sum()<40: continue
        Image.fromarray(np.dstack([q,(m*255).astype('uint8')])).save(O+f'layers/{n}_{l}.png',optimize=True); info[n][l]=int(m.sum())
print(info)
