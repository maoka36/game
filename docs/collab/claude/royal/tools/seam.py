"""街角与广场的接缝块。python seam.py prep 灰模目录 输出.png → 送去补画；python seam.py done 补画.png 灰模目录 → ../scenes/seam.png"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); sys.path.insert(0,H+'../../pixel/tools'); from px import quant; from finish_lite import load
X,Y,N=320,300,512; st=Image.open(H+'../../pixel/street/street.png') if os.path.exists(H+'../../pixel/street/street.png') else Image.open(H+'../../pixel/art/street.png'); sq=Image.open(H+'../scenes/square.png').convert('RGB'); st=st.convert('RGB')
def base(ink): c=ink.copy(); c.paste(st.crop((X,Y,576,576)),(0,0)); c.paste(sq.crop((0,Y+320,X+N-576,1024)),(576-X,0)); return c
m=np.zeros((N,N),'uint8'); m[:576-Y,:576-X]=1; m[:704-Y,576-X:]=1
if sys.argv[1]=='prep':
    ink=Image.open(sys.argv[2]+'/seam_ink.png').convert('RGB'); base(ink.resize((N,N),Image.BOX)).resize((N*2,N*2),0).save(sys.argv[3])
else:
    g=np.array(load(sys.argv[2],(N,N),256)).astype('float32'); b=np.array(base(Image.new('RGB',(N,N)))).astype('float32'); f=m.astype('float32'); den=cv2.GaussianBlur(f,(0,0),24)+1e-3; d=(b-g)*f[...,None]; low=cv2.GaussianBlur(d,(0,0),24)/den[...,None]; w=np.clip(den*2,0,1)[...,None]; g=g+low*w+d.sum((0,1))/f.sum()*(1-w)*.6
    dist=cv2.distanceTransform(np.pad(m,1,constant_values=1),cv2.DIST_L2,5)[1:-1,1:-1]; v=np.abs(np.arange(N)-(576-X))[None,:]; near=np.where((np.arange(N)[:,None]>520-Y)&(v<14),v*1.,99); dist=np.minimum(dist,near); a=np.clip(dist/16,0,1)[...,None]*f[...,None]; o=b*a+g*(1-a)
    q=quant(o.clip(0,255).reshape(-1,3),200).reshape(N,N,3); Image.fromarray(q).save(H+'../scenes/seam.png',optimize=True)
