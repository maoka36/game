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
for n in ('square','quay','bakery'):
    if os.path.exists(RAW+n+'.png'): s=(SCENES[n]['w'],SCENES[n]['h']); A[n]=down(Image.open(RAW+n+'.png'),s); I[n]=idmap(n,s)
FAR={0}|{ids[k] for k in ids if k in ('river','bridge','far-bank','clock-tower','quay-ground','quay-wall','lamp-quay','lamp-trail','boat','quay-gutter')}
def soft(m,e=2): m=cv2.erode(m.astype('uint8'),np.ones((e*2+1,e*2+1)),borderValue=1).astype('float32'); return cv2.GaussianBlur(m,(0,0),1.2)[...,None]
if 'square' in A and 'quay' in A:   # 两张图重叠处：远景取河岸图，近处取广场图，切换时一个像素都不动
    q,s=SCENES['quay'],SCENES['square']; x0,x1=q['x'],s['x']+s['w']; y0,y1=max(q['y'],s['y']),min(q['y']+q['h'],s['y']+s['h'])
    a=(slice(y0-s['y'],y1-s['y']),slice(x0-s['x'],x1-s['x'])); b=(slice(y0-q['y'],y1-q['y']),slice(0,x1-x0)); same=I['square'][a]==I['quay'][b]; far=np.isin(I['square'][a],list(FAR))
    m=soft(same&far); A['square'][a]=A['square'][a]*(1-m)+A['quay'][b]*m; m=soft(same&~far); w=np.ones(x1-x0,'float32'); w[-24:]=np.linspace(1,0,24); m=m*w[None,:,None]; A['quay'][b]=A['quay'][b]*(1-m)+A['square'][a]*m
if 'quay' in A and 'bakery' in A:   # 64 像素重叠带渐变
    q,k=SCENES['quay'],SCENES['bakery']; w=q['x']+q['w']-k['x']; oy=k['y']-q['y']; t=np.linspace(0,1,w)[None,:,None]; t=np.clip((t-.25)*2,0,1); a=(slice(oy,oy+k['h']),slice(q['w']-w,q['w'])); b=(slice(0,k['h']),slice(0,w)); mix=A['quay'][a]*(1-t)+A['bakery'][b]*t; A['quay'][a]=mix; A['bakery'][b]=mix
GROUP=lambda t:'far' if t in ('sky','river','far-bank','clock-tower','bridge','boat') else 'ground' if t.endswith('ground') or 'gutter' in t or t=='stairs' else 'sign' if t in('guild-crest','guild-banner','lamp-sign','awning') else 'front' if t in ('house-west','notice-board','lamp-square','lion','fountain','bench','arch','lamp-quay','lamp-trail','guide-post','lamp-guild','yard','lantern-row') else 'building'
os.makedirs(O+'scenes',exist_ok=True); os.makedirs(O+'layers',exist_ok=True); info={}
for n,a in A.items():
    h,w=a.shape[:2]; q=quant(a.clip(0,255).reshape(-1,3),200).reshape(h,w,3); Image.fromarray(q).quantize(256,dither=0).save(O+f'scenes/{n}.png',optimize=True)
    g=np.vectorize(lambda v:['far','ground','building','front','sign'].index(GROUP(name.get(v,'sky'))))(I[n]); info[n]={}
    for i,l in enumerate(['far','ground','building','front','sign']):
        m=g==i
        if m.sum()<40: continue
        Image.fromarray(np.dstack([q,(m*255).astype('uint8')])).save(O+f'layers/{n}_{l}.png',optimize=True); info[n][l]=int(m.sum())
print(info)
