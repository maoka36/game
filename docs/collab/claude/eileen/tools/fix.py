"""把画师原稿收拾干净：python fix.py 原图目录 → ../raw/{jia,jia_smile,yi,bing}.png"""
import sys,os,numpy as np,cv2; from PIL import Image
D=sys.argv[1]+'/'; O=os.path.dirname(os.path.abspath(__file__))+'/../raw/'; g=lambda n:np.array(Image.open(D+n+'.png').convert('RGB')); sv=lambda a,n:Image.fromarray(a).save(O+n+'.png',optimize=True)
A=g('eA')
for s,n in (('eA2','jia'),('eA3','jia_smile')):   # 头用摘掉头盔的，身子和盾用第一稿的（两稿位置一致）
    a=A.copy(); h=g(s)[:238].astype(float); sk=(h[...,0]>150)&(h[...,2]<70)&(h[...,1]>60)&(h[...,1]<130)
    if n=='jia': ref=np.median(h[sk],0)
    else: h[sk]*=ref/np.median(h[sk],0)
    yy,xx=np.mgrid[:238,:512]
    for cx,cy,r in ((189,169,8),(243,168,9)):   # 瞳孔加深，缩小后才看得见在看哪里
        e=((xx-cx)**2+(yy-cy)**2<r*r)&(h.min(2)>90)&(h.max(2)-h.min(2)<45); h[e]=(74,88,112)
    a[:238]=h.clip(0,255); sv(a,n)
sv(g('eB2'),'yi'); c=g('eC2'); BGC=c[5,5].copy()
m=(np.abs(c.astype(int)-BGC).sum(2)>90).astype('uint8'); o=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13))); o=cv2.dilate(o,np.ones((3,3)))
k=np.zeros(m.shape,bool); k[:232]=True; c[k&(o==0)]=BGC                     # 去掉飘出去的细发丝
skin=np.median(c[200:215,262:280].reshape(-1,3),0); r=c[180:228,222:262].astype(int); t=(r[...,2]>95)&(r[...,0]>150)|(np.abs(r-skin).sum(2)>70); w=np.zeros(t.shape,bool); w[8:,2:]=True; c[180:228,222:262][t&w]=skin   # 鼻贴只留横的一截
sv(c,'bing')
