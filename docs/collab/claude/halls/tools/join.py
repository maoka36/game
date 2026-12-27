"""把大厅的四块重绘拼成整张：python join.py 灰模目录 分块目录 输出目录
重叠区先对齐明暗，再找一条「两张图最像」的弯路切开（逐行动态规划，偏爱走深色砖缝）；屋外按灰模遮罩清掉"""
import sys,os,numpy as np,cv2; from PIL import Image
B,D,O=[a+'/' for a in sys.argv[1:4]]; os.makedirs(O,exist_ok=True); N,Z,Q=1280,704,576
lab=lambda a:cv2.cvtColor((a/255).clip(0,1).astype('float32'),cv2.COLOR_RGB2LAB); rgb=lambda a:cv2.cvtColor(a.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255
G=np.array(Image.open(B+'hall_ink.png').convert('RGB').resize((N,N))).astype('float32'); room=np.array(Image.open(B+'hall_id.png').convert('RGB').resize((N,N),0))[...,2]>200
low=lambda z,m,s:cv2.GaussianBlur(z*m[...,None],(0,0),s)/(cv2.GaussianBlur(m,(0,0),s)[...,None]+1e-3)
def tile(n,x,y):
    p=D+n+'.png'; g=G[y:y+Z,x:x+Z]
    if not os.path.exists(p): print('缺',n,'先用灰模'); return g.copy()
    t=np.array(Image.open(p).convert('RGB').resize((Z,Z))).astype('float32'); m=room[y:y+Z,x:x+Z].astype('float32'); L,q=lab(t),lab(g); d=low(q,m,60)-low(L,m,60); L[...,0]+=d[...,0]*.55; L[...,1:]+=d[...,1:]*.5; return rgb(L)   # 大块明暗往灰模靠，拼起来才是一间屋
def side(a,b,m):   # a 在左 b 在右，重叠 Z-Q；m 是整条的屋内遮罩
    k=Z-Q if a.shape[1]==Z else a.shape[1]-Q; h=a.shape[0]; x0=a.shape[1]-k; A,C=a[:,x0:],b[:,:k]; mm=m[:,x0:x0+k].astype('float32'); df=lab(A)-lab(C); den=cv2.GaussianBlur(mm,(0,0),40)[...,None]; adj=cv2.GaussianBlur(df*mm[...,None],(0,0),40)/(den+1e-3)*np.clip(den*2,0,1)
    full=np.zeros((h,b.shape[1],3),'float32'); full[:,:k]=adj; fall=np.exp(-np.arange(b.shape[1]-k)/90)[None,:,None]; full[:,k:]=adj[:,-1:]*fall; b=rgb(lab(b)+full); C=b[:,:k]
    d=np.abs(lab(A)-lab(C)).sum(-1); dark=np.minimum(lab(A)[...,0],lab(C)[...,0]); c=cv2.GaussianBlur(d,(0,0),1.2)*(.35+dark/90)*mm+.02; c[:,:10]=c[:,-10:]=1e4; E=c.copy()
    for i in range(1,h): p=np.pad(E[i-1],2,constant_values=1e18); E[i]+=np.minimum.reduce([p[2:-2],p[1:-3]+.6,p[3:-1]+.6,p[:-4]+1.6,p[4:]+1.6])
    path=np.zeros(h,int); path[-1]=E[-1].argmin()
    for i in range(h-2,-1,-1): j=path[i+1]; l,r=max(0,j-2),min(k,j+3); path[i]=l+(E[i,l:r]+.6*np.abs(np.arange(l,r)-j)).argmin()
    al=(np.arange(k)[None,:]>path[:,None]).astype('float32'); al=cv2.GaussianBlur(al,(0,0),.9)[...,None]; return np.concatenate([a[:,:x0],A*(1-al)+C*al,b[:,k:]],1)
top=side(tile('hall_tl',0,0),tile('hall_tr',Q,0),room[:Z]); bot=side(tile('hall_bl',0,Q),tile('hall_br',Q,Q),room[Q:]); C=side(top.transpose(1,0,2),bot.transpose(1,0,2),room.T).transpose(1,0,2)
C[~room]=(22,20,42); Image.fromarray(C.clip(0,255).astype('uint8')).save(O+'hall.png')
if os.path.exists(D+'lamp.png'): r=np.array(Image.open(B+'lamp_id.png').convert('RGB'))[...,2]>200; a=np.array(Image.open(D+'lamp.png').convert('RGB').resize((704,704))); a[~r]=(22,20,42); Image.fromarray(a).save(O+'lamp.png')
print('好了',C.shape)
