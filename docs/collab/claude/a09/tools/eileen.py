"""艾琳（二号短发）的行走、停步、转身和手势。底稿是 ../../eileen/raw/ 的四张，只读；手势底稿在 ../raw/。
出图分四层：身体、右臂、左臂、盾。剑不在图里，只给锚点，由外面画。用法：python tools/eileen.py"""
import os,sys,json; sys.dont_write_bytecode=True
H=os.path.dirname(os.path.abspath(__file__)); UP=H+'/../../'; sys.path[:0]=[UP+'pixel/tools',H]
import numpy as np,cv2,rig; from rig import *; from px import quant; from PIL import Image
RAWS=(UP+'eileen/raw/',H+'/../raw/'); OUTDIR=H+'/../cast/eileen/'
K=113/570; N=12; STRIDE=50; NAVY=((18,20,44),(34,40,76),(54,62,108)); INK=(10,6,14)
def art(name,cx,gy,k=K,fix=None):
    def clean(t):   # 抠底残留的洋红
        a=t.a; z=(a[...,0]>a[...,1]+45)&(a[...,2]>a[...,1]+18)&(a[...,2]>a[...,0]*.42)&(a[...,0]>a[...,2]*1.12); a[z]=(30,24,46)
        if fix: fix(t)
    rig.RAW=next(r for r in RAWS if os.path.exists(r+name+'.png')); return Art(name,k,cx,gy,W=150,H=150,fix=clean)
def big(m):
    n,l,st,_=cv2.connectedComponentsWithStats(m.astype('uint8')); return l==1+st[1:,4].argmax()
def fillp(t,P,c,only=None):
    z=np.zeros(t.m.shape,'uint8'); cv2.fillPoly(z,[np.array(P,'int32')],1); z=z>0
    if only is not None: z&=only
    t.a[z]=c; t.m[z]=True
# ── 侧面（朝左，近侧是她的左手） ─────────────────
ARM_S=[(246,236),(262,246),(290,262),(300,250),(303,285),(300,305),(284,358),(281,385),(268,410),(250,408),(242,390),(244,362),(250,350),(252,305),(256,280)]
CAPE_S=[(229,196),(240,187),(268,183),(290,192),(300,210),(302,236),(306,248),(290,268),(262,254),(238,220),(228,210)]
def side_art():
    def fix(t):
        z=np.zeros(t.m.shape,'uint8'); cv2.fillPoly(z,[np.array(ARM_S,'int32')],1); z=cv2.dilate(z,np.ones((5,5)))>0
        t.arm=t.a.copy(); t.armm=t.m.copy()
        fillp(t,[(236,230),(296,230),(294,290),(236,290)],(150,152,168),z); fillp(t,[(270,230),(296,230),(294,290),(274,290)],(106,108,128),z)
        fillp(t,[(236,286),(296,288),(298,304),(236,304)],(88,48,38),z); fillp(t,[(222,306),(299,304),(312,330),(302,420),(284,368),(246,366)],(238,238,246),z)
        fillp(t,[(240,368),(284,368),(301,436),(236,436)],(32,38,74),z)
        for P in ([(246,367),(284,367),(300,430)],[(236,286),(294,287)],[(236,304),(298,305)],[(296,250),(294,288),(299,305),(312,330)]): cv2.polylines(q:=np.zeros(t.m.shape,'uint8'),[np.array(P,'int32')],False,1,3); t.a[(q>0)&z]=INK
    t=art('side',262,601,fix=fix); m=t.m
    t.legs=dict(shaft=t.poly([(222,442),(262,446),(286,464),(294,500),(290,530),(284,572),(240,572),(243,545),(236,500),(238,490),(224,470)]),shoe=t.poly([(243,548),(284,556),(286,603),(196,603),(198,588),(236,566)]))
    # 近侧小腿左边还露着远侧那只：抠掉
    t.legs['shaft']&=~t.poly([(228,490),(243,490),(246,560),(236,566),(228,560)]); t.legs['shaft']|=t.line([(243,488),(246,520),(246,560)],4)&t.poly([(238,480),(250,480),(250,566),(238,566)])
    t.top=t.poly([(0,0),(512,0),(512,306),(0,306)])
    t.skirt=t.poly([(190,296),(300,300),(290,366),(308,442),(180,446)]); t.cloak=t.poly([(284,300),(320,300),(380,520),(300,560),(290,520),(270,438),(302,434),(282,366)])
    return t
