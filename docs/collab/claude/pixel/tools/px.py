# 归一到真实像素：抠底 -> 面积缩小 -> 调色板 -> 硬边透明 -> 补描边
import numpy as np,cv2
from PIL import Image
def cut(im,**_):
    """洋红底（含地上的暗影）按色相抠掉，只去掉与边缘相连或很纯的部分"""
    a=np.array(im.convert('RGB')); h=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); r,g,b=[a[...,i].astype(int) for i in range(3)]
    mg=((h[...,0]>150)&(h[...,0]<173)&(h[...,1]>150)&(r>105)&(b>55)&(b-g>28)).astype('uint8'); n,l,st,_=cv2.connectedComponentsWithStats(mg,connectivity=4)
    e=set(np.unique(np.concatenate([l[0],l[-1],l[:,0],l[:,-1]])))-{0}; keep=[k for k in range(1,n) if k in e or st[k,4]>12]; m=~np.isin(l,keep)
    n,l,st,_=cv2.connectedComponentsWithStats(m.astype('uint8')); return a,np.isin(l,[k for k in range(1,n) if st[k,4]>400])
def shrink(im,H,colors=40,out=(38,22,34),box=None):
    a,m=cut(im); ys,xs=np.where(m); y0,y1,x0,x1=box or (ys.min(),ys.max()+1,xs.min(),xs.max()+1); a=a[y0:y1,x0:x1].astype('float32'); m=m[y0:y1,x0:x1].astype('float32')
    m=cv2.erode(m,np.ones((3,3))); W=max(1,round((x1-x0)*H/(y1-y0))); A=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA); C=cv2.resize(a*m[...,None],(W,H),interpolation=cv2.INTER_AREA)/np.maximum(A,1e-3)[...,None]
    # 细节增强：小尺寸下保住眼睛、扣子、描边
    b=cv2.GaussianBlur(C,(0,0),1.0); C=(C+(C-b)*.75).clip(0,255); al=A>.5
    q=quant(C[al],colors); o=np.zeros((H+2,W+2,4),'uint8'); t=np.zeros((H,W,4),'uint8'); t[al,:3]=q; t[al,3]=255; o[1:-1,1:-1]=t
    s=o[...,3]>0; ring=cv2.dilate(s.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8')).astype(bool)&~s; o[ring]=(*out,255); return Image.fromarray(o)

def quant(rgb,n,pal=None):
    """Lab 空间聚类：保住小面积的鲜艳色（眼睛、宝石）"""
    lab=lambda c:cv2.cvtColor((c.reshape(-1,1,3)/255).astype('float32'),cv2.COLOR_RGB2LAB).reshape(-1,3)*np.array([.9,1.35,1.35],'float32')
    L=lab(rgb)
    if pal is None:
        cv2.setRNGSeed(1); k=min(n,len(rgb)); sub=L if len(L)<60000 else L[np.random.default_rng(0).choice(len(L),60000,False)]
        w=np.linalg.norm(sub[:,1:],axis=1); sub=np.concatenate([sub,np.repeat(sub[w>np.percentile(w,85)],2,0)])
        _,_,c=cv2.kmeans(sub,k,None,(3,30,.3),2,cv2.KMEANS_PP_CENTERS); pal=cv2.cvtColor((c/np.array([.9,1.35,1.35],'float32')).reshape(-1,1,3).astype('float32'),cv2.COLOR_LAB2RGB).reshape(-1,3)*255; P=c
    else: P=lab(np.asarray(pal,'float32'))
    out=np.empty((len(L),3),'uint8')
    for a in range(0,len(L),20000): out[a:a+20000]=pal[((L[a:a+20000,None]-P[None])**2).sum(2).argmin(1)].clip(0,255)
    quant.pal=pal; return out
