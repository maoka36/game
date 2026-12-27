"""可复用件与配角：python kit.py 灰模目录 → ../kit/*.png、../kit/kit.json（脚底锚点）"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); sys.path.insert(0,H); from px import cut,shrink,quant; O=H+'../kit/'; os.makedirs(O+'folk',exist_ok=True)
FOOT={'lamp-royal':(40,170),'lamp-town':(100,170),'board':(200,170),'lion':(300,170),'trail':(360,170),'guide':(440,170),'bench':(560,170),'arch':(80,410),'window':(215,410),'columns':(330,410),'banner':(420,410),'parapet':(555,410),'stairs':(130,590),'barrel':(280,590),'crate':(345,590),'fountain':(500,580)}
J={}
if os.path.exists(H+'raw/kit.png'):
    ids=json.load(open(H+'masks/ids.json')); im=Image.open(H+'raw/kit.png').convert('RGB'); a=np.array(im.resize((640,640),Image.BOX)).astype('float32'); b=cv2.GaussianBlur(a,(0,0),.8); a=(a+(a-b)*.5).clip(0,255)
    m0=np.array(Image.open(H+'masks/kit.png')); h=cv2.cvtColor(a.astype('uint8'),cv2.COLOR_RGB2HSV); mg=(h[...,0]>142)&(h[...,0]<172)&(h[...,1]>95)&(h[...,2]>110); nn,ll,ss,_=cv2.connectedComponentsWithStats(mg.astype('uint8')); mg=np.isin(ll,[i for i in range(1,nn) if ss[i,4]>300])   # 只抠连成大片的洋红底
    L=cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); u=np.clip((L[...,1]-1)/4,0,1)*np.clip((-4-L[...,2])/5,0,1)*np.clip((L[...,0]-20)/8,0,1); raw=L.copy(); raw_b=L[...,2].copy(); L[...,1]-=u*L[...,1]*.6; L[...,2]-=u*L[...,2]*.52; b2=np.clip((-L[...,2]-18)/10,0,1)*np.clip((L[...,0]-20)/8,0,1)*(L[...,1]>-6); wet=(m0==ids['kit-fountain'])&(raw_b<-38)&((np.arange(640)[None,:]-500)**2/57**2+(np.arange(640)[:,None]-552)**2/27**2<1); L[...,2]-=b2*(L[...,2]+16)*.4; L[wet]=raw[wet]; a=np.where(mg[...,None],a,cv2.cvtColor(L.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255)   # 紫影收灰，和街区一致
    al=np.zeros(m0.shape,bool)
    for k in FOOT: al|=cv2.dilate((m0==ids['kit-'+k]).astype('uint8'),np.ones((5,5)))>0
    al&=~mg; q=quant(a[al],160); c=np.zeros((640,640,4),'uint8'); c[al,:3]=q; c[al,3]=255
    for k,(fx,fy) in FOOT.items():
        m=(cv2.dilate((m0==ids['kit-'+k]).astype('uint8'),np.ones((5,5)))>0)&al; n,l,st,_=cv2.connectedComponentsWithStats(m.astype('uint8')); m=np.isin(l,[i for i in range(1,n) if st[i,4]>25]); t=c.copy(); t[~m]=0; box=Image.fromarray(t).getbbox(); Image.fromarray(t).crop(box).save(O+k+'.png',optimize=True); J[k]=dict(w=box[2]-box[0],h=box[3]-box[1],ax=fx-box[0],ay=fy-box[1])
for n,hh in (('guard',130),('nora',110),('clerk',112)):
    p=H+f'raw/{n}.png'
    if os.path.exists(p): i=shrink(Image.open(p),hh,48); i.save(O+f'folk/{n}.png',optimize=True); J['folk/'+n]=dict(w=i.width,h=i.height)
json.dump(J,open(O+'kit.json','w'),indent=1); print(J)
