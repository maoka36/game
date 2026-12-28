"""艾琳：把立绘拆成身子、近侧手臂、佩剑三层，分别出帧，剑可以单独换掉。用法：python eileen.py
输出 ../play/art/eileen.png、eileen.json。身子和手臂同一组帧号，剑挂在 hip 锚点上，跟着身子起伏。"""
import os,sys,json,numpy as np,cv2; from math import sin,cos,pi,radians as rad; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H+'../../pixel/tools'); import rig; from px import cut,quant
RAW=H+'raw/'; rig.RAW=RAW; U=rig.U; K=114/585; N=12; STRIDE=58
op=lambda n:np.array(Image.open(RAW+n+'.png').convert('RGB')).astype('float32')
def ramp(a,m,stops,lo=3,hi=97):
    L=a[m]@np.array([.3,.59,.11],'float32'); p,q=np.percentile(L,lo),np.percentile(L,hi); t=np.clip((L-p)/(q-p+1e-3),0,1); k=np.linspace(0,1,len(stops)); c=np.array(stops,'float32'); a[m]=np.stack([np.interp(t,k,c[:,i]) for i in range(3)],-1)
def pmask(P,s=(640,512)): z=np.zeros(s,'uint8'); cv2.fillPoly(z,[np.array(P,'int32')],1); return z>0
STEEL=[(30,30,44),(74,80,100),(128,138,158),(198,208,222)]; LEATHER=[(26,14,18),(62,34,30),(98,58,42),(138,88,58)]
ARM=[(176,214),(200,210),(204,232),(202,262),(191,290),(183,310),(170,348),(169,402),(152,408),(134,374),(136,336),(146,268),(164,258),(180,240)]
SHIELD=[(300,212),(388,196),(402,240),(412,330),(404,440),(396,492),(372,482),(336,440),(322,400),(306,330),(298,262)]
def fix_front(t,face='eileen_d'):
    if face!='eileen_d': f=op(face); z=pmask([(196,20),(306,20),(306,136),(262,146),(196,136)]); t.a[z]=f[z]
    m=pmask([(340,222),(390,222),(390,272),(340,272)])&(t.a[...,0]>170)&(t.a[...,2]>90)&(t.a[...,1]<80); t.m[cv2.dilate(m.astype('uint8'),np.ones((3,3)))>0]=False   # 盾上的缺口是透的
    e=pmask([(312,250),(362,250),(362,322),(312,322)])&(t.a.min(-1)>200); g=cv2.dilate(e.astype('uint8'),np.ones((5,5)))>0; t.a[g]=(142,148,160)   # 盾面换成干净的塔形徽
    for P in ([(324,316),(350,312),(348,278),(326,282)],[(322,282),(330,280),(330,268),(322,270)],[(334,280),(341,278),(341,266),(334,268)],[(345,278),(353,276),(353,264),(345,266)]): cv2.fillPoly(t.a,[np.array(P,'int32')],(236,240,246))
def front(face): t=rig.Art('eileen_d',K,248,612,W=132,H=146,fix=lambda s:fix_front(s,face)); return t
A=front('eileen_s'); D=front('eileen_d')
def arm_cel(t,up,bend,body=(0,0),sy=1,arm=ARM,sh=(190,222),el=(182,284),flip=False,dark=1):
    c=rig.Cel(t); s=-1 if flip else 1; m=t.poly(arm); lo=m&(np.mgrid[0:640,0:512][0]>el[1]-14); hi=m&(np.mgrid[0:640,0:512][0]<el[1]+12); u=rad(up); lx,ly=el[0]-sh[0],el[1]-sh[1]; e=(sh[0]+lx*cos(u)-ly*sin(u),sh[1]+lx*sin(u)+ly*cos(u))
    c.put(lo,el,e,up+bend,1,sy,px=body,dark=dark); c.put(hi,sh,sh,up,px=body,dark=dark); return c
