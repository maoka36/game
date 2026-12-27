"""把两间屋子的底图做成游戏用的图：python finish.py 灰模目录 [成稿目录]
灰模目录：shoot.cjs + ink.py 的输出；成稿目录里有 hall.png / lamp.png（2 倍）就用成稿，没有就先用灰模占位。
输出 ../play/art/<roomId>.png（底图，屋外透明）、<roomId>-occ.png（遮挡件图集）、cut.json"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); from px import quant
B=sys.argv[1]+'/'; SRC=(sys.argv[2]+'/') if len(sys.argv)>2 else ''; ART=H+'../play/art/'; os.makedirs(ART,exist_ok=True); R=json.load(open(H+'../rooms.json'))['rooms']; ids=json.load(open(B+'ids.json'))
VIEW={'royal-hall':'hall','lamp-backroom':'lamp'}; cutmeta={}
def idm(n,w,h): a=np.array(Image.open(B+n+'_id.png').convert('RGB').resize((w,h),0)).astype(int); v=np.round(a[...,0]/3).astype(int); v[a[...,2]<200]=0; return v
def pal(a,n=254): h,w=a.shape[:2]; return quant(a.clip(0,255).reshape(-1,3).astype('float32'),n).reshape(h,w,3).astype('uint8')
for rid,r in R.items():
    n=VIEW[rid]; W,Hh=r['size']; p=SRC+n+'.png'; p=p if SRC and os.path.exists(p) else B+n+'_ink.png'; a=np.array(Image.open(p).convert('RGB').resize((W,Hh),Image.BOX)).astype('float32'); a=(a+(a-cv2.GaussianBlur(a,(0,0),.8))*.6).clip(0,255); M=idm(n,W,Hh); shape=cv2.morphologyEx((M>0).astype('uint8'),cv2.MORPH_CLOSE,np.ones((5,5)))>0
    q=pal(a); rim=shape&~(cv2.erode(shape.astype('uint8'),np.ones((3,3)))>0); q[rim]=(18,14,26)
    im=Image.fromarray(np.dstack([q,shape*255]).astype('uint8')); im.save(ART+rid+'.png',optimize=True)
    occ=[]; pcs=[]
    for o in r['occluders']:
        m=np.isin(M,[ids[k] for k in o['ids']]); m=cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3)))>0; m=(cv2.dilate(m.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8'))>0)&shape
        if 'clip' in o: x=np.arange(W)[None,:]; m&=(x>=o['clip'][0])&(x<o['clip'][1])
        yy,xx=np.where(m); x0,x1,y0,y1=[int(v) for v in (xx.min(),xx.max()+1,yy.min(),yy.max()+1)]; c=np.dstack([q[y0:y1,x0:x1],m[y0:y1,x0:x1]*255]).astype('uint8'); c[c[...,3]==0]=0
        occ.append(dict(key=o['key'],tall=o.get('tall',False),x=x0,y=y0,w=x1-x0,h=y1-y0,base=o['base'])); pcs.append(c)
    AW=max(512,max(o['w'] for o in occ)); x=y=rh=0
    for o in sorted(occ,key=lambda t:-t['h']):
        if x+o['w']>AW: x=0; y+=rh+1; rh=0
        o['sx'],o['sy']=x,y; x+=o['w']+1; rh=max(rh,o['h'])
    A=np.zeros((y+rh,AW,4),'uint8')
    for o,c in zip(occ,pcs): A[o['sy']:o['sy']+o['h'],o['sx']:o['sx']+o['w']]=c
    Image.fromarray(A).save(ART+rid+'-occ.png',optimize=True); cutmeta[rid]=occ; print(rid,os.path.basename(p),len(occ),'件遮挡',[os.path.getsize(ART+rid+s)//1024 for s in ('.png','-occ.png')],'KB')
json.dump(cutmeta,open(ART+'cut.json','w'))
