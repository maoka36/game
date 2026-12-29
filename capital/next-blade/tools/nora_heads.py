"""诺拉第二轮新脸：E 长波浪发箍 F 栗色侧马尾 G 酒红短发 H 橙色大卷半扎。待主创挑选，未接进游戏。
python3 nora_heads.py 在当前目录出 sheet2.png"""
from PIL import Image, ImageDraw, ImageFilter
import math, sys
FOLK=str(__import__('pathlib').Path(__file__).resolve().parents[2]/'royal/play/art/folk.png')
W,H,Z=64,122,8; OX,OY=4,10            # room round the 55x112 cell
hx=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))+(255,)
INK=hx('#24121c')
HAIR=dict(K='#4a1712',D='#7d2a12',d='#a8410f',m='#d2641a',l='#ee8a2c',h='#ffb45a')
SK=dict(b='#fde8d4',l='#fff4e6',d='#f6cbb0',e='#dc9c80',r='#f7ab93',f='#e8b292')
class L:
    def __init__(s): s.im=Image.new('RGBA',(W*Z,H*Z)); s.d=ImageDraw.Draw(s.im)
    def P(s,pts): return [((x+OX)*Z,(y+OY)*Z) for x,y in pts]
    def poly(s,pts,c): s.d.polygon(s.P(pts),fill=hx(c))
    def oval(s,x,y,rx,ry,c): (a,b),(e,f)=s.P([(x-rx,y-ry),(x+rx,y+ry)]); s.d.ellipse((a,b,e,f),fill=hx(c))
    def small(s):
        # premultiplied box shrink, hard edge
        a=s.im.convert('RGBa').resize((W,H),Image.BOX).convert('RGBA'); p=a.load()
        for y in range(H):
            for x in range(W):
                r,g,b,q=p[x,y]; p[x,y]=(r,g,b,255) if q>=120 else (0,0,0,0)
        return a
def curve(pts,n=14):
    q=[pts[0]]+list(pts)+[pts[-1]]; out=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]
        for k in range(n):
            t=k/n; out.append(tuple(.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in (0,1)))
    return out+[pts[-1]]
def ribbon(l,c,w,col,off=0,a=0,b=1,start=.55,end=0.05):
    n=len(c); L1=[];R1=[]
    for i,(x,y) in enumerate(c):
        t=i/(n-1)
        if t<a or t>b: continue
        x0,y0=c[max(0,i-1)]; x1,y1=c[min(n-1,i+1)]; dx,dy=x1-x0,y1-y0; m=math.hypot(dx,dy) or 1; nx,ny=-dy/m,dx/m
        u=(t-a)/(b-a); k=(start+(1-start)*min(1,u*3)) if u<.34 else 1-(1-end)*((u-.34)/.66)**1.7
        k*=w/2; L1.append((x+nx*(off+k),y+ny*(off+k))); R1.append((x+nx*(off-k),y+ny*(off-k)))
    if len(L1)>1: l.poly(L1+R1[::-1],col)
def lock(l,pts,w,tone='m',lit=1,side=-1,start=.55,end=.05,edge='D'):
    """One strand: dark edge, body, a light band where the lamp catches it."""
    T={'m':('m','l','h','d'),'d':('d','m','l','D'),'D':('D','d','m','K'),'l':('l','h','h','m')}[tone]; c=curve(pts)
    ribbon(l,c,w+1.5,HAIR[edge],0,start=start,end=end+.1); ribbon(l,c,w,HAIR[T[0]],0,start=start,end=end)
    ribbon(l,c,w*.42,HAIR[T[3]],-side*w*.26,.12,.95,start=.2)
    if lit: ribbon(l,c,w*.4,HAIR[T[1]],side*w*.2,.06,.7,start=.2); 
    if lit>1: ribbon(l,c,w*.24,HAIR[T[2]],side*w*.2,.16,.42,start=.2)