def shoe_foot(p,A,f):
    p%=1; ang=key(p,[(0,20),(.09,0),(.38,0),(ST,-34),(.68,-44),(.86,4),(1,20)])
    if p<ST: x,l=lerp(A,-A,p/ST),0
    else: u=(p-ST)/(1-ST); x=lerp(-A,A,.5-.5*cos(pi*u)); l=22*sin(pi*u)**1.3
    return ang,x,l
BOB=[1,1,0,0,0,0]; LAG=[0,1,1,0,0,-1]
def side(t,p,amt=1.,drift=0.):
    """amt 步幅 0–1：停步时收小。返回 {body,l,r}；l 近侧（左臂），r 远侧（右臂），各出近、远两版明暗"""
    q=(p*2)%1; bob=round(BOB[int(q*6+.01)%6]*(amt>.5)); lag=LAG[int(q*6+.01)%6]*amt; b=(0,bob); A=STRIDE*ST/2/t.k*amt; ank=(265,566); ah=601-566; c=Cel(t)
    def leg(pp,off,dark):
        ang,x,l=shoe_foot(pp,A,None); ang*=amt; l*=amt; X,Y=262-x+off,566-l; pv=-38 if ang<0 else 16; a=rad(ang); X,Y=X+pv+(-pv*cos(a)+ah*sin(a)),Y+ah+(-pv*sin(a)-ah*cos(a))
        hp=(262+off*.4,370+bob/t.k); K_,F=ik(hp,(X,Y),92,106,-1); sh=deg(atan2(K_[0]-F[0],F[1]-K_[1])); d=dark if dark==1 else (dark,dark*.98,dark*1.1)
        c.limb([hp,K_],(62,48),[tuple(v*dark for v in q) for q in NAVY]); c.put(t.legs['shoe'],ank,F,ang,dark=d); c.put(t.legs['shaft'],ank,F,sh+4,dark=d)
    w=sin(4*pi*(p-.10)); open_=abs(cos(2*pi*p))*amt
    c.put(t.cloak,warp=sway(t,lambda X,Y:(np.clip(Y-330,0,200)*(.05*amt+.045*w*amt+drift),np.clip(Y-440,0,90)*-.05*max(0,w)*amt)),px=b)
    leg(p+.5,-3,.68); leg(p,3,1)
    c.put(t.skirt,warp=sway(t,lambda X,Y:(np.clip(Y-310,0,140)*np.clip((X-245)/55,-1,1)*(.16*open_)+np.clip(Y-310,0,140)*.02*w*amt,0*X)),px=b)
    c.put(t.top,warp=sway(t,lambda X,Y:(np.clip((X-292)/30,0,1)*np.clip((Y-90)/60,0,1)*(Y<172)*lag*4,-np.clip((X-292)/30,0,1)*np.clip((Y-90)/60,0,1)*(Y<172)*lag*4)),px=b)
    out=dict(body=c); keep=(t.a,t.m)
    def arm(ph,gain,cape,dark):
        e=Cel(t); s0,s1=-cos(2*pi*ph),-cos(2*pi*(ph-.06)); up=(3+20*s0)*gain*amt+1; be=(8+13*max(0,s1))*gain*amt; t.a=t.arm; M=t.armm
        up_=t.poly([(240,232),(306,232),(306,300),(300,312),(250,306)],M)&t.poly(ARM_S,M); fo=t.poly([(248,290),(302,296),(300,312),(286,360),(284,412),(238,412),(240,358),(250,340)],M)&t.poly(ARM_S,M)
        S=(274,232); E_=(278,298); u=rad(up); lx,ly=E_[0]-S[0],E_[1]-S[1]; ee=(S[0]+lx*cos(u)-ly*sin(u),S[1]+lx*sin(u)+ly*cos(u)); d=dark if dark==1 else (dark,dark*.98,dark*1.08)
        e.put(fo,E_,ee,up+be,dark=d,px=b); e.put(up_,S,None,up,dark=d,px=b)
        if cape: e.put(t.poly(CAPE_S,M),px=b,dark=d)
        t.a,t.m=keep; hx,hy=264-ee[0]*0,392; a2=rad(up+be); vx,vy=262-E_[0],385-E_[1]; e.hand=(ee[0]+vx*cos(a2)-vy*sin(a2),ee[1]+vx*sin(a2)+vy*cos(a2)+bob/t.k); vx,vy=264-E_[0],335-E_[1]; e.fore=(ee[0]+vx*cos(a2)-vy*sin(a2),ee[1]+vx*sin(a2)+vy*cos(a2)+bob/t.k); e.ang=up+be; return e
    out['near']=arm(p+.5,1,True,1); out['nearS']=arm(p+.5,.34,True,1); out['far']=arm(p,1,False,.7); out['farS']=arm(p,.34,False,.7); out['bob']=(0,bob); return out
