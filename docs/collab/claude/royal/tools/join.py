"""把分块底图拼成整张：python join.py 分块目录 输出目录 [场景…]。先对齐重叠区的明暗色调，再用图割找最不显眼的缝。"""
import sys,os,json,numpy as np,cv2; from PIL import Image
D,O=sys.argv[1]+'/',sys.argv[2]+'/'; H=os.path.dirname(os.path.abspath(__file__))+'/'; M=json.load(open(H+'tiles.json')); SIZE=dict(square=(1472,2048),quay=(1280,1600),bakery=(1152,1408),kit=(1280,1280),east=(768,1808))
CORE=dict(t_quay_tl2=(0,880,640,134),t_quay_tr2=(640,880,640,134),t_bakery_b=(470,600,300,290),t_bakery_f=(850,690,302,190))   # 这一块必须取自这张，不让图割自己选
lab=lambda a:cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); rgb=lambda a:(cv2.cvtColor(a.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255)
def seam(A,B,mA,mB):   # 返回 B 盖住的范围
    f=cv2.detail_GraphCutSeamFinder('COST_COLOR_GRAD'); r=f.find([A.astype('float32'),B.astype('float32')],[(0,0),(0,0)],[cv2.UMat(mA.astype('uint8')*255),cv2.UMat(mB.astype('uint8')*255)]); g=lambda q:(q.get() if hasattr(q,'get') else q)>127; return g(r[0]),g(r[1])
def join(sc):
    W,Hh=SIZE[sc]; bg=(255,0,255) if sc=='kit' else (0,0,0); C=np.zeros((Hh,W,3),'float32')+np.array(bg,'float32'); has=np.zeros((Hh,W),bool)
    for n,(s,x,y,w,h,*tr) in M.items():   # 后四个数：左上右下各裁掉多少
        p=D+n+'.png'
        if s!=sc or n=='t_bakery_g' or not os.path.exists(p): continue
        t=np.array(Image.open(p).convert('RGB').resize((w,h))).astype('float32')
        if tr: l,u,r,d=tr; t=t[u:h-d,l:w-r]; x+=l; y+=u; w-=l+r; h-=u+d
        sl=(slice(y,y+h),slice(x,x+w)); ov=has[sl]
        if sc=='kit' or not ov.any(): C[sl]=np.where(ov[...,None],C[sl],t); has[sl]=True; continue
        a,b=lab(C[sl]),lab(t); m=ov.astype('float32'); k=(0,0),40; den=cv2.GaussianBlur(m,*k)+1e-3
        diff=np.stack([cv2.GaussianBlur((a[...,i]-b[...,i])*m,*k)/den for i in range(3)],-1); mean=(a-b)[ov].mean(0); wt=np.clip(den*1.6,0,1)[...,None]; t=rgb(b+diff*wt+mean*.6*(1-wt))
        Y0,Y1,X0,X1=max(0,y-12),min(Hh,y+h+12),max(0,x-12),min(W,x+w+12); P=(slice(Y0,Y1),slice(X0,X1)); B=C[P].copy(); mB=np.zeros(B.shape[:2],bool); i=(slice(y-Y0,y-Y0+h),slice(x-X0,x-X0+w)); B[i]=t; mB[i]=True; mA=has[P]
        ka,kb=seam(C[P],B,mA,mB)
        if n in CORE: cx,cy,cw,ch=CORE[n]; kb[max(0,cy-Y0):cy+ch-Y0,max(0,cx-X0):cx+cw-X0]=True; kb&=mB
        own=np.where(mA&mB,kb,mB); edge=cv2.morphologyEx(own.astype('uint8'),cv2.MORPH_GRADIENT,np.ones((25,25)))*(mA&mB); d0=(C[P]-B).clip(-60,60); cor=np.zeros_like(B); bd=edge.astype('float32')   # 沿缝的明暗差，由近到远慢慢摊开
        for g in (90,45,22,11): dn=cv2.GaussianBlur(bd,(0,0),g); cor+=np.dstack([cv2.GaussianBlur((d0-cor)[...,c]*bd,(0,0),g) for c in range(3)])/(dn+1e-3)[...,None]*np.clip(dn*3,0,1)[...,None]
        B=(B+cor*mB[...,None]).clip(0,255); al=np.where(mA&mB,kb,mB).astype('float32'); al=cv2.GaussianBlur(al,(0,0),1.5); al=np.where(mA&mB,al,mB)[...,None]; C[P]=C[P]*(1-al)+B*al; has[sl]=True
    p=D+'t_bakery_g.png'
    if sc=='bakery' and os.path.exists(p):   # 面包房左边那截对岸整块换成这张，按灰模遮罩贴，不调色（调色会洗白）
        ids=json.load(open(H+'masks/ids.json')); m=np.array(Image.open(H+'masks/bakery.png').resize((W,Hh),0)); far=np.isin(m,[ids[k] for k in ('river','far-bank')])|(m==0)&(np.arange(Hh)[:,None]<640); far[:,236:]=False; far[768:]=False
        L=lab(C); ring=(cv2.dilate(far.astype('uint8'),np.ones((9,9)))>0)&~far&(L[...,0]>58)&(L[...,2]<-6); ring[:,236:]=False; ring[700:]=False; far|=ring
        q=np.array(Image.open(p).convert('RGB').resize((400,704))); f=np.zeros((706,402),'uint8'); g=cv2.GaussianBlur(q,(0,0),.8); cv2.floodFill(g.copy(),f,(5,5),0,(5,5,5),(5,5,5),4|cv2.FLOODFILL_MASK_ONLY|(255<<8)); f=cv2.morphologyEx(f[1:-1,1:-1],cv2.MORPH_CLOSE,np.ones((5,5)))>0   # 天空从左上角漫开，剩下的屋顶烟囱留住
        keep=np.zeros((Hh,W),'uint8'); keep[64:768,0:400]=(~f)*255; keep[:,236:]=0; keep[640:]=0; keep[m!=0]=0; Image.fromarray(keep).resize((W//2,Hh//2),Image.BOX).save(H+'masks/bakery-roofs.png')
        t=np.zeros_like(C); t[64:768,0:400]=q; al=cv2.GaussianBlur(far.astype('float32'),(0,0),.7)[...,None]; al[768:]=0; al[:64]=0; C=C*(1-al)+t*al
    Image.fromarray(C.clip(0,255).astype('uint8')).save(O+sc+'.png'); print(sc,has.mean())
os.makedirs(O,exist_ok=True); [join(s) for s in (sys.argv[3:] or SIZE)]
