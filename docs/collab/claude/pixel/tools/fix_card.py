"""莉雅立绘：换上大白羽、眼睛改琥珀色。python fix_card.py k/lea.png k/card_lea.png 输出"""
import sys,os,numpy as np; from PIL import Image; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from px import cut
L=Image.open(sys.argv[1]).convert('RGB'); im=Image.open(sys.argv[2]).convert('RGB'); a=np.array(im).astype('float32')
for x0,y0,x1,y1 in ((316,188,346,212),(374,186,404,210)):
    p=a[y0:y1,x0:x1]; m=(p[...,0]>p[...,1]*1.45)&(p[...,0]>70)&((p[...,0]<235)|(p[...,2]<110)); p[m,1]=p[m,0]*.62; p[m,2]=p[m,0]*.16
a=a.clip(0,255).astype('uint8'); _,m=cut(L); f=np.array(L); box=(396,38,474,118); fa=f[box[1]:box[3],box[0]:box[2]]; w=m[box[1]:box[3],box[0]:box[2]].copy(); g=fa.astype(int); green=(g[...,1]>g[...,0]+12)|((g.sum(2)<150)&(np.arange(fa.shape[0])[:,None]>66)); w&=~green
k=1.18; W,H=int(fa.shape[1]*k),int(fa.shape[0]*k); fe=Image.fromarray(fa).resize((W,H),0); wm=Image.fromarray(w.astype('uint8')*255).resize((W,H),0)
o=Image.fromarray(a); o.paste(fe,(350,98-H),wm); o.save(sys.argv[3])