bobs=[1,2,1,0,0,0]
# ── 朝左走（四分之三侧）：腿用近侧那条钢靴，斗篷下摆往后飘 ──
def side_body(t,p,still=False):
    body=t.drop(t.m,ARM); torso=t.drop(body,[(0,300),(196,300),(214,470),(300,476),(372,470),(372,640),(0,640)])|t.poly([(196,292),(306,292),(306,320),(196,320)],body)|t.poly(SHIELD,body); flap=t.drop(body,[(0,476),(150,470),(150,528),(182,528),(182,494),(206,480),(300,486),(306,506),(312,530),(372,530),(372,640),(0,640)]); flap&=np.mgrid[0:640,0:512][0]>296
    boot=t.poly([(198,484),(246,484),(244,560),(240,592),(158,600),(156,584),(198,560)]); shaft=t.poly([(198,484),(248,484),(242,572),(202,572)]); shoe=t.poly([(202,556),(242,556),(242,594),(158,602),(154,584)]); z=np.zeros_like(t.m)
    r=dict(art=t,stride=STRIDE,reach=.92,torso=torso,flap=flap,flap_y=330,fl=.055,shoulder=(190,222),elbow=(182,284),u0=0,f0=0,upper=z,fore=z,hip=(250,452),ah=24,heel=16,ball=44,L=(62,66),lw=(46,42,40),cloth=((40,44,60),(92,98,116),(150,160,178)),foot=dict(ankle=(222,574),a0=2,s0=2,shaft=shaft,shoe=shoe))
    return rig.side(r,p,still=still)
def side_arm(t,p,still=False):
    q=(p*2)%1; b=(0,bobs[int(q*6+.01)%6]) if not still else (0,0); s=-cos(2*pi*p); return arm_cel(t,(6+15*s) if not still else 0,(6+10*max(0,-cos(2*pi*(p-.055)))) if not still else 0,b)
# ── 朝下走：同一张立绘，两只靴子上下交替 ──
def down_rig(t):
    body=t.drop(t.m,ARM); torso=t.drop(body,[(0,300),(196,300),(214,470),(300,476),(372,470),(372,640),(0,640)])|t.poly([(196,292),(306,292),(306,320),(196,320)],body)|t.poly(SHIELD,body); flap=t.drop(body,[(0,476),(150,470),(150,528),(182,528),(182,494),(206,480),(300,486),(306,506),(312,530),(372,530),(372,640),(0,640)]); flap&=np.mgrid[0:640,0:512][0]>296; z=np.zeros_like(t.m)
    b0=t.poly([(196,484),(250,484),(244,594),(156,602),(154,584),(196,560)]); b1=t.poly([(290,500),(334,522),(338,600),(310,618),(286,612),(292,576),(284,520)])
    return dict(art=t,torso=torso,flap=flap,flap_y=330,sway=1,boots=[dict(m=b0,cuff=(222,488)),dict(m=b1,cuff=(312,520))],hips=[222,306],hip_y=440,lw=(42,40),cloth=((40,44,60),(92,98,116),(150,160,178)),arms=[dict(m=z,s=(0,0)),dict(m=z,s=(0,0))])
def down_arm(t,p,still=False):
    q=(p*2)%1; b=(0,0) if still else ((1 if .08<p<.42 else -1 if .58<p<.92 else 0),bobs[int(q*6+.01)%6]); v=0 if still else cos(2*pi*(p+.5-.03)); return arm_cel(t,-3*v,5*max(0,v),b,1-.1*abs(v))
