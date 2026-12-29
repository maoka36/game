"""样片里拿在手上的剑。正式接入时换成玩家那把的绘制，这里只是占位和量尺寸用。python tools/props.py"""
import os,sys,json; sys.dont_write_bytecode=True
H=os.path.dirname(os.path.abspath(__file__)); UP=H+'/../../'; sys.path[:0]=[UP+'pixel/tools']
import numpy as np,cv2; from PIL import Image; from px import cut,quant
a,m=cut(Image.open(UP+'market/tools/raw/sword_patrol.png').convert('RGB')); ys,xs=np.where(m); a=a[ys.min():ys.max()+1,xs.min():xs.max()+1].astype('float32'); m=m[ys.min():ys.max()+1,xs.min():xs.max()+1].astype('float32')
def make(L,ang=0,bend=0):
    h,w=m.shape; k=L*6/w; P=int(L*11+60)//12*12; c=np.float32([[k*np.cos(ang),-k*np.sin(ang),0],[k*np.sin(ang),k*np.cos(ang),0]]); X,Y=w*.18,h/2; c[0,2]=P/2-c[0,0]*X-c[0,1]*Y; c[1,2]=P/2-c[1,0]*X-c[1,1]*Y
    A,M=a,m
    if bend: yy,xx=np.mgrid[0:h,0:w].astype('float32'); d=np.clip((xx-w*.5)/w,0,1); pad=80; A=cv2.copyMakeBorder(a,pad,pad,0,0,cv2.BORDER_CONSTANT); M=cv2.copyMakeBorder(m,pad,pad,0,0,cv2.BORDER_CONSTANT); yy,xx=np.mgrid[0:h+2*pad,0:w].astype('float32'); d=np.clip((xx-w*.5)/w,0,1); f=yy-np.sin(d*7)*bend; A=cv2.remap(A,xx,f,1); M=cv2.remap(M,xx,f,1); c[1,2]-=pad*k
    al=cv2.warpAffine(M,c,(P,P)); C=cv2.warpAffine(A,c,(P,P),borderMode=cv2.BORDER_REPLICATE); n=P//6; S=cv2.resize(al,(n,n),interpolation=cv2.INTER_AREA); C=cv2.resize(C*al[...,None],(n,n),interpolation=cv2.INTER_AREA)/np.maximum(S,1e-3)[...,None]; b=cv2.GaussianBlur(C,(0,0),1); C=(C+(C-b)*.7).clip(0,255); on=S>.42
    o=np.zeros((n,n,4),'uint8'); o[on,:3]=C[on]; o[on,3]=255; ring=cv2.dilate(on.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8')).astype(bool)&~on; o[ring]=(38,22,34,255); return o,n//2
F={'flat':make(58),'bent':make(58,0,20),'up':make(56,-np.pi/2*.94),'tilt':make(56,-np.pi/2*.62),'low':make(56,np.pi/2*.80)}
allc=np.concatenate([o[o[...,3]>0][:,:3] for o,_ in F.values()]).astype('float32'); quant(allc,40); pal=quant.pal; J={}; x=0; R=[]
for n,(o,c) in F.items():
    on=o[...,3]>0; o[on,:3]=quant(o[on][:,:3].astype('float32'),0,pal); ys,xs=np.where(on); t=o[ys.min():ys.max()+1,xs.min():xs.max()+1]; J[n]=dict(x=x,y=0,w=t.shape[1],h=t.shape[0],ax=int(c-xs.min()),ay=int(c-ys.min())); R.append(t); x+=t.shape[1]+1
O=np.zeros((max(t.shape[0] for t in R),x,4),'uint8')
for t,f in zip(R,J.values()): O[:t.shape[0],f['x']:f['x']+f['w']]=t
os.makedirs(H+'/../cast/props',exist_ok=True); Image.fromarray(O).save(H+'/../cast/props/art.png',optimize=True); json.dump(J,open(H+'/../cast/props/art.json','w'),separators=(',',':')); print(O.shape,J)
