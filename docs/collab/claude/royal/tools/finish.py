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
def teal(n,hw): c=np.array(Image.open(B+n+'_color.png').convert('RGB').resize(hw[::-1],0)).astype(int); return (c[...,1]-c[...,0]>14)&(c[...,1]>c[...,0]*1.4)&(c[...,1]>c[...,2]*.75)
def grade(n,a):   # 石头收一点紫，旗和盾底回到藏蓝
    L=cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); g=I[n]; stone=np.isin(g,[v for k,v in ids.items() if k in STONE]); m=cv2.GaussianBlur(stone.astype('float32'),(0,0),1); L[...,1]-=m*np.clip(L[...,1],0,20)*.45; L[...,2]+=m*4.5; L[...,0]*=1-m*.06
    b=cv2.GaussianBlur(np.isin(g,[ids['guild-banner'],ids['guild-crest']]).astype('float32'),(0,0),.7)*(L[...,2]<12); t=np.stack([np.clip((L[...,0]-14)*.52+8,7,52),9+0*L[...,0],-33+0*L[...,0]],-1); L=L*(1-b[...,None]*.8)+t.astype('float32')*b[...,None]*.8
    c=cv2.GaussianBlur((np.isin(g,[ids[k] for k in ('lamp-trail','lamp-guild','guide-post')])&teal(n,g.shape)).astype('float32'),(0,0),.6)*np.clip((6-L[...,2])/10,0,1)*np.clip((L[...,0]-22)/12,0,1); L[...,1]+=(-24-L[...,1])*c*.85; L[...,2]+=(-3-L[...,2])*c*.85   # 青绿铜帽：街灯公会的记号
    return cv2.cvtColor(L.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255
STONE=('ground','gutter','stairs','guild-center','guild-wing','guild-tower','arch','arch-room','quay-ground','quay-wall','bridge','lane-ground','fountain','cut','guild-back')
for n in A: A[n]=grade(n,A[n])
if 'quay' in A:   # 剖面：深蓝底、细斜纹，靠墙边留一道亮线，一眼看出是切开的，不是窟窿
    m=I['quay']==ids['cut']; q=SCENES['quay']; yy,xx=np.mgrid[0:q['h'],0:q['w']]; c=np.zeros_like(A['quay'])+np.array([38,36,62.]); c[((xx+yy*2)%14)<2]=(52,50,82); inner=cv2.erode(m.astype('uint8'),np.ones((3,3)))>0; edge=(cv2.erode(m.astype('uint8'),np.ones((7,7)))==0)&inner; c[edge]=(104,98,130); A['quay']=np.where(inner[...,None],c,A['quay'])
CL=Image.open(H+'cloud.png'); CLOUDS=[(640,-190,1),(1010,-262,-1),(1240,-120,.7),(1480,-205,1),(1890,-110,-.8),(2010,-225,.6)]   # 街区坐标：左上角、缩放，负数为镜像
def sky(sc):
    q=SCENES[sc]; y=np.arange(q['h'])+q['y']; g=np.stack([np.interp(y,[-352,-60,110],v) for v in ((112,150,190),(170,208,228),(232,248,250))],-1); im=Image.fromarray(np.repeat(g[:,None],q['w'],1).astype('uint8')).convert('RGBA')
    for x,yy,k in CLOUDS:
        c=CL.resize((round(CL.width*abs(k)),round(CL.height*abs(k))),0); c=c.transpose(0) if k<0 else c; t=Image.new('RGBA',im.size); t.paste(c,(x-q['x'],yy-q['y'])); im.alpha_composite(t)
    return np.array(im.convert('RGB')).astype('float32')
for n in A:   # 天空统一重铺，深色描边留着
    m=(I[n]==0).astype('float32'); L=cv2.cvtColor(A[n].astype('float32')/255,cv2.COLOR_RGB2LAB)[...,0]; m*=np.clip((L-45)/15,0,1); A[n]=A[n]*(1-m[...,None])+sky(n)*m[...,None]
def align(dst,src,b,a,m,far=.7):   # 把 dst 的大块明暗色调对到 src；离重叠区越远，越只用平均差
    ref=np.zeros_like(dst); ref[b]=src[a]; k=np.zeros(dst.shape[:2],'float32'); k[b]=m; den=cv2.GaussianBlur(k,(0,0),30)+1e-3; d=(ref-dst)*k[...,None]; mean=d.sum((0,1))/max(k.sum(),1); low=cv2.GaussianBlur(d,(0,0),30)/den[...,None]; w=np.clip(den*2,0,1)[...,None]; return (dst+low*w+mean*far*(1-w)).clip(0,255)
if 'square' in A and 'quay' in A:   # 两张图重叠处：远景取河岸图，近处取广场图；两边写同一个结果，切换时一个像素都不动
    q,s=SCENES['quay'],SCENES['square']; x0,x1=q['x'],s['x']+s['w']; y0,y1=max(q['y'],s['y']),min(q['y']+q['h'],s['y']+s['h'])
    a=(slice(y0-s['y'],y1-s['y']),slice(x0-s['x'],x1-s['x'])); b=(slice(y0-q['y'],y1-q['y']),slice(0,x1-x0)); same=I['square'][a]==I['quay'][b]; far=np.isin(I['square'][a],list(FAR))
    A['quay']=align(A['quay'],A['square'],b,a,same.astype('float32')); w=np.ones(x1-x0,'float32'); w[:48]=np.linspace(0,1,48); f=soft(same&far)*w[None,:,None]; mf=A['square'][a]*(1-f)+A['quay'][b]*f
    w=np.ones(x1-x0,'float32'); w[-32:]=np.linspace(1,0,32); g=soft(same&~far)*w[None,:,None]; mg=A['quay'][b]*(1-g)+A['square'][a]*g; A['square'][a]=np.where((same&far)[...,None],mf,A['square'][a]); A['quay'][b]=np.where((same&far)[...,None],A['quay'][b],np.where(same[...,None],mg,A['quay'][b]))
if 'quay' in A and 'bakery' in A:   # 64 像素重叠带渐变
    q,k=SCENES['quay'],SCENES['bakery']; w=q['x']+q['w']-k['x']; oy=k['y']-q['y']; hh=min(k['h'],q['h']-oy); a=(slice(oy,oy+hh),slice(q['w']-w,q['w'])); b=(slice(0,hh),slice(0,w)); A['bakery']=align(A['bakery'],A['quay'],b,a,np.ones((hh,w),'float32'),.4); t=np.clip((np.linspace(0,1,w)[None,:,None]-.25)*2,0,1); mix=A['quay'][a]*(1-t)+A['bakery'][b]*t; A['quay'][a]=mix; A['bakery'][b]=mix
def blend_in(dst,src,own):   # dst 与 src 重叠处：own(标签相同)的地方取 src，边上 40 像素渐变
    d,q=SCENES[dst],SCENES[src]; x0,x1=max(d['x'],q['x']),min(d['x']+d['w'],q['x']+q['w']); y0,y1=max(d['y'],q['y']),min(d['y']+d['h'],q['y']+q['h']); a=(slice(y0-d['y'],y1-d['y']),slice(x0-d['x'],x1-d['x'])); b=(slice(y0-q['y'],y1-q['y']),slice(x0-q['x'],x1-q['x'])); same=(I[dst][a]==I[src][b])&own(I[src][b]); A[dst]=align(A[dst],A[src],a,b,same.astype('float32'),.5); yy,xx=np.mgrid[y0:y1,x0:x1]; e=np.minimum.reduce([xx-q['x'],q['x']+q['w']-1-xx,yy-q['y'],q['y']+q['h']-1-yy]).astype('float32'); m=soft(same)*np.clip(e/40,0,1)[...,None]; A[dst][a]=np.where(same[...,None],A[dst][a]*(1-m)+A[src][b]*m,A[dst][a])
if 'east' in A:   # 东侧补块：左边让给广场，远景和右边让给河岸、后巷
    if 'square' in A: blend_in('east','square',lambda g:g>=0)
    if 'quay' in A: blend_in('east','quay',lambda g:np.isin(g,list(FAR)))
    if 'bakery' in A: blend_in('east','bakery',lambda g:g>=0)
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