# ── 背影：斗篷沿用背面稿，手臂和盾取正面稿镜像，肩宽对得上正面 ──
def back_art():
    f=op('eileen_d'); fm=cut(Image.open(RAW+'eileen_d.png').convert('RGB'))[1]; tmp=type('T',(),{})(); tmp.a=f.copy(); tmp.m=fm.copy(); fix_front(tmp); f,fm=tmp.a,tmp.m
    def fx(t):
        a,m=t.a,t.m; y,x=np.mgrid[0:640,0:512]; boots=m&(y>519)&((x<206)|(x>296)); legs=boots|(m&(y>519)); ramp(a,legs,[(34,34,48),(84,90,110),(136,146,166),(200,208,222)],3,90)
        for x0,x1,cx in ((126,214,182),(294,384,326)):   # 原稿靴子太宽，收到正面稿的宽度
            w=int((x1-x0)*.7); pa=cv2.resize(a[520:606,x0:x1],(w,86),interpolation=cv2.INTER_AREA); pm=cv2.resize(m[520:606,x0:x1].astype('uint8'),(w,86),interpolation=cv2.INTER_NEAREST)>0; m[520:606,x0:x1]=False; q=a[520:606,cx-w//2:cx-w//2+w]; q[pm]=pa[pm]; m[520:606,cx-w//2:cx-w//2+w]=pm
        m&=~pmask([(0,150),(172,176),(180,270),(172,360),(160,470),(0,470)])&~pmask([(512,150),(338,178),(330,262),(338,360),(352,470),(512,470)])
        for P,dx,dark in ((SHIELD,0,.62),):   # 盾在左臂外侧，从背后看是里面，压暗、露一截边
            z=pmask(P)&fm; fa,fz=f[:,::-1],z[:,::-1]; M=np.float32([[1,0,-14],[0,1,18]]); fa=cv2.warpAffine(fa.copy(),M,(512,640),flags=0); fz=cv2.warpAffine(fz.astype('uint8'),M,(512,640),flags=0)>0; put=fz&~m; a[put]=fa[put]*dark; m|=put
        for flip,ox in ((True,0),(False,-0)):   # 肩甲
            z=pmask([(158,214),(168,184),(190,158),(206,186),(200,214)])&fm; fa,fz=(f[:,::-1],z[:,::-1]) if flip else (f,z); M=np.float32([[1,0,-8 if flip else 6],[0,1,14]]); fa=cv2.warpAffine(fa.copy(),M,(512,640),flags=0); fz=cv2.warpAffine(fz.copy().astype('uint8'),M,(512,640),flags=0)>0; cl=pmask([(168,170),(344,170),(330,264),(178,264)])&m; put=fz&~cl; a[put]=fa[put]; m|=put
    return rig.Art('eileen_u',114/572,256,600,W=132,H=146,fix=fx)
B=back_art(); FL=type('F',(),{})()
def back_rig(t):
    y=np.mgrid[0:640,0:512][0]; b0=t.poly([(150,520),(212,520),(208,604),(130,604),(132,560)]); b1=t.poly([(296,520),(350,520),(380,560),(380,604),(298,604)]); body=t.m&~((y>519)); z=np.zeros_like(t.m)
    return dict(art=t,torso=body&(y<300),flap=body&(y>=296),flap_y=300,sway=1,boots=[dict(m=b0,cuff=(180,524)),dict(m=b1,cuff=(326,524))],hips=[196,316],hip_y=470,lw=(42,40),cloth=((40,44,60),(92,98,116),(150,160,178)),arms=[dict(m=z,s=(0,0)),dict(m=z,s=(0,0))])
F2=rig.Art('eileen_d',114/572,256,600,W=132,H=146,fix=lambda s:(fix_front(s),setattr(s,'a',cv2.warpAffine(s.a[:,::-1].copy(),np.float32([[1,0,6],[0,1,10]]),(512,640),flags=0)),setattr(s,'m',cv2.warpAffine(s.m[:,::-1].astype('uint8').copy(),np.float32([[1,0,6],[0,1,10]]),(512,640),flags=0)>0)))
MIR=lambda P:[(511-x+6,y+10) for x,y in P]
def up_arm(p,still=False):
    q=(p*2)%1; b=(0,0) if still else ((1 if .08<p<.42 else -1 if .58<p<.92 else 0),bobs[int(q*6+.01)%6]); v=0 if still else cos(2*pi*(p+.5-.03)); return arm_cel(F2,3*v,-5*max(0,v),b,1-.1*abs(v),arm=MIR(ARM),sh=MIR([(190,222)])[0],el=MIR([(182,284)])[0])
# ── 出帧 ──
FR=[]; add=lambda n,c:FR.append((n,c))
R=down_rig(D); BR=back_rig(B)
add('side',side_body(A,0,True)); add('side_arm',side_arm(A,0,True)); add('down',rig.depth(R,0,still=True)); add('down_arm',down_arm(D,0,True)); add('up',rig.depth(BR,0,True,still=True)); add('up_arm',up_arm(0,True))
add('look',rig.depth(down_rig(D),0,still=True)); add('look_side',rig.depth(down_rig(A),0,still=True)); add('hilt_arm',arm_cel(D,14,-34,sy=.86)); add('hilt1_arm',arm_cel(D,8,-18,sy=.92))
for i in range(N): p=i/N; add(f'side{i}',side_body(A,p)); add(f'side{i}_arm',side_arm(A,p)); add(f'down{i}',rig.depth(R,p)); add(f'down{i}_arm',down_arm(D,p)); add(f'up{i}',rig.depth(BR,p,True)); add(f'up{i}_arm',up_arm(p))
px_=np.concatenate([c.c[::6,::6][c.al[::6,::6]>0] for _,c in FR]); quant(px_[::max(1,len(px_)//60000)],72); PAL=quant.pal; P={}
W,Hh=132,146; FX,FY=W//2,Hh-rig.FOOT
for n,c in FR:
    a=c.done(PAL); ys,xs=np.where(a[...,3]>0); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; P[n]=[a[y0:y1,x0:x1],int(FX-x0),int(FY-y0)]
# 眨眼
def blink(n,boxes):
    a,ax,ay=P[n]; b=a.copy()
    for x0,y0,x1,y1 in boxes: X0,X1,Y0,Y1=[int(round(v)) for v in ((x0-248)*K+ax,(x1-248)*K+ax,(y0-612)*K+ay,(y1-612)*K+ay)]; sk=np.percentile(b[Y1+1:Y1+3,X0:X1,:3].reshape(-1,3),70,axis=0); b[Y0:Y1,X0:X1,:3]=sk; b[Y1-1,X0:X1,:3]=(58,24,26)
    P[n+'_blink']=[b,ax,ay]
blink('look',[(218,76,240,98),(246,76,270,98)])
# ── 佩剑：鞘、护手、青绳橙穗 ──
s=op('sword_patrol'); m=cut(Image.open(RAW+'sword_patrol.png').convert('RGB'))[1]; y,x=np.mgrid[0:320,0:640]; bl=m&(x>270); ramp(s,bl,LEATHER); tip=m&(x>592); ramp(s,tip,STEEL); band=m&(x>404)&(x<420); ramp(s,band,STEEL); ys,xs=np.where(m); X0,X1=xs.min(),xs.max(); cyv=int(np.median(ys[(xs>300)&(xs<500)]))
def sword(length,ang,name,colors=26,box=70):
    k=length/(X1-X0)*U; gx,gy=172,cyv   # 锚点 = 护手
    M=np.array([[cos(rad(ang))*k,-sin(rad(ang))*k*1.15,0],[sin(rad(ang))*k,cos(rad(ang))*k*1.15,0]],'float32'); M[0,2]=box*U-M[0,0]*gx-M[0,1]*gy; M[1,2]=box*U-M[1,0]*gx-M[1,1]*gy; sz=(box*2*U,box*2*U)
    al=cv2.warpAffine(m.astype('float32'),M,sz,flags=cv2.INTER_AREA); c=cv2.warpAffine(s,M,sz,flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); sm=lambda q:cv2.resize(q,(box*2,box*2),interpolation=cv2.INTER_AREA); aa=sm(al); C=sm(c*al[...,None])/np.maximum(aa,1e-3)[...,None]; C=(C+(C-cv2.GaussianBlur(C,(0,0),1))*.7).clip(0,255); o=np.zeros((box*2,box*2,4),'uint8'); v=aa>.42; o[v,:3]=quant(C[v],colors); o[v,3]=255; g=cv2.dilate(v.astype('uint8'),np.array([[0,1,0],[1,1,1],[0,1,0]],'uint8')).astype(bool)&~v; o[g]=(38,22,34,255)
    ys2,xs2=np.where(o[...,3]>0); a,b,c0,d=ys2.min(),ys2.max()+1,xs2.min(),xs2.max()+1; P[name]=[o[a:b,c0:d],int(box-c0),int(box-a)]
for i,d in enumerate((-4,0,4)): sword(48,54+d,f'sword_side{i}'); sword(48,118+d,f'sword_up{i}')
sword(210,0,'sword_big',48,230)
# ── 图集 ──
x=y=rh=0; AW=1024; J={}
for n in sorted(P,key=lambda n:-P[n][0].shape[0]):
    a,ax,ay=P[n]; h,w=a.shape[:2]
    if x+w>AW: x=0; y+=rh+1; rh=0
    J[n]=dict(x=x,y=y,w=w,h=h,ax=ax,ay=ay); x+=w+1; rh=max(rh,h)
Z=np.zeros((y+rh,AW,4),'uint8')
for n,q in J.items(): Z[q['y']:q['y']+q['h'],q['x']:q['x']+q['w']]=P[n][0]
xy=lambda q,cx=248,gy=612,k=K:[round((q[0]-cx)*k,1),round((q[1]-gy)*k,1)]
def bob(d,i): p=i/N; b=bobs[int((p*2)%1*6+.01)%6]; return [(1 if .08<p<.42 else -1 if .58<p<.92 else 0) if d!='side' else 0,b]
meta=dict(frames=J,steps=N,stride=STRIDE,size=dict(height=114,ay=114),face=dict(side=-1),anchors=dict(hip=dict(side=xy((197,318)),down=xy((197,318)),up=xy((356,322),256,600,114/572)),hand=dict(side=xy((152,386)),down=xy((152,386)),hilt=xy((158,300))),shield=xy((356,350))),bob={d:[bob(d,i) for i in range(N)] for d in ('side','down','up')},order=dict(side=['body','arm','sword'],down=['body','arm','sword'],up=['sword','body','arm'],hold=['body','sword','arm']),duration=dict(turn=.07,settle=.16,hilt=[.18,1.5,.18],look=1.6))
Image.fromarray(Z).quantize(255,method=Image.FASTOCTREE,dither=0).save(H+'../play/art/eileen.png',optimize=True); json.dump(meta,open(H+'../play/art/eileen.json','w'),separators=(',',':')); print(len(P),'帧',Z.shape,os.path.getsize(H+'../play/art/eileen.png')//1024,'KB')
if len(sys.argv)>1:   # 预览
    def comp(d,i,hil=False):
        o=Image.new('RGBA',(132,150)); b=d+(str(i) if i is not None else ''); bx=J; bo=meta['bob'][d][i] if i is not None else [0,0]; h=meta['anchors']['hip'][d]
        def put(n,x,y): q=J[n]; im=Image.fromarray(P[n][0]); o.alpha_composite(im,(int(x-q['ax']),int(y-q['ay'])))
        for l in meta['order']['hold' if hil else d]:
            if l=='body': put(b,66,134)
            if l=='arm': put('hilt_arm' if hil else b+'_arm',66,134)
            if l=='sword': put('sword_'+('up' if d=='up' else 'side')+'1',round(66+h[0]+bo[0]),round(134+h[1]+bo[1]))
        return o
    V=Image.new('RGB',(132*13,150*3+230),(104,108,140))
    for r_,d in enumerate(('side','down','up')):
        for i in range(-1,N): q=comp(d,None if i<0 else i); V.paste(q,((i+1)*132,r_*150),q)
    q=comp('down',None,True); V.paste(q,(0,460),q); g=Image.fromarray(P['sword_big'][0]); V.paste(g,(200,500),g); V.save(sys.argv[1])
