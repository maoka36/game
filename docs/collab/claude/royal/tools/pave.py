"""铺石：把画好的石板按砖缝网格一块块取样，铺到没有画的地方。grid() 与 world.js 的贴图网格一致。"""
import math,numpy as np,cv2
C,S=math.cos(math.radians(18)),math.sin(math.radians(18)); D=.5; ROT=.38; KIND=dict(slab=(42.667,32.),cobble=(21.333,16.))
def en(x,y): a=(x-950); b=(384-y)/D; return a*C+b*S, -a*S+b*C          # 地面像素 → 东、北
def xy(e,n): return 950+e*C-n*S, 384-D*(e*S+n*C)
def uv(e,n): c,s=math.cos(ROT),math.sin(ROT); return e*c+n*s, n*c-e*s
def inv(u,v): c,s=math.cos(ROT),math.sin(ROT); return u*c-v*s, u*s+v*c
def cells(x,y,kind):
    w,h=KIND[kind]; u,v=uv(*en(x,y)); j=np.floor(v/h); o=np.mod(j,2)*w*.5; i=np.floor((u-o)/w); return i.astype(int),j.astype(int),u-o-i*w,v-j*h
def back(i,j,du,dv,kind): w,h=KIND[kind]; return xy(*inv(i*w+np.mod(j,2)*w*.5+du,j*h+dv))
def fill(img,ox,oy,ok,target,kind,tone=None,seed=7):
    """img 左上角的街区坐标是 (ox,oy)；ok=干净石面；target=要铺的像素"""
    H,W=img.shape[:2]; Y,X=np.mgrid[0:H,0:W].astype('float64'); I,J,U,V=cells(X+ox+.5,Y+oy+.5,kind); key=(I-I.min())*100000+(J-J.min()); w,h=KIND[kind]; good=[]
    for k in np.unique(key[ok]):
        m=key==k
        if m.sum()<w*h*D*.93: continue
        if ok[m].mean()>.995: good.append((I[m][0],J[m][0],img[m].mean(0),float((lambda q:(q[:,0]-q[:,2]).std()+.35*q.mean(1).std())(img[m]))))
    lim=np.quantile([g[3] for g in good],.7); good=[g for g in good if g[3]<=lim]   # 花的、脏的石板不拿来重复用
    rng=np.random.default_rng(seed); out=img.copy(); print(kind,'可取的石板',len(good)); mean=np.mean([g[2] for g in good],0)
    for k in np.unique(key[target]):
        m=(key==k)&target; gi,gj,gm,_=good[rng.integers(len(good))]; x,y=back(gi,gj,U[m],V[m],kind); xi=np.clip(np.floor(x-ox).astype(int),0,W-1); yi=np.clip(np.floor(y-oy).astype(int),0,H-1); t=img[yi,xi]; g=(tone[m].mean(0) if tone is not None else mean); out[m]=np.clip(t+(g-gm)*.75,0,255)
    return out