# ---- hair. back goes behind the body, front over the face ----
def plug(im):
    # small skin holes inside the hair read as dirt, so close them
    p=im.load(); seen=set()
    for y in range(H):
        for x in range(W):
            if p[x,y][3] or (x,y) in seen: continue
            comp=[];st=[(x,y)];seen.add((x,y))
            while st:
                a,b=st.pop(); comp.append((a,b))
                for i,j in ((1,0),(-1,0),(0,1),(0,-1)):
                    q=(a+i,b+j)
                    if 0<=q[0]<W and 0<=q[1]<H and not p[q][3] and q not in seen: seen.add(q); st.append(q)
            if len(comp)<24:
                for a,b in comp: p[a,b]=hx(HAIR['D'])
    return im
def bow(l,x,y,c=('#0f5558','#1f8a84','#6fd6c0')):
    for s in (-1,1): l.poly([(x,y),(x+s*4.4,y-2.8),(x+s*5,y+2.2)],c[0]); l.poly([(x+s*.6,y),(x+s*3.9,y-1.9),(x+s*4.3,y+1.4)],c[1]); l.poly([(x+s*1.4,y-.4),(x+s*3.7,y-1.6),(x+s*3.8,y-.5)],c[2])
    l.poly([(x-.6,y+.6),(x-2.8,y+5.4),(x-.6,y+4.8)],c[1]); l.poly([(x+.6,y+.6),(x+2.6,y+5.4),(x+3.4,y+3.8)],c[0]); l.oval(x,y,1.3,1.4,c[2])
def body():
    c=Image.open(FOLK).convert('RGBA').crop((75,0,130,112)); p=c.load(); o=Image.new('RGBA',(W,H)); q=o.load()
    for y in range(37,112):
        for x in range(55):
            if y<44:
                r,g,b,a=p[x,y]; hairy=r>g*1.9 and r>60 and x>14
                if y<40 and not(x<15) and not(25<=x<=35 and y>=38): continue
                if hairy or (y<41 and x>=36): continue
            q[x+OX,y+OY]=p[x,y]
    return o
def BODYCOL():
    # collar back over the neck
    o=Image.new('RGBA',(W,H)); b=body().crop((OX+20,OY+40,OX+37,OY+46)); o.paste(b,(OX+20,OY+40)); return o
def edge_out(im):
    s=im.copy(); p=im.load(); q=s.load()
    for y in range(1,H-1):
        for x in range(1,W-1):
            if q[x,y][3] and y<OY+58 and any(not q[x+i,y+j][3] for i,j in((1,0),(-1,0),(0,1),(0,-1))) and sum(q[x,y][:3])<330 : p[x,y]=INK
    return im
RAMP={'copper':['#2b0c12','#6b1c12','#a83a10','#dd661a','#f79436','#ffc870'],
 'chestnut':['#1f0f14','#4a2219','#7a4022','#a8652f','#d09248','#f2c67c'],
 'wine':['#1d0a16','#4a1022','#7d1c2c','#ad3436','#d95c48','#f79a72'],
 'orange':['#331008','#82290d','#c04f12','#ea7a1e','#fea63c','#ffd57c']}
IR={'green':('#0c3b38','#1f7d62','#8fdc86'),'amber':('#5a2412','#c0701c','#ffd05a'),'blue':('#14305c','#2f73a8','#8fd6ee'),'hazel':('#3c2f12','#8c7a26','#e2d468')}
def ramp(n): HAIR.update(dict(zip('KDdmlh',RAMP[n])))
def crisp(im,extra=()):
    pal=[hx(c) for c in list(HAIR.values())+list(extra)]; p=im.load()
    for y in range(H):
        for x in range(W):
            if p[x,y][3]:
                q=p[x,y]; p[x,y]=min(pal,key=lambda c:(c[0]-q[0])**2+1.4*(c[1]-q[1])**2+(c[2]-q[2])**2)
    return im
CX,CY,RX,RY=27.4,17.4,15.6,15.6
def E_(u,v): return (CX+RX*u,CY+RY*v)
def skull(f,part,side,n,w,tones,t0=0,t1=1,drop=.35,lit=1):
    for i in range(n):
        t=t0+(t1-t0)*i/max(1,n-1); s=side; P0=(part[0]+s*.6,part[1]+t*2.4)
        lock(f,[P0,E_(s*(.60-.18*t),-.80+.26*t),E_(s*(.93-.2*t),-.2+.1*t),E_(s*(.92-.12*t),drop)],w,tones[i%len(tones)],lit if i%2 else 2,side=s,start=.8,end=.5,edge='K' if i%2==0 else 'D')
