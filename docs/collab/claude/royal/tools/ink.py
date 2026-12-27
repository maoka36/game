"""给灰模描边：用法 python ink.py 目录 名称…  → <名称>_ink.png"""
import sys,json,numpy as np,cv2
I=json.load(open(sys.argv[1]+'/ids.json')); G=[v*3 for k,v in I.items() if k.endswith('ground')]   # 地面之间不描边
for n in sys.argv[2:]:
    p=sys.argv[1]+'/'+n; c=cv2.imread(p+'_color.png'); i=cv2.imread(p+'_id.png').astype(int); z=cv2.imread(p+'_nz.png').astype(int)
    i[np.isin(i[...,2],G)]=G[0] if G else 0
    e=np.zeros(c.shape[:2],bool)
    for ax in (0,1):
        d=np.abs(np.diff(z,axis=ax)); dz=np.minimum(d[...,0],255-d[...,0]); k=(np.abs(np.diff(i,axis=ax)).sum(2)>0)|(d[...,1]+d[...,2]>14)|(dz>3)
        e|=np.pad(k,((0,1),(0,0)) if ax==0 else ((0,0),(0,1)))
    e=cv2.dilate(e.astype('uint8'),np.ones((2,2)))>0; c[e]=(38,22,28); cv2.imwrite(p+'_ink.png',c)
