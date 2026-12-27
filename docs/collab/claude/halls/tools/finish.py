"""把两间屋子的底图做成游戏用的图：python finish.py 灰模目录 [成稿目录]
灰模目录：shoot.cjs + ink.py 的输出；成稿目录里有 hall.png / lamp.png（2 倍）就用成稿，没有就先用灰模占位。
输出 ../play/art/<roomId>.png（底图，屋外透明）、<roomId>-occ.png（遮挡件图集）、cut.json"""
import sys,os,json,numpy as np,cv2; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); from px import quant
B=sys.argv[1]+'/'; SRC=(sys.argv[2]+'/') if len(sys.argv)>2 else ''; ART=H+'../play/art/'; os.makedirs(ART,exist_ok=True); R=json.load(open(H+'../rooms.json'))['rooms']; ids=json.load(open(B+'ids.json'))
VIEW={'royal-hall':'hall','lamp-backroom':'lamp'}; cutmeta={}
def idm(n,w,h): a=np.array(Image.open(B+n+'_id.png').convert('RGB').resize((w,h),0)).astype(int); v=np.round(a[...,0]/3).astype(int); v[a[...,2]<200]=0; return v
def pal(a,n=254): h,w=a.shape[:2]; return quant(a.clip(0,255).reshape(-1,3).astype('float32'),n).reshape(h,w,3).astype('uint8')
def ramp(a,m,stops,lo=4,hi=96):   # 只留明暗，颜色换成给定的一组
    if m.sum()<8: return
    L=cv2.cvtColor((a/255).astype('float32'),cv2.COLOR_RGB2LAB)[...,0]; v=L[m]; p,q=np.percentile(v,lo),np.percentile(v,hi); t=np.clip((v-p)/(q-p+1e-3),0,1); k=np.linspace(0,1,len(stops)); c=np.array(stops,'float32'); a[m]=np.stack([np.interp(t,k,c[:,i]) for i in range(3)],-1)