def dome2(f,x0=17,x1=36.6,y=19):
    c=[E_(math.cos(a),math.sin(a)) for a in [math.pi*(1+k/16) for k in range(17)]]
    f.poly(c+[E_(1,.3),(x1,CY+RY*.3),(x1,y-3),(32,y-6),(23,y-6),(x0,y-3),(x0,CY+RY*.3),E_(-1,.3)],HAIR['d'])
SKN=dict(b='#fcefdf',m='#fadcc2',r='#f8b8a0',d='#ee937c',e='#c96f5c')
ROW={y:(17,36) for y in range(15,32)}; ROW.update({31:(17,35),32:(18,35),33:(19,34),34:(21,32),35:(24,29)})
EYES2={'bright':(['..KKKK.','.KKKKKK','KKww11K','KpwwKK1','.p1KK2p','..2332.','..ttt..'],['.KKKK...','KKKKKKK.','K11ww1KK','1KKww1pK','p2KK12p.','.23332..','..ttt...']),
 'gentle':(['..KKKK.','.KKKKKK','KKww11K','KpwwKK1','kp1KK2p','..2332.','..ttt..'],['.KKKK...','KKKKKKK.','K11ww1KK','1KKww1KK','p2KK12pk','.23332..','..ttt...']),
 'calm':(['..tttt.','.KKKKKK','KKww11K','KpwwKK1','.p1KK2p','..2332.','..ttt..'],['.tttt...','KKKKKKK.','K11ww1KK','1KKww1pK','p2KK12p.','.23332..','..ttt...']),
 'joy':(['.......','.......','..KKKK.','.KK..KK','.K.....','.......','.......'],['........','........','.KKKK...','KK..KKK.','.....KK.','........','........']),
 'shut':(['.......','.......','.......','K.....K','.KKKKK.','.......','.......'],['........','........','........','K.....KK','.KKKKK..','........','........'])}
def face2(o,mood):
    im=Image.new('RGBA',(W,H)); p=im.load(); S={k:hx(v) for k,v in SKN.items()}
    def P(x,y,c): p[OX+x,OY+y]=c
    n=L(); n.poly([(27.4,33),(33.6,32),(33.4,38),(34.6,41),(29,42.4),(26.4,40.2),(27.6,37)],SKN['m']); n.poly([(27,33),(34,32),(33.7,36.6),(30,37.6),(27.4,37)],SKN['d']); im.alpha_composite(n.small())
    for y,(a,b) in ROW.items():
        for x in range(a,b+1): P(x,y,S['b'])
    # warmth down the middle, light on brow, cheek line and chin
    for y,a,b in ((24,24,27),(25,23,27),(26,22,28),(27,22,29),(28,19,33),(29,18,34),(30,21,31)):
        for x in range(a,b+1): P(x,y,S['m'])
    for x in (24,25): P(x,27,S['b'])
    for x,y in ((18,29),(19,29),(20,29),(18,30),(19,30),(20,30),(21,29)): P(x,y,S['r'])
    for x,y in ((31,29),(32,29),(33,29),(34,29),(32,30),(33,30),(34,30),(34,28)): P(x,y,S['r'])
    for y in range(20,32): P(36,y,S['m'])
    for x,y in ((36,31),(35,32),(34,33),(33,33),(32,34),(31,34)): P(x,y,S['r'])
    for x,y in ((29,35),(28,35)): P(x,y,S['m'])
    for x in range(17,37):
        for y in range(15,20): P(x,y,S['m'])
        P(x,20,S['m'])
    P(25,28,S['r']); P(26,28,S['d'])                      # nose
    i1,i2,i3=IR[o['iris']]; C=dict(K=hx(o.get('lash','#2a0f16')),k=hx('#8a5040'),w=(255,255,255,255),p=hx('#d9d3e2'),g=hx('#8d8390'),t=hx('#c79a84'),**{'1':hx(i1),'2':hx(i2),'3':hx(i3)})
    e='joy' if mood=='grin' else o['eye']; l,r=EYES2[e]
    for rows,x0 in ((l,17),(r,28)):
        for j,q in enumerate(rows):
            for i,ch in enumerate(q):
                if ch!='.': P(x0+i,21+j,C[ch])
    M=hx('#a85f55'); R=hx('#ec8672'); O=hx('#8c3036'); Tt=hx('#fff7ee')
    if mood=='smile': q=[(23,31,M),(24,32,M),(25,32,M),(26,32,M),(27,32,M),(28,31,M),(25,33,R),(26,33,R)] if o.get('lip') else [(23,31,M),(24,32,M),(25,32,R),(26,32,R),(27,32,M),(28,31,M)]
    elif mood=='talk': q=[(23,31,M),(28,31,M)]+[(x,31,Tt) for x in range(24,28)]+[(24,32,O),(25,32,R),(26,32,R),(27,32,O),(25,33,M),(26,33,M)]
    else: q=[(x,31,O) for x in range(23,29)]+[(x,32,Tt) for x in range(24,28)]+[(23,32,O),(28,32,O),(24,33,O),(25,33,R),(26,33,R),(27,33,O)]
    for x,y,c in q: P(x,y,c)
    if o.get('mole'): P(34,28,hx('#7a4036'))
    if o.get('freckle'):
        for x,y in ((19,28),(21,30),(23,29),(29,29),(31,30),(33,28)): P(x,y,hx('#eeb092'))
    return im
