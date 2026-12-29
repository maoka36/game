"""手工修画稿：弯眉、铁砧徽章。python fix.py 画师原图目录 输出目录 → a b c d.png"""
import sys,numpy as np,cv2; from PIL import Image
D,O=sys.argv[1]+'/',sys.argv[2]+'/'; rd=lambda n:np.array(Image.open(D+n+'.png').convert('RGB')).astype('float32')
def poly(P,blur=.7): m=np.zeros((640,512),'float32'); cv2.fillPoly(m,[np.round(np.array(P)*16).astype('int32')],1,cv2.LINE_AA if False else 8,4); return cv2.GaussianBlur(m,(0,0),blur)[...,None]
def curve(P,w0,w1):
    P=np.array(P,'float32'); t=np.linspace(0,1,60)[:,None]; C=(1-t)**2*P[0]+2*t*(1-t)*P[1]+t*t*P[2]; k=8; m=np.zeros((640*k,512*k),'uint8')
    for i,(x,y) in enumerate(C): cv2.circle(m,(int(x*k),int(y*k)),max(1,int((w0+(w1-w0)*i/59)*k/2)),255,-1)
    return cv2.resize(m,(512,640),interpolation=cv2.INTER_AREA)[...,None]/255
BR=np.array((150,66,34),'float32')
def brows(a,dy,sk):
    for P in sk: q=poly(P); r=a[142:152,222:234].reshape(-1,3).mean(0); a=a*(1-q)+r*q
    for P,w in (([(241.5,119),(247,114.5),(256.5,115.5)],(2.9,1.9)),([(205.5,119.5),(201.5,116.5),(195,118.5)],(3.1,2.2))):
        m=curve([(x,y+dy) for x,y in P],*w); a=a*(1-m)+BR*m
    return a
c=rd('l3C'); hsv=cv2.cvtColor(c.astype('uint8'),cv2.COLOR_RGB2HSV); box=(212,284,252,314); x0,y0,x1,y1=box
def gold(a,b): h=cv2.cvtColor(a.astype('uint8'),cv2.COLOR_RGB2HSV); x0,y0,x1,y1=b; m=np.zeros((640,512),'uint8'); s=h[y0:y1,x0:x1]; m[y0:y1,x0:x1]=((s[...,0]>=21)&(s[...,0]<36)&(s[...,1]>95)&(s[...,2]>215)); return cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5)))
G=cv2.dilate(gold(c,box),np.ones((3,3)),iterations=2)[y0:y1,x0:x1].astype('float32'); E=c[y0:y1,x0:x1]
def anvil(a,b,at,k):
    m=cv2.dilate(gold(a,b),np.ones((3,3)),iterations=4); a=cv2.inpaint(a.astype('uint8'),m,5,cv2.INPAINT_TELEA).astype('float32'); w,h=round(40*k),round(30*k); e=cv2.resize(E,(w,h),interpolation=cv2.INTER_AREA); q=cv2.resize(G,(w,h),interpolation=cv2.INTER_AREA)[...,None]; X,Y=at[0]-w//2,at[1]-h//2; a[Y:Y+h,X:X+w]=a[Y:Y+h,X:X+w]*(1-q)+e*q; return a
L=lambda y:[(192.5,121+y),(196,113.5+y),(202,113.5+y),(206.5,118.5+y),(211,125+y),(205,125+y),(199,121.5+y)]; R=lambda y:[(232.5,124+y),(240,114+y),(250,109+y),(255,111+y),(261,118+y),(262,121+y),(250,124+y),(237,131+y),(232.5,130+y)]
A=anvil(brows(rd('l3A'),-1,[L(-1),R(-1)]),(210,272,256,312),(232,292),1); B=anvil(brows(rd('l3B'),1,[L(0),R(1)]),(234,400,266,432),(249,417),.62); Dd=anvil(brows(rd('l3D'),1,[L(0),R(1)]),(234,400,266,432),(249,417),.7); C=brows(c,0,[L(1),R(0)])
for n,a in zip('abcd',(A,B,C,Dd)): Image.fromarray(a.clip(0,255).astype('uint8')).save(O+n+'.png')
