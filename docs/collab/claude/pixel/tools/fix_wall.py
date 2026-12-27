"""墙上四把剑：只有第二把画对，抠出来替换其余三把。python fix_wall.py k/cA2.png k/cA2.fix.png"""
import sys,cv2,numpy as np
im=cv2.imread(sys.argv[1]); h=im.shape[0]
def mask(x0,y0,x1,y1): # 剑 = 与墙色差大的连通块
    p=im[y0:y1,x0:x1].astype('float32'); w=np.median(p.reshape(-1,3),0); m=(np.abs(p-w).max(2)>34).astype('uint8'); n,l,s,_=cv2.connectedComponentsWithStats(m,connectivity=8); k=1+s[1:,4].argmax(); f=(l==k).astype('uint8'); c,_=cv2.findContours(f,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); return cv2.drawContours(np.zeros_like(f),c,-1,1,-1)
a=(156,388,216,704); src=mask(*a); sp=im[a[1]:a[3],a[0]:a[2]].copy(); out=im.copy(); hole=np.zeros(im.shape[:2],'uint8'); R=[(70,424,142,740),(236,380,310,660),(318,345,382,636)]
for x0,y0,x1,y1 in R: hole[y0:y1,x0:x1]=1
hole[a[1]:a[3],150:222]=0; H=hole.copy()
for x0,y0,x1,y1 in R: # 逐行用左右墙色补平，保留墙的明暗
    for y in range(y0,y1): l=np.median(im[y,x0-5:x0].astype('float32'),0); r=np.median(im[y,x1:x1+5].astype('float32'),0); t=np.linspace(0,1,x1-x0)[:,None]; out[y,x0:x1]=l*(1-t)+r*t
    out[y0:y1,x0:x1]=cv2.GaussianBlur(out[y0:y1,x0:x1],(9,9),0)
# 窗台下沿的线条从原图保留
for (x0,y0,x1,y1),dx,top in zip(R,(-82,72,148),(424,384,348)):
    keep=mask(x0,y0,x1,y1); keep=cv2.dilate(keep,np.ones((5,5))); z=im[y0:y1,x0:x1]; e=out[y0:y1,x0:x1]; e[:26][keep[:26]==0]=z[:26][keep[:26]==0]
    X=a[0]+dx; Y=top; q=out[Y:Y+src.shape[0],X:X+src.shape[1]]; sh=np.roll(src,-9,1); sh[:, -9:]=0; q[(sh>0)&(src==0)]=(q[(sh>0)&(src==0)]*.8).astype('uint8'); q[src>0]=sp[src>0]
cv2.imwrite(sys.argv[2],out)