def brows(im,o,mood):
    p=im.load(); c=hx(o['brow']); u=1 if mood!='smile' else 0; y=o.get('by',18)-u
    for x,yy in ((18,1),(19,0),(20,0),(21,0),(22,1)): p[OX+x,OY+y+yy]=c
    for x,yy in ((29,1),(30,0),(31,0),(32,0),(33,0),(34,1)): p[OX+x,OY+y+yy]=c
def wave(l,x,y,w,h,n,d,t,lit=2,amp=2,end=.2,edge='K',sl=0):
    pts=[(x+sl*min(1,k/4.5)+d*amp*math.sin(math.pi*n*k/9),y+h*k/9) for k in range(10)]; lock(l,pts,w,t,lit,side=-d,start=.8,end=end,edge=edge)
def fringe(f,rows):
    for pts,w,t,li in rows: pts=[(x,y-(2.6 if 15<y<20 else 0)) for x,y in pts]; lock(f,pts,w,t,li,start=.7,end=.04,edge='K')
TEAL=('#0b3b44','#15707a','#3fb3a8','#9be6d2')
def hE(b,f,top):  # 长波浪，青绿发箍
    b.poly([(12.6,14),(42.6,14),(46.4,34),(45,48),(38,51),(33,44),(22,44),(16,49),(9.4,44),(9.6,28)],HAIR['D'])
    wave(b,14,14,6.4,33,2.2,-1,'d',amp=1.8,sl=-3); wave(b,41,14,6.6,36,2.2,1,'d',amp=1.8,sl=3.6); wave(b,39.4,24,5.4,27,1.8,-1,'D')
    dome2(f); skull(f,(26,2.6),1,5,4.6,'dm',drop=.34); skull(f,(26,2.6),-1,4,4.6,'md',drop=.34)
    wave(f,14.6,12,5,34,2.4,-1,'m',amp=1.6,sl=-2.4); wave(f,15.6,23,3.4,15,1.5,-1,'d',amp=1.4); wave(f,40.8,12,5.4,37,2.5,1,'m',amp=1.6,sl=2.4); wave(f,39,22,4,22,1.7,1,'d',amp=1.5)
    fringe(f,[([(26,7.6),(20,10),(16.6,14),(15.6,22)],4.8,'m',2),([(27,7.6),(24,11),(20.6,14.6),(18,18.6)],4.8,'d',1),([(27.4,7.4),(27,12),(24.6,15.6),(21.4,18.4)],4.6,'m',2),([(27.6,7.4),(31,11),(31,15),(28,18.6)],4.4,'d',1),([(28,7.2),(34,10),(35.4,14),(33.4,18.4)],4.4,'m',2),([(28.4,7),(37,10),(39,15),(38.4,22.6)],4.6,'m',1)])
    def band(t):
        c=curve([(13.4,12.6),(16.4,7.9),(21.4,5.4),(27.6,4.7),(33.6,5.4),(38.6,8),(41.4,12.6)]); ribbon(t,c,2.9,TEAL[0],start=.9,end=.9); ribbon(t,c,2,TEAL[1],start=.9,end=.9); ribbon(t,c,.9,TEAL[2],-.4,.08,.92,start=.7,end=.7)
    top.append(band)