# ── 正面、背面 ─────────────────────────────
def mirror(P,cx=252.5): return [(2*cx-x,y) for x,y in P]
ARM_D=[(166,236),(204,236),(203,262),(198,288),(184,318),(166,362),(164,406),(153,426),(126,396),(126,352),(138,298),(150,262)]; CAPE_D=[(206,195),(224,214),(214,228),(150,272),(158,246),(174,214),(190,198)]
def down_art():
    t=art('front',252,600); m=t.m; t.armR=t.poly(ARM_D); t.armL=t.poly(mirror(ARM_D)); t.capeR=t.poly(CAPE_D); t.capeL=t.poly(mirror(CAPE_D))
    body=t.drop(t.drop(m,ARM_D),mirror(ARM_D))|t.capeR|t.capeL; t.top=t.poly([(0,0),(512,0),(512,322),(0,322)],body); t.lin=t.poly([(158,440),(350,440),(350,515),(158,515)],body)&~t.poly([(180,440),(330,440),(320,446),(190,446)],body)
    coat=t.poly([(200,316),(306,316),(340,430),(372,512),(352,530),(332,440),(312,448),(190,448),(174,440),(158,530),(136,512),(168,420)],body); t.skirt=coat; t.boots=[t.poly([(188,450),(232,450),(232,490),(218,560),(218,585),(204,602),(168,602),(170,590),(190,560),(186,490)]),t.poly(mirror([(188,450),(232,450),(232,490),(218,560),(218,585),(204,602),(168,602),(170,590),(190,560),(186,490)]))]
    t.lin&=~(t.boots[0]|t.boots[1]); t.linfill=t.lin; return t
def up_art():
    t=art('back',252,602); m=t.m; aL=[(140,262),(176,240),(184,262),(178,300),(170,330),(160,368),(154,398),(147,420),(126,396),(126,352),(138,298)]
    t.armL=t.poly(aL); t.armR=t.poly(mirror(aL,253)); body=t.drop(t.drop(m,aL),mirror(aL,253)); body|=t.poly([(140,262),(176,190),(200,205),(190,238),(176,246)])|t.poly(mirror([(140,262),(176,190),(200,205),(190,238),(176,246)],253)); t.top=t.poly([(0,0),(512,0),(512,300),(0,300)],body)
    t.skirt=big(t.poly([(120,290),(386,290),(390,536),(118,536)],body))&~(t.poly([(174,527),(216,532),(216,560),(174,560)],body)|t.poly([(288,532),(332,527),(332,560),(288,560)],body))
    b=[(174,524),(216,530),(210,570),(208,606),(156,606),(158,572),(180,562)]; t.boots=[t.poly(b),t.poly([(286,530),(332,524),(328,562),(354,574),(352,606),(294,606),(296,570)])]; return t