GOLD=[(38,20,26),(110,62,30),(186,120,42),(236,180,74),(255,236,160)]; SOOT=[(16,13,28),(34,28,50),(54,46,72),(78,70,98)]; GLASS=[(24,28,58),(84,122,182),(146,190,230),(206,232,248)]; NAVY=[(14,14,36),(26,38,84),(38,62,128),(62,96,170)]; ROPE=[(38,14,26),(120,30,38),(186,56,50),(232,112,84)]
def checker(a,M,r):   # 大理石棋盘格：左右两半画得深浅不一，保留各自的石纹，底色和大块光影统一
    C,S=np.cos(np.pi/10),np.sin(np.pi/10); y,x=np.mgrid[0:M.shape[0],0:M.shape[1]].astype('float32'); X,Y=x+.5+r['origin'][0]-950,(330-(y+.5+r['origin'][1]))/.5; e,n=X*C+Y*S,Y*C-X*S; f=M==ids['floor']; ce,cn=e/32,n/32; odd=(np.floor(ce)+np.floor(cn)).astype(int)%2==1
    L=cv2.cvtColor((a/255).clip(0,1).astype('float32'),cv2.COLOR_RGB2LAB); fl=f.astype('float32'); mean=cv2.GaussianBlur(L*fl[...,None],(0,0),7)/(cv2.GaussianBlur(fl,(0,0),7)[...,None]+1e-3); det=(L-mean)*np.array([.75,.6,.6],'float32'); G=cv2.cvtColor((np.array(Image.open(B+'hall_ink.png').convert('RGB').resize((M.shape[1],M.shape[0]),Image.BOX))/255).astype('float32'),cv2.COLOR_RGB2LAB)[...,0]; lo=cv2.GaussianBlur(G*fl,(0,0),16)/(cv2.GaussianBlur(fl,(0,0),16)+1e-3); lit=lo-lo[f].mean()
    base=np.where(odd[...,None],np.array([58,5.5,-9],'float32'),np.array([77,2.5,4.5],'float32')); var=((np.floor(ce)*7+np.floor(cn)*13)%5-2)*1.1; base=base.copy(); base[...,0]+=lit*.8+var; fe,fn=np.abs(ce-np.round(ce))*32,np.abs(cn-np.round(cn))*32; edge=(fe<.62)|(fn<.95); q=base+det; q[...,0]-=edge*13; q[...,0]=np.maximum(q[...,0],14); sh=L[...,0]<26; out=cv2.cvtColor(q.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; m=f&~sh; a[m]=out[m]
def cornice(a,M,r):   # 北墙顶上的线脚：两块画得不一样，统一重画一条，明暗取自旁边的石头
    C,S=np.cos(np.pi/10),np.sin(np.pi/10); f=lambda e,n,y:(950+e*C-n*S-r['origin'][0],384-.5*(e*S+n*C)-54-y-r['origin'][1]); ref=np.median(a[M==ids['wall-n']],0); rng=np.random.default_rng(3); sh=None
    for x in range(M.shape[1]):
        e=(x+r['origin'][0]-950+388*S)/C
        if not -238<=e<=236: continue
        y0,y1=f(e,388,296)[1],f(e,388,280)[1]; k=int((e+238)//72); sh=((k*37)%11-5)*1.6; joint=(e+238)%72<1.05
        for y in range(int(round(y0)),int(round(y1))+1):
            if M[y,x]!=ids['wall-n']: continue
            t=(y-y0)/(y1-y0); v=1.24 if t<.14 else 1.12 if t<.52 else .62 if t<.6 else 1.16 if t<.68 else 1.02 if t<.9 else .34; c=ref*v+sh+rng.normal(0,2.2); a[y,x]=c*(.45 if joint else 1)
def grade(rid,a,M,r):
    t=lambda *k:np.isin(M,[ids[x] for x in k]); L=cv2.cvtColor((a/255).clip(0,1).astype('float32'),cv2.COLOR_RGB2LAB)
    if rid=='royal-hall':
        wall=t('wall-n','wall-e','column','counter','plinth','floor'); m=cv2.GaussianBlur(wall.astype('float32'),(0,0),.5)[...,None]; q=L.copy(); q[...,0]=q[...,0]*1.05+3; q[...,1]+=2.0; q[...,2]=q[...,2]*.72+1.0; cy=np.clip((-L[...,2]-7)/8,0,1)*(M!=ids['floor']); q[...,1]=q[...,1]*(1-cy)+4*cy; q[...,2]=q[...,2]*(1-cy)-1*cy; q[...,0]-=cy*np.clip(q[...,0]-62,0,40)*.8; L=L*(1-m)+q*m   # 石头去掉黄绿，提亮成浅灰米色
        a=cv2.cvtColor(L.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; ramp(a,t('grille')&(np.arange(M.shape[1])[None,:]>300),GOLD); ramp(a,t('chandelier'),GOLD); ramp(a,t('queue-post'),GOLD); ramp(a,t('rope'),ROPE); ramp(a,t('cutwall'),SOOT)
        w=t('window'); hs=cv2.cvtColor(a.clip(0,255).astype('uint8'),cv2.COLOR_RGB2HSV); ramp(a,w&(hs[...,0]>85)&(hs[...,0]<125)&(hs[...,2]>90),GLASS)
        b=t('banner','crest'); gh=cv2.cvtColor(np.array(Image.open(B+'hall_ink.png').convert('RGB').resize((M.shape[1],M.shape[0]),Image.BOX)),cv2.COLOR_RGB2HSV); g=b&(gh[...,0]>12)&(gh[...,0]<34)&(gh[...,1]>90)&(gh[...,2]>60); g=(cv2.morphologyEx(g.astype('uint8'),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))>0)&b; ramp(a,g,GOLD); ramp(a,b&~g,NAVY,2,98)   # 哪里是金边哪里是蓝底，听灰模的
        u=t('runner'); g=u&(gh[...,0]>12)&(gh[...,0]<34)&(gh[...,1]>90)&(gh[...,2]>60); ramp(a,g,GOLD[1:]); ramp(a,u&~g,NAVY[:3],2,98); checker(a,M,r)
        cornice(a,M,r)
    else:   # 后屋：东墙过曝压回奶油色，整体再暖、再亮一点
        l=L[...,0]; w=t('wall-n','wall-e')&(l>58); L[...,0]=np.where(w,58+(l-58)*.62,l); L[...,1]=np.where(w,L[...,1]*.6+4.5,L[...,1]); L[...,2]=np.where(w,np.minimum(L[...,2]*.9+3,27),L[...,2])
        d=~w&~t('window-river','cutwall'); L[...,0]=np.where(d,L[...,0]*1.05+2.5,L[...,0]); L[...,1]=np.where(d,L[...,1]*1.1+1,L[...,1]); L[...,2]=np.where(d,L[...,2]*1.1+1,L[...,2])
        a=cv2.cvtColor(L.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; ramp(a,t('cutwall'),SOOT)
    return a
for rid,r in R.items():
    n=VIEW[rid]; W,Hh=r['size']; p=SRC+n+'.png'; p=p if SRC and os.path.exists(p) else B+n+'_ink.png'; a=np.array(Image.open(p).convert('RGB').resize((W,Hh),Image.BOX)).astype('float32'); a=(a+(a-cv2.GaussianBlur(a,(0,0),.8))*.6).clip(0,255); M=idm(n,W,Hh); a=grade(rid,a,M,r) if SRC and p.startswith(SRC) else a; shape=cv2.morphologyEx((M>0).astype('uint8'),cv2.MORPH_CLOSE,np.ones((5,5)))>0
    q=pal(a); rim=shape&~(cv2.erode(shape.astype('uint8'),np.ones((3,3)))>0); q[rim]=(18,14,26)
    im=Image.fromarray(np.dstack([q,shape*255]).astype('uint8')); im.save(ART+rid+'.png',optimize=True)
    occ=[]; pcs=[]
    for o in r['occluders']:
        m=np.isin(M,[ids[k] for k in o['ids']]); m=cv2.morphologyEx(m.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3)))>0; m=(cv2.dilate(m.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8'))>0)&shape
        if 'clip' in o: x=np.arange(W)[None,:]; m&=(x>=o['clip'][0])&(x<o['clip'][1])
        yy,xx=np.where(m); x0,x1,y0,y1=[int(v) for v in (xx.min(),xx.max()+1,yy.min(),yy.max()+1)]; c=np.dstack([q[y0:y1,x0:x1],m[y0:y1,x0:x1]*255]).astype('uint8'); c[c[...,3]==0]=0
        occ.append(dict(key=o['key'],tall=o.get('tall',False),x=x0,y=y0,w=x1-x0,h=y1-y0,base=o['base'])); pcs.append(c)
    AW=max(512,max(o['w'] for o in occ)); x=y=rh=0
    for o in sorted(occ,key=lambda t:-t['h']):
        if x+o['w']>AW: x=0; y+=rh+1; rh=0
        o['sx'],o['sy']=x,y; x+=o['w']+1; rh=max(rh,o['h'])
    A=np.zeros((y+rh,AW,4),'uint8')
    for o,c in zip(occ,pcs): A[o['sy']:o['sy']+o['h'],o['sx']:o['sx']+o['w']]=c
    Image.fromarray(A).save(ART+rid+'-occ.png',optimize=True); cutmeta[rid]=occ; print(rid,os.path.basename(p),len(occ),'件遮挡',[os.path.getsize(ART+rid+s)//1024 for s in ('.png','-occ.png')],'KB')
json.dump(cutmeta,open(ART+'cut.json','w'))