def hF(b,f,top):  # 栗色低侧马尾，搭在肩前
    b.poly([(12.4,14),(42.6,14),(43.6,30),(38,37),(18,36),(12.4,30)],HAIR['D'])
    dome2(f); skull(f,(31,2.4),1,4,4.6,'dm',drop=.42); skull(f,(31,2.4),-1,6,4.8,'md',drop=.34)
    lock(f,[(42,20),(43.2,27),(42.4,33),(40.4,37)],5.4,'d',2,end=.7,edge='K')
    wave(f,14,19,3.8,18,1.4,-1,'m',amp=1.2,end=.05); wave(f,16.4,21,2.2,9,1.2,-1,'d',1,amp=.5,end=.05)
    for a in ((44.4,38,5.6,22,1.5,1,'d'),(37.6,38,5,20,1.4,-1,'d'),(41,37,6.4,25,1.7,1,'m')): wave(f,*a,amp=1.6,end=.08)
    fringe(f,[([(31,4),(36,7.6),(39.4,14),(38.8,23)],4.8,'m',2),([(31,4.6),(34.6,9),(36.4,14),(36.4,19.4)],3.6,'d',1),([(30.6,4),(21,7),(15.6,13),(14.6,22)],5.2,'m',2),([(30.8,4.6),(24.6,8.8),(18.8,13.4),(16.8,19.2)],4.8,'d',1),([(31,5),(28,10),(23.6,14.4),(18.8,18.4)],4.8,'m',2),([(31.2,5.4),(30.8,10.4),(28,15),(23.4,18.6)],4.2,'d',2)])
    def tie(t):
        bow(t,41,37.6)
    top.append(tie)
def hG(b,f,top):  # 酒红齐颌卷，一侧别到耳后，金耳坠
    b.poly([(12,14),(42.6,14),(45,28),(41,37.4),(17,37.4),(10.4,30)],HAIR['D'])
    dome2(f); skull(f,(22,2.6),1,6,4.8,'dm',drop=.3); skull(f,(22,2.6),-1,4,4.4,'md',drop=.34)
    for a in ((12.4,18,5.6,19,1.3,-1,'m'),(15.4,22,3.6,14.4,1.2,-1,'d')): wave(f,*a,amp=1.8,end=.35)
    lock(f,[(41.6,17),(44.4,24),(44,31),(39.6,37.4)],6.4,'d',2,side=1,end=.4,edge='K'); lock(f,[(42.6,18),(45.8,25),(46,31),(43.4,35.4)],3.6,'m',2,side=1,end=.1,edge='K')
    fringe(f,[([(22,4),(17.4,8),(15,14),(14.8,23)],4.6,'m',2),([(22.4,4.6),(20.4,9.6),(18.4,14),(17.6,18.6)],3.4,'d',1),([(22.6,4),(25,9),(25,14),(22.2,18.8)],4.6,'d',1),([(23,3.8),(29,8),(31,13),(28.4,18.6)],5,'m',2),([(23.4,3.6),(33,7.4),(36.6,12.6),(35.4,18.8)],4.8,'d',2),([(24,3.2),(36,6.4),(40.4,12.6),(40.6,20)],4.6,'m',2)])
    def ear(t):
        t.oval(37.8,25.4,2,3,SKN['m']); t.oval(38,25.4,1,1.7,SKN['d']); t.oval(38.2,30,1.2,1.6,'#e8a92e'); t.oval(38,29.6,.7,.8,'#fff0a8')
    top.append(ear)