def depth_(t,p,up=False,amt=1.,drift=0.):
    q=(p*2)%1; bob=round(BOB[int(q*6+.01)%6]*(amt>.5)); lag=LAG[int(q*6+.01)%6]*amt; sx=(1 if .10<p<.40 else -1 if .60<p<.90 else 0)*(amt>.5)*0; b=(sx,bob); s=-1 if up else 1; F=4.6/t.k*amt; c=Cel(t); w=sin(2*pi*(p-.05))*amt; w2=sin(4*pi*(p-.1))*amt
    def leg(i,pp):
        pp%=1; cx,cy=((210,470),(295,470))[i] if not up else ((195,530),(310,530))[i]
        if pp<ST: y,l=lerp(1,-1,pp/ST),0
        else: u=(pp-ST)/(1-ST); y=lerp(-1,1,.5-.5*cos(pi*u)); l=sin(pi*u)**1.2
        dy=s*F*y-l*5/t.k*amt; k=1+.045*s*y*amt; inn=-(cx-252)*.16*amt; toe=key(pp,[(0,0),(.4,0),(ST,1),(.74,1),(.92,0),(1,0)])*amt; cu=(cx+inn,cy+dy)
        def go(): c.limb([(cx+inn*.5,405+bob/t.k),(cu[0],cu[1]+4)],(52,46),NAVY,hi=-.26); c.put(t.boots[i],(cx,cy),cu,0,k,k*(1-.12*toe*(1 if s>0 else -.5)),dark=1-.14*max(0,-s*y)*amt)
        return cy+dy,go
    legs=sorted([leg(0,p),leg(1,p+.5)],key=lambda q:q[0])
    if not up: c.put(t.lin,(252,440),None,0,1,1.0,warp=sway(t,lambda X,Y:(np.clip(Y-440,0,90)*.10*w,np.clip(Y-440,0,90)*.05*w2)),px=b)
    for _,g in legs: g()
    y0=320 if not up else 300; c.put(t.skirt,warp=sway(t,lambda X,Y:(np.clip(Y-y0,0,220)*(.05*w)+np.clip(Y-y0,0,220)*np.sign(X-252)*(.012*w2+drift),np.clip(Y-y0,0,220)*-.02*abs(w))),px=b)
    c.put(t.top,warp=sway(t,lambda X,Y:(0*X,-np.clip((np.abs(X-252)-52)/24,0,1)*np.clip((Y-110)/50,0,1)*(Y<188)*lag*5)),px=b)
    def arm(m,cape,pp,o,gain):
        v=cos(2*pi*(pp-.03))*amt*gain; S=(182 if o<0 else 323,238); near=v*s; e=Cel(t); ang=o*(-4.5*v if v>0 else -2*v)*s; sy=1-.13*abs(v)
        e.put(m,S,None,ang,1,sy,dark=1 if near>-.3 else .86,px=b)
        if cape is not None: e.put(cape,px=b)
        hx,hy=(145 if o<0 else 360),385; vx,vy=hx-S[0],(hy-S[1])*sy; a=rad(ang); e.hand=(S[0]+vx*cos(a)-vy*sin(a),S[1]+vx*sin(a)+vy*cos(a)+bob/t.k); vy=(335-S[1])*sy; vx=(158 if o<0 else 347)-S[0]; e.fore=(S[0]+vx*cos(a)-vy*sin(a),S[1]+vx*sin(a)+vy*cos(a)+bob/t.k); e.ang=ang; return e
    oR=-1 if not up else 1; cR,cL=(t.capeR,t.capeL) if not up else (None,None)
    return dict(body=c,r=arm(t.armR,cR,p+.5,oR,1),l=arm(t.armL,cL,p,-oR,1),lS=arm(t.armL,cL,p,-oR,.3),bob=(0,bob))
# ── 盾 ────────────────────────────────
def shields():
    t=art('three',425,600,k=113/718); P=[(361,352),(416,346),(405,324),(412,324),(436,378),(447,402),(458,392),(470,345),(472,318),(487,315),(528,532),(500,552),(444,575),(403,573)]; m=t.poly(P); m&=~((t.a[...,0]>200)&(t.a[...,1]<120)&(t.a[...,2]>120)); out={}
    for n,sx,ang,dark in (('side',1,10.8,1),('far',.96,10.8,.74),('down',.62,8,1),('up',.42,12,.62),('guard',1,9,1)):
        c=Cel(t); c.put(m,(444,445),(425,400),ang,sx,1,dark=dark if dark==1 else (dark,dark,dark*1.12)); out['shield_'+n]=c
    return out

# ── 手势：只取右臂和右肩披肩 ───────────────────────
CAPE_R=[(206,195),(224,214),(214,228),(150,272),(158,246),(174,214),(190,198)]
GEST=dict(hold=[(134,204),(155,199),(168,206),(167,228),(160,238),(161,248),(176,262),(182,284),(192,276),(202,262),(204,284),(192,300),(186,312),(172,318),(158,314),(146,300),(136,270),(130,240)])
FORE=(4,1.32)     # 扶剑：小臂往剑柄那边伸一点
ANCH=dict(hold=(152,216),hilt=(258,312),salute=(250,250))
if os.path.exists(OUTDIR+'arms.json'): GEST.update({k:[tuple(q) for q in v] for k,v in json.load(open(OUTDIR+'arms.json')).items()})
def gestures(d):
    out={}; c=Cel(d); c.put(d.armR,(182,238),None,-5,1,.76); c.put(d.capeR); out['reach']=c
    for n,P in GEST.items():
        if n.endswith('_fore'): continue
        t=art('ei_'+n,252,600); c=Cel(d); c.put(t.poly(P),art=t); n+'_fore' in GEST and c.put(t.poly(GEST[n+'_fore']),(143,292),None,FORE[0],FORE[1],1,art=t); None if n=='salute' else c.put(d.capeR) if n!='hold' else c.put(d.capeR&~d.poly([(100,150),(178,150),(178,300),(100,300)])); out[n]=c
    return out
