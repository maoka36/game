"""市场上的人：python people.py 原图目录 → ../play/art/town.png、town.json；单帧另存 ../kit/people/
同一个人的所有姿势用同一个缩放、同一套颜色、同一个脚底锚点，换姿势时身子不会跳。"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); from px import cut,quant
K=sys.argv[1]+'/'; ART=H+'../play/art/'; KIT=H+'../kit/people/'; os.makedirs(KIT,exist_ok=True); CFG=json.load(open(H+'people.json')); FR={}
def small(a,m,k,box):
    y0,y1,x0,x1=box; a=a[y0:y1,x0:x1].astype('float32'); m=cv2.erode(m[y0:y1,x0:x1].astype('float32'),np.ones((3,3))); W,Hh=round((x1-x0)*k),round((y1-y0)*k); A=cv2.resize(m,(W,Hh),interpolation=cv2.INTER_AREA); C=cv2.resize(a*m[...,None],(W,Hh),interpolation=cv2.INTER_AREA)/np.maximum(A,1e-3)[...,None]; b=cv2.GaussianBlur(C,(0,0),1.0); return (C+(C-b)*.75).clip(0,255),A>.5
def ring(q,al): o=np.zeros((q.shape[0]+2,q.shape[1]+2,4),'uint8'); t=np.dstack([q,al*255]).astype('uint8'); t[~al]=0; o[1:-1,1:-1]=t; s=o[...,3]>0; r=cv2.dilate(s.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8')).astype(bool)&~s; o[r]=(38,22,34,255); return o
for who,c in CFG.items():
    raw={}
    for f,src in c['frames'].items():
        if isinstance(src,str) and os.path.exists(K+src+'.png') and src not in raw: raw[src]=cut(Image.open(K+src+'.png').convert('RGB'))
    if not raw: print('缺',who); continue
    first=next(iter(c['frames'].values())); first=first if first in raw else next(iter(raw)); B={n:(lambda y,x:(y.min(),y.max()+1,x.min(),x.max()+1))(*np.where(m)) for n,(a,m) in raw.items()}; b0=B[first]; k=c['h']/(b0[1]-b0[0]); g=lambda i,f:f(b[i] for b in B.values()); foot=lambda m,b:(lambda r:(r[0]+r[-1])/2)(np.where(m[b[1]-int((b[1]-b[0])*.07):b[1]].any(0))[0])
    out={}; f0=foot(raw[first][1],b0)
    for n,(a,m) in raw.items():   # 每张都按自己的脚底对齐
        b=B[n]; kk=k*c.get('fix',{}).get(n,1); fx=foot(m,b) if n not in c.get('anchor',{}) else c['anchor'][n]; L,R=int(max(fx-b[2],b[3]-fx))+4,0; box=(b[0]-2,b[1],int(fx)-L,int(fx)+L); pad=max(0,-box[2],box[3]-a.shape[1],-box[0]); a2=np.pad(a,((pad,pad),(pad,pad),(0,0)),mode='edge'); m2=np.pad(m,pad); box=[v+pad for v in box]; C,al=small(a2,m2,kk,box); out[n]=(C,al)
    allp=np.concatenate([C[al] for C,al in out.values()]); quant(allp,c.get('colors',56)); pal=quant.pal
    done={}
    for n,(C,al) in out.items(): q=np.zeros(C.shape,'uint8'); q[al]=quant(C[al],0,pal); done[n]=ring(q,al)
    for f,src in c['frames'].items():
        name=who if f=='' else who+'_'+f
        if isinstance(src,list): base,ops=src; 
        else: base,ops=src,[]
        if base not in done: base=first
        im=done[base].copy()
        for x0,y0,x1,y1,dx,dy in ops: p=im[y0:y1,x0:x1].copy(); t=im[y0+dy:y1+dy,x0+dx:x1+dx]; s=p[...,3]>0; t[s]=p[s]
        FR[name]=(im,c.get('face',1)); eyes=c.get('eyes',{}).get(base)
        if eyes and f!='':
            e=im.copy()
            for x0,y0,x1,y1 in eyes: skin=np.percentile(e[y1+1:y1+3,x0:x1,:3].reshape(-1,3),75,axis=0); e[y0:y1,x0:x1,:3]=skin; e[y1-1,x0:x1,:3]=(58,28,34)
            FR[name+'_blink']=(e,c.get('face',1))
        elif eyes: 
            e=im.copy()
            for x0,y0,x1,y1 in eyes: skin=np.percentile(e[y1+1:y1+3,x0:x1,:3].reshape(-1,3),75,axis=0); e[y0:y1,x0:x1,:3]=skin; e[y1-1,x0:x1,:3]=(58,28,34)
            FR[name+'_blink']=(e,c.get('face',1))
for n in FR:   # 约定：图里的人一律朝右，朝左时由程序翻
    if CFG[n.split('_')[0]].get('mirror'): FR[n]=(FR[n][0][:,::-1].copy(),FR[n][1])
J={}; x=y=rh=0; W=768; uniq={}
for n in sorted(FR,key=lambda n:-FR[n][0].shape[0]):
    im,face=FR[n]; key=im.tobytes(); h,w=im.shape[:2]
    if key not in uniq:
        if x+w>W: x=0; y+=rh+1; rh=0
        uniq[key]=(x,y); x+=w+1; rh=max(rh,h)
    J[n]=dict(x=uniq[key][0],y=uniq[key][1],w=w,h=h,ax=w//2,ay=h-3,waist=int(h*.6),face=face)
A=np.zeros((y+rh,W,4),'uint8')
for n,(im,_) in FR.items(): q=J[n]; A[q['y']:q['y']+q['h'],q['x']:q['x']+q['w']]=im; Image.fromarray(im).save(KIT+n+'.png',optimize=True)
Image.fromarray(A).save(ART+'town.png',optimize=True); json.dump(J,open(ART+'town.json','w')); print(len(FR),'帧',A.shape,os.path.getsize(ART+'town.png')//1024,'KB')
