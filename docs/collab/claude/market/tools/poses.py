"""重绘人物原图的小修：python poses.py 原图目录 输出目录。没列在这里的人原样复制"""
import sys,os,numpy as np,cv2; from PIL import Image
K,O=[a+'/' for a in sys.argv[1:3]]; os.makedirs(O,exist_ok=True)
for n in ('fruiter','potter','shopper','baker','barkeep','patron'):
    if not os.path.exists(K+n+'.png'): print('缺',n); continue
    a=np.array(Image.open(K+n+'.png').convert('RGB')).astype(int); bg=np.median(a[:12].reshape(-1,3),0)
    if n=='fruiter':   # 帽子后面多出来的马尾
        y,x=np.mgrid[:a.shape[0],:a.shape[1]]; brim=np.interp(x,[292,325,350,380,395],[62,74,96,124,150]); m=(x>288)&(y<brim-1)|(x>393)&(y<180)|(x>370)&(y<brim+8)&(a[...,0]>150)&(a[...,1]<110); a[m]=bg
        d=cv2.dilate(m.astype('uint8'),np.ones((5,5)))>0; edge=d&~m&(y<176)&(np.abs(a-bg).sum(-1)>60); a[edge]=(38,22,34)
    if n=='shopper':   # 紫红披肩和洋红底太近，抠图会漏：换成赭黄；篮边的粉布换成米色
        y,x=np.mgrid[:a.shape[0],:a.shape[1]]; m=(np.abs(a-bg).sum(-1)>100)&(a[...,2]>a[...,1]+14)&(a[...,0]>a[...,1]+22)&(y<436)&(y>195)&(a[...,0]<205); v=a.max(-1)[m]/135.; a[m]=np.clip(np.stack([196*v,140*v,62*v],-1),0,255); m=(np.abs(a-bg).sum(-1)>100)&(a[...,2]>a[...,1]+30)&(a[...,0]>=205)&(x>395)&(y>340)&(y<420); a[m]=np.array((226,206,170))
    Image.fromarray(a.astype('uint8')).save(O+n+'.png')