def main():
    from cast import Pack,load,trim
    import strokes as S_
    s,d,u,sh=side_art(),down_art(),up_art(),shields(); tr=art('ei_turn',245,604,k=113/573); L={}; W=dict(side=[],down=[],up=[]); r1=lambda t,p:[round((p[0]-t.cx)*t.k,1),round((p[1]-t.gy)*t.k,1)]
    def take(name,dirn,f,t):
        if dirn=='side':
            for k,q in (('',f['body']),('_nl',f['nearS']),('_nr',f['near']),('_fl',f['farS']),('_fr',f['far'])): L[name+k]=q
            return dict(bob=f['bob'][1],nl=r1(t,f['nearS'].fore),fl=r1(t,f['farS'].fore),nr=r1(t,f['near'].hand),fr=r1(t,f['far'].hand))
        for k,q in (('',f['body']),('_l',f['lS']),('_r',f['r'])): L[name+k]=q
        return dict(bob=f['bob'][1],l=r1(t,f['lS'].fore),r=r1(t,f['r'].hand))
    for i in range(N): W['side'].append(take(f'side{i}','side',side(s,i/N),s)); W['down'].append(take(f'down{i}','down',depth_(d,i/N),d)); W['up'].append(take(f'up{i}','up',depth_(u,i/N,True),u))
    still=dict(side=take('side','side',side(s,.25,0),s),down=take('down','down',depth_(d,0,amt=0),d),up=take('up','up',depth_(u,0,True,0),u))
    for i,v in enumerate((-.13,.05)): L[f'side_stop{i}']=side(s,.25,0,v)['body']; L[f'down_stop{i}']=depth_(d,0,False,0,-v*.35)['body']; L[f'up_stop{i}']=depth_(u,0,True,0,-v*.35)['body']
    c=Cel(tr); c.put(tr.m); L['turn']=c; L.update({'arm_'+k:v for k,v in gestures(d).items()}); L.update(sh)
    P=np.concatenate([q.c[::6,::6][q.al[::6,::6]>0] for q in L.values()]).astype('float32'); quant(P[::max(1,len(P)//50000)],80); pal=quant.pal; pk=Pack(); F={}; IM={}
    for n,q in L.items(): a=q.done(pal); IM[n]=a; t,x,y=trim(a); F[n]=dict(i=pk.add(t),w=t.shape[1],h=t.shape[0],ax=int(a.shape[1]//2-x),ay=int(a.shape[0]-FOOT-y))
    for n in sh: F[n]['ay']-=round(200*113/718)     # 盾以自己的中心为锚点
    views={}; faces=load('eileen','parts')
    if faces:
        for v,sl in faces.VIEWS.items():
            base=IM[v]; V=views[v]=dict(brow={},eyes={},mouth={})
            for slot in V:
                for n,ops in sl[slot].items():
                    b=S_.paint(base,ops); df=(b!=base).any(-1)
                    if not df.any(): V[slot][n]=0; continue
                    p=np.zeros_like(b); p[df]=b[df]; t,x,y=trim(p); V[slot][n]=dict(i=pk.add(t),w=t.shape[1],h=t.shape[0],ax=int(75-x),ay=int(150-FOOT-y))
    pos=pk.save(OUTDIR+'art.png',W=512)
    def fill(o):
        if isinstance(o,dict):
            if 'i' in o: o['x'],o['y']=pos[o.pop('i')]
            for q in o.values(): fill(q)
    J=dict(id='eileen',height=113,faces_left=True,steps=N,stride=STRIDE,frames=F,walk=W,still=still,views=views,hand={k:r1(d,ANCH[k]) for k in ANCH},hip=dict(side=r1(s,(232,322)),down=r1(d,(292,338)),up=r1(u,(176,338)),turn=[2,-50]))
    fill(J); json.dump(J,open(OUTDIR+'art.json','w'),separators=(',',':'),default=int); print(len(pk.im),'块',os.path.getsize(OUTDIR+'art.png'),'字节'); return IM
if __name__=='__main__': main()