def hH(b,f,top):  # 橙色大卷，半扎
    b.poly([(14,12),(41,12),(47,32),(45,43),(37,45),(20,43),(10,42),(8.6,32)],HAIR['D'])
    wave(b,14,10,7,33,2.8,-1,'d',amp=2,end=.25,sl=-5); wave(b,41.4,10,7.4,35,2.8,1,'d',amp=2,end=.25,sl=5); wave(b,41.6,20,6,26,2.2,-1,'D'); wave(b,13.6,24,5,21,2,1,'D')
    b.oval(37.6,3.8,6.6,5.6,HAIR['D']); lock(b,[(32,5),(34,-.6),(40,-.8),(43.4,4)],4.6,'m',2,end=.5,edge='K'); lock(b,[(35,6),(38,2.6),(42,4),(43,8)],4,'d',2,end=.4,edge='K')
    dome2(f); skull(f,(26,2.4),1,5,4.6,'dm',drop=.2); skull(f,(26,2.4),-1,5,4.6,'md',drop=.24)
    wave(f,15,9,5.6,31,3,-1,'m',amp=1.6,sl=-4); wave(f,15,21,3.8,17,2,-1,'d',amp=1.5); wave(f,40.4,9,6,33,3,1,'m',amp=1.7,sl=3.8); wave(f,39.4,20,4.4,20,2.1,1,'d',amp=1.6)
    fringe(f,[([(26,3.4),(19,7),(15.6,13),(15,22)],4.8,'m',2),([(26,4),(22.6,9),(19.4,13.6),(17.8,18.8)],4.4,'d',1),([(26.2,3.6),(26.6,9),(25,14),(21.8,18.4)],4.6,'m',2),([(26.6,3.4),(31,8),(32,13.4),(29.6,18.6)],4.8,'d',2),([(27,3),(35.4,7),(38.6,13),(38.4,22.6)],5,'m',2)])
OPT2={'E':dict(name='长波浪发箍',hair=hE,ramp='copper',iris='green',eye='gentle',mole=1,brow='#8a2c14'),'F':dict(name='栗色侧马尾',hair=hF,ramp='chestnut',iris='amber',eye='calm',brow='#6b3a20',lash='#1f0f14'),'G':dict(name='酒红短卷',hair=hG,ramp='wine',iris='hazel',eye='gentle',mole=1,brow='#7d1c2c',lash='#1d0a16'),'H':dict(name='橙色大卷半扎',hair=hH,ramp='orange',iris='green',eye='bright',freckle=1,brow='#a8481a')}
def ed(l,col=INK):
    g=Image.new('RGBA',(W,H)); s=l.load(); q=g.load()
    for y in range(1,H-1):
        for x in range(1,W-1):
            if not s[x,y][3] and any(s[x+i,y+j][3] for i,j in((1,0),(-1,0),(0,1),(0,-1))): q[x,y]=col
    g.alpha_composite(l); return g
def build2(k,mood='smile'):
    o=OPT2[k]; ramp(o['ramp']); b,f,top=L(),L(),[]; o['hair'](b,f,top); im=Image.new('RGBA',(W,H)); K=hx(HAIR['K'])
    im.alpha_composite(ed(crisp(b.small()))); im.alpha_composite(body()); im.alpha_composite(face2(o,mood)); im.alpha_composite(BODYCOL())
    im.alpha_composite(plug(ed(plug(crisp(f.small())),K))); brows(im,o,mood)
    for t in top: l=L(); t(l); im.alpha_composite(ed(l.small(),hx('#1a0c14')))
    return edge_out(im)
if __name__=='__main__':
    out=Image.new('RGBA',(4*460,1010),(90,90,110,255))
    for i,k in enumerate(OPT2):
        im=build2(k); a=im.crop((OX+5,OY-6,OX+51,OY+48)); out.alpha_composite(a.resize((a.width*10,a.height*10),0),(i*460,0)); out.alpha_composite(im.resize((W*4,H*4),0),(i*460+20,540))
        for j,m in enumerate(('talk','grin')): t=build2(k,m).crop((OX+8,OY-3,OX+46,OY+40)); out.alpha_composite(t.resize((t.width*4,t.height*4),0),(i*460+290,570+j*200))
    out.convert('RGB').save('sheet2.png')
