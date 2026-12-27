"""把分块底图拼成整张：python join.py 分块目录 输出目录 [场景…]。先对齐重叠区的明暗色调，再用图割找最不显眼的缝。"""
import sys,os,json,numpy as np,cv2; from PIL import Image
D,O=sys.argv[1]+'/',sys.argv[2]+'/'; H=os.path.dirname(os.path.abspath(__file__))+'/'; M=json.load(open(H+'tiles.json')); SIZE=dict(square=(1472,2048),quay=(1280,1600),bakery=(1152,1408),kit=(1280,1280))
lab=lambda a:cv2.cvtColor(a.astype('float32')/255,cv2.COLOR_RGB2LAB); rgb=lambda a:(cv2.cvtColor(a.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255)
def seam(A,B,mA,mB):   # 返回 B 盖住的范围
    f=cv2.detail_GraphCutSeamFinder('COST_COLOR_GRAD'); r=f.find([A.astype('float32'),B.astype('float32')],[(0,0),(0,0)],[cv2.UMat(mA.astype('uint8')*255),cv2.UMat(mB.astype('uint8')*255)]); g=lambda q:(q.get() if hasattr(q,'get') else q)>127; return g(r[0]),g(r[1])
def join(sc):
    W,Hh=SIZE[sc]; bg=(255,0,255) if sc=='kit' else (0,0,0); C=np.zeros((Hh,W,3),'float32')+np.array(bg,'float32'); has=np.zeros((Hh,W),bool)
    for n,(s,x,y,w,h) in M.items():
        p=D+n+'.png'
        if s!=sc or not os.path.exists(p): continue
        t=np.array(Image.open(p).convert('RGB').resize((w,h))).astype('float32'); sl=(slice(y,y+h),slice(x,x+w)); ov=has[sl]
        if sc=='kit' or not ov.any(): C[sl]=np.where(ov[...,None],C[sl],t); has[sl]=True; continue
        a,b=lab(C[sl]),lab(t); m=ov.astype('float32'); k=(0,0),40; den=cv2.GaussianBlur(m,*k)+1e-3
        diff=np.stack([cv2.GaussianBlur((a[...,i]-b[...,i])*m,*k)/den for i in range(3)],-1); mean=(a-b)[ov].mean(0); wt=np.clip(den*1.6,0,1)[...,None]; t=rgb(b+diff*wt+mean*.6*(1-wt))
        ka,kb=seam(C[sl]*1,t,ov,np.ones_like(ov)); al=cv2.GaussianBlur(np.where(ov,kb,True).astype('float32'),(0,0),1.2)[...,None]; al=np.where(ov[...,None],al,1); C[sl]=C[sl]*(1-al)+t*al; has[sl]=True
    if sc=='square' or sc=='quay':   # 顶上只有天空：把最上一行颜色往上延
        r=np.argmax(has.any(1)); top=cv2.GaussianBlur(C[r:r+24].mean(0,keepdims=True),(301,1),80); g=np.linspace(1,0,r)[:,None,None]; far=np.array((112,162,214),'float32'); C[:r]=top*(1-g*.35)+far*g*.35; b=np.linspace(0,1,40)[:,None,None]; C[r:r+40]=top*(1-b)+C[r:r+40]*b
    Image.fromarray(C.clip(0,255).astype('uint8')).save(O+sc+'.png'); print(sc,has.mean())
os.makedirs(O,exist_ok=True); [join(s) for s in (sys.argv[3:] or SIZE)]
