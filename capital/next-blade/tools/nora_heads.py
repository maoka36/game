from PIL import Image, ImageDraw, ImageFilter
import math, sys
FOLK=str(__import__('pathlib').Path(__file__).resolve().parents[2]/'royal/play/art/folk.png')  # 诺拉四版新头：A 短卷 B 长卷 C 侧辫 D 盘发。待主创挑选，未接进游戏。python3 nora_heads.py 出 sheet.png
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
EL={'calm':['..KKK..','kKKKKK.','Kv1w1vk','.1wPP1v','.2PPP2v','.23332.','..uuu..'],
    'soft':['.......','..KKKK.','KKkkkKk','Kv1w11v','.2wPP2v','.23332.','..uuu..'],
    'joy': ['.......','.......','..KKK..','.K...K.','K.....K','.......','.......'],
    'shut':['.......','.......','.......','K.....K','.KKKKK.','.......','.......']}
ER={'calm':['..KKKK..','.KKKKKKk','kv1w11vK','v1wPP11.','v2PPPP2.','.233332.','..uuuu..'],
    'soft':['........','.KKKKK..','kKkkkKKK','v11w11vK','v2wPP12.','.233332.','..uuuu..'],
    'joy': ['........','........','..KKKK..','.K....K.','K......K','........','........'],
    'shut':['........','........','........','K......K','.KKKKKK.','........','........']}
IRIS={'amber':('#6b2f16','#b8661f','#ffc65c'),'green':('#0f4a3e','#2a8a62','#9be08a'),'hazel':('#4f3a18','#8f7a2c','#e6cf6a')}
MOUTH={'smile':(23,32,['c.....c','.cclcc.','..lll..']),'talk':(23,31,['cCCCCCc','.CtttC.','..rrr..','...g...']),'grin':(23,31,['cCCCCCc','CtttttC','.CrrrC.','..ggg..'])}
BROW={'soft':([(17.6,20.4),(19.6,19.3),(23,19.9)],[(28.8,19.9),(32,19.1),(35,20.5)]),'up':([(17.6,19.5),(19.8,18.3),(23,19.2)],[(28.8,19.2),(32,18.1),(35,19.7)])}
def face(o,mood='smile'):
    l=L(); s=SK
    # neck, then the face: full at the cheek, a soft small chin
    l.poly([(27.6,31),(34,31),(33.6,38),(35,41),(29,42.4),(26.4,40.4),(28,37.4)],s['d']); l.poly([(28,34),(34,33),(33.8,36.4),(29,37.8)],s['e'])
    f=curve([(16.9,18),(16.8,24),(17.5,28.4),(19.4,32.2),(22.6,35),(25.4,36.3),(27.8,35.9),(31.4,33.6),(34.6,30),(36,25.5),(36.3,18),(32,12),(22,12)],10)
    l.poly(f,s['b'])
    c=l.im.copy(); m=c.getchannel('A')
    l2=L(); l2.poly([(35.2,18),(38,18),(38,32),(28,38),(27.4,36.4),(32,33.2),(34.4,29.6)],s['d']); l2.poly([(15,12),(38,12),(38,19.4),(31,20.4),(25,18.8),(18.6,20.8),(15,24)],s['d'])
    l2.oval(24,24.6,3.2,2,s['l'])
    fm=Image.new('L',c.size); ImageDraw.Draw(fm).polygon(l.P(f),fill=255); l.im.paste(l2.im,(0,0),Image.composite(l2.im.getchannel('A'),Image.new('L',c.size),fm))
    if o.get('ear'): l.oval(37,26,1.9,3,s['d']); l.oval(37,26.2,1,1.9,s['r'])
    jaw=curve([(36,26),(34.6,30),(31.4,33.6),(27.8,35.9),(25.4,36.3)],10); ribbon(l,jaw,1.1,'#cf8b6c',0,start=.6,end=.4)
    im=l.small(); p=im.load()
    ir=IRIS[o['iris']]; C=dict(K=hx('#2b1016'),k=hx('#6e3324'),w=(255,255,255,255),v=hx('#eee6e6'),P=hx('#22101a'),u=hx('#eeb99e'),c=hx('#a04a40'),l=hx('#e0776a'),g=hx('#f8cdb4'),C=hx('#7c2c30'),M=hx('#7c2c30'),t=hx('#fffaf2'),r=hx('#ea8274'))
    for i in (1,2,3): C[str(i)]=hx(ir[i-1])
    def put(x,y,rows):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch!='.' : p[OX+x+i,OY+y+j]=C[ch]
    ey=o.get('ey',22); e='joy' if mood=='grin' else o['eye']
    # blush first, so lashes sit on it
    for x,y in ((18,30),(19,30),(20,30),(19,29),(20,29),(21,30)): p[OX+x,OY+y]=hx('#f9c0a6')
    for x,y in ((31,30),(32,30),(33,30),(32,29),(33,29),(34,29),(34,28)): p[OX+x,OY+y]=hx('#f7b79d')
    if o.get('freckle'):
        for x,y in ((19,31),(21,31),(23,30),(30,31),(32,31),(29,30)): p[OX+x,OY+y]=hx('#e9a986')
    put(17,ey,EL[e]); put(28,ey,ER[e])
    p[OX+24,OY+29]=hx('#eeb096'); p[OX+25,OY+30]=hx('#e39a80'); p[OX+25,OY+28]=hx('#fff4e6')
    x,y,r=MOUTH[mood]; put(x,y,r)
    up=1 if mood!='smile' else 0; B1,B2=hx('#8f3f1c'),hx('#c98058')
    for x,y,c in ((17,20,B2),(18,19,B1),(19,19,B1),(20,19,B1),(21,19,B1),(22,20,B1),(23,20,B2),(28,20,B2),(29,20,B1),(30,19,B1),(31,19,B1),(32,19,B1),(33,19,B1),(34,20,B1),(35,21,B2)): p[OX+x,OY+y-up]=c
    return im
# ---- hair. back goes behind the body, front over the face ----
def crown(f,px,top,lx,rx,base,dome,n=(7,9)):
    """Strands from the parting down both sides of the skull."""
    f.poly(curve(dome,8),HAIR['d'])
o_top=[]
def hair(o):
    o_top.clear(); b,f=L(),L(); o['hair'](b,f); return b.small(),plug(quant(f.small(),32))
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
def dome(f,pts): f.poly(curve(pts+[pts[0]],10),HAIR['d'])
def curl(l,x,y,w,h,n,dir=1,tone='m',lit=2,amp=2.2,end=.25):
    """A hanging curl: an S that swings n times."""
    pts=[(x+dir*amp*math.sin(math.pi*k*n/8),y+h*k/8) for k in range(9)]; lock(l,pts,w,tone,lit,end=end)
def cap(f,px=24,top=1.4,left=12,right=43.5,yl=21,yr=22,vol=1):
    # parted at px, combed down to both temples
    dome(f,[(px,top),(left+6.4,top+3.8),(left+1.4,top+10),(left-.4,yl),(16.2,yl-1),(18.4,15),(px+1,10.5),(32,13.6),(37,17.4),(38.6,yr),(right,yr),(right-1.2,top+10),(right-6.2,top+3.8),((px+right)/2,top+.4)])
    for i in range(6):   # right side, back to front
        t=i/5; lock(f,[(px+.8,top+1+t*1.2),((px+right)/2+1-t*2,top+2.2+t*3.2),(right-2.6-t*4.6,top+8+t*3.4),(right-1.8-t*3,yr-1+t*1)],4.2,'d' if i%2==0 else 'm',2 if i in (1,3) else 1,side=1,end=.4)
    for i in range(4):
        t=i/3; lock(f,[(px-.4,top+1+t*1.4),((px+left)/2+.6+t*1.4,top+2.8+t*2.4),(left+2+t*2.2,top+9+t*2.2),(left+1.6+t*1.4,yl-1+t*.4)],3.8,'m' if i%2 else 'd',2 if i==1 else 1,side=-1,end=.4)
def bangs(f,px,rows):
    for pts,w,t,li in rows: lock(f,pts,w,t,li,end=.05)
def hairA(b,f):  # 蓬松短卷：现在的发型，画出一缕缕卷
    b.poly([(12,14),(45,14),(47,30),(41,37.6),(18,37.4),(10,31)],HAIR['D'])
    for a in [(12.4,9,6,24,2.1,-1,'d'),(44.4,8,6.6,26,2.1,1,'d'),(41,18,6,20,1.8,1,'D')]: curl(b,*a,1,end=.12)
    cap(f,24,.6,11,45.6,20,20)
    for a in [(12.4,10,5,24,2.7,-1,'m',2),(14.4,20,3.6,15.6,1.9,-1,'d',2),(44.2,9,6,25,2.6,1,'m',2),(41.4,17,5,20,2.1,1,'d',2),(38.8,20,3.6,14.4,1.9,1,'m',2)]: curl(f,*a,end=.08,amp=1.4)
    bangs(f,24,[([(24.6,3),(19,6),(15.4,12),(14.4,20)],4.6,'m',2),([(24.6,3.2),(22.6,7.6),(19.4,12),(18.2,17.2)],4,'d',1),([(24.4,3),(26.6,7.4),(25.6,12),(23,17)],4.2,'m',2),([(25,2.8),(31,6.6),(32.4,12),(30.6,17)],4.4,'d',2),([(25.4,2.6),(35.4,6),(38.4,12),(37.6,19.8)],4.6,'m',2)])
def hairB(b,f):  # 侧分披肩长卷
    b.poly([(14,14),(44,14),(48,34),(46,47),(40,50),(34,44),(24,42),(17,45),(11.4,40),(12,28)],HAIR['D'])
    for a in [(12.8,13,6,32,2.6,-1,'d',1),(43.8,13,6,37,2.8,1,'d',1),(41.6,22,6,30,2.2,-1,'D',1)]: curl(b,*a,end=.3)
    cap(f,30,.8,11.8,44.6,20,21)
    for a in [(12.8,13,4.8,31,2.9,-1,'m',2),(15,25,3.2,18,2.0,-1,'d',2),(43.4,11,5.6,37,3,1,'m',2),(40.4,19,4.4,28,2.4,1,'d',2)]: curl(f,*a,end=.15,amp=1.5)
    bangs(f,30,[([(30.6,2.6),(23,4.8),(16.4,10),(13.8,20)],5,'m',2),([(30.6,3),(25,7),(19.4,11.6),(15.8,18)],4.6,'d',1),([(30.8,3.2),(28.4,8),(24.4,12.6),(19.4,16)],4.4,'m',2),([(30.4,2.6),(36.6,6),(39,12),(38.8,21)],4.4,'m',2),([(30.8,3.2),(34.2,7.6),(36.4,12),(37.4,17)],3,'d',1)])
def bow(l,x,y,c=('#0f5558','#1f8a84','#6fd6c0')):
    for s in (-1,1): l.poly([(x,y),(x+s*4.4,y-2.8),(x+s*5,y+2.2)],c[0]); l.poly([(x+s*.6,y),(x+s*3.9,y-1.9),(x+s*4.3,y+1.4)],c[1]); l.poly([(x+s*1.4,y-.4),(x+s*3.7,y-1.6),(x+s*3.8,y-.5)],c[2])
    l.poly([(x-.6,y+.6),(x-2.8,y+5.4),(x-.6,y+4.8)],c[1]); l.poly([(x+.6,y+.6),(x+2.6,y+5.4),(x+3.4,y+3.8)],c[0]); l.oval(x,y,1.3,1.4,c[2])
def hairC(b,f):  # 侧麻花辫搭在肩前
    b.poly([(14,14),(43,14),(44,30),(39,37),(20,36),(13.6,30)],HAIR['D'])
    cap(f,22,1,12.4,43.6,22,25)
    curl(f,13.8,14,3.8,22,2.1,-1,'m',2,end=.05,amp=1.1); curl(f,15.8,21,2.2,9,1.4,-1,'d',1,end=.05,amp=.6)
    lock(f,[(41.6,13),(43,22),(42.4,30),(39.4,35)],5.6,'d',2,side=1,end=.6); lock(f,[(39.4,17),(40.4,24),(40,30),(38.4,35.4)],3.8,'m',2,end=.6)
    for i in range(5):   # the plait: leaves crossing, darkest where one goes under
        y=34.4+i*4.3; x=39+math.sin(i*.6)*1; w=5.2-i*.35
        f.oval(x,y+2.2,w*.86,2.5,HAIR['K'])
        lock(f,[(x+w*.8,y-.2),(x+w*.45,y+2.4),(x-w*.35,y+4.2)],w*.78,'d',1,side=1,start=.9,end=.3,edge='K'); lock(f,[(x-w*.8,y-1.6),(x-w*.4,y+1.4),(x+w*.45,y+3.2)],w*.78,'l' if i<4 else 'm',1,side=1,start=.9,end=.3,edge='K')
    curl(f,39,59.6,4,6,1,1,'m',2,end=.05,amp=.8); o_top.append((39,57.4))
    bangs(f,22,[([(22.4,3),(17.6,7),(15,13),(14.4,20)],4.2,'m',2),([(22.4,3.4),(24.6,7.6),(23.4,12),(19.6,16.8)],4.4,'d',1),([(22.8,3),(29.4,6.6),(30.2,12),(26.4,16.8)],4.6,'m',2),([(23,2.6),(33.4,6),(36,12),(33.4,17.4)],4.6,'d',2),([(23.4,2.4),(37,5.6),(40,12.4),(38.8,21.6)],4.6,'m',2)])
def hairD(b,f):  # 松松盘发，插一支铅笔，两缕垂在脸侧
    b.poly([(14,12),(42,12),(43,26),(39,33),(20,33),(14,27)],HAIR['D'])
    b.poly([(26.6,-7.4),(28.2,-8.4),(35,-2.4),(34,-1)],'#7a4a12'); b.poly([(27,-7.2),(28,-7.9),(35,-2),(34.4,-1.4)],'#f2c14a'); b.oval(27.4,-7.8,1.6,1.5,'#e0776a')
    b.poly([(44,4),(45.2,2.6),(51.2,8),(50.2,9.2)],'#7a4a12'); b.poly([(44,3.6),(45,2.9),(50.8,8.1),(50.2,8.7)],'#f2c14a'); b.poly([(50,9.2),(51.2,8),(53,10.8)],'#f3d9b4')
    b.oval(39,1.6,7.8,7.6,HAIR['D'])
    for a,w,t,li in (([(32.6,4),(33.4,-2),(39,-4.8),(44.6,-1.6),(45.6,3)],4,'m',2),([(45.4,1),(45,6),(40,8.4),(35,6.4)],4,'d',1),([(35,3.6),(36.6,-.8),(41,-1),(43,2.4),(40.6,5.4)],3.6,'m',2),([(37.6,4.4),(38.6,1.8),(40.8,2.6)],2.8,'d',1)): lock(b,a,w,t,li,side=1,start=.7,end=.4)
    cap(f,25,1.8,12.6,42.6,20,23)
    curl(f,13.8,14,3.4,24,2.6,-1,'m',2,end=.05,amp=1.2); curl(f,40.8,15,3.4,23,2.5,1,'m',2,end=.05,amp=1.2); curl(f,38.8,20,2,8,1.4,1,'d',1,end=.05,amp=.6)
    bangs(f,25,[([(25.4,3.6),(20,6.4),(16,12),(14.2,20.6)],4.4,'m',2),([(25.4,3.8),(21.6,8.4),(18.2,12.4),(16.4,16.6)],3.6,'d',1),([(25.6,3.8),(31,7),(35,11.6),(37,16.6)],4,'d',1),([(25.8,3.4),(34.4,6.4),(38.6,12.4),(39,21)],4.6,'m',2),([(25.6,4),(28,8),(27.2,12),(24.8,15.8)],2.6,'m',2)])
OPT={'A':dict(name='蓬松短卷',hair=hairA,iris='amber',eye='calm',freckle=1),'B':dict(name='披肩长卷',hair=hairB,iris='green',eye='soft'),'C':dict(name='侧麻花辫',hair=hairC,iris='green',eye='calm',freckle=1),'D':dict(name='盘发铅笔',hair=hairD,iris='amber',eye='soft',ear=1)}
def quant(im,n=40):
    a=im.getchannel('A'); q=im.convert('RGB').quantize(n,method=Image.MEDIANCUT,dither=0).convert('RGBA'); q.putalpha(a); return q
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
def build(k,mood='smile'):
    o=OPT[k]; b,f=hair(o); fc=face(o,mood); im=Image.new('RGBA',(W,H))
    def edge(l,col=INK):
        g=Image.new('RGBA',(W,H)); s=l.load(); q=g.load()
        for y in range(1,H-1):
            for x in range(1,W-1):
                if not s[x,y][3] and any(s[x+i,y+j][3] for i,j in((1,0),(-1,0),(0,1),(0,-1))): q[x,y]=col
        g.alpha_composite(l); return g
    im.alpha_composite(edge(quant(b,20))); im.alpha_composite(edge(body()) if 0 else body())
    fq=fc; im.alpha_composite(edge(fq,hx('#5a2016')));
    im.alpha_composite(BODYCOL()); im.alpha_composite(plug(edge(f,hx('#4a1712'))))
    for x,y in o_top: t=L(); bow(t,x,y); im.alpha_composite(edge(t.small()))
    # one clean outline round the whole figure
    return edge_out(im)
def BODYCOL():
    # collar back over the neck
    o=Image.new('RGBA',(W,H)); b=body().crop((OX+20,OY+40,OX+37,OY+46)); o.paste(b,(OX+20,OY+40)); return o
def edge_out(im):
    s=im.copy(); p=im.load(); q=s.load()
    for y in range(1,H-1):
        for x in range(1,W-1):
            if q[x,y][3] and y<OY+58 and any(not q[x+i,y+j][3] for i,j in((1,0),(-1,0),(0,1),(0,-1))) and sum(q[x,y][:3])<330 : p[x,y]=INK
    return im
if __name__=='__main__':
    out=Image.new('RGBA',(4*460,1010),(90,90,110,255))
    for i,k in enumerate(OPT):
        im=build(k); a=im.crop((OX+6,0,OX+52,OY+46)); out.alpha_composite(a.resize((a.width*10,a.height*10),0),(i*460,0))
        out.alpha_composite(im.resize((W*4,H*4),0),(i*460+40,545))
        for j,m in enumerate(('talk','grin')): t=build(k,m).crop((OX+8,OY-6,OX+46,OY+40)); out.alpha_composite(t.resize((t.width*4,t.height*4),0),(i*460+290,560+j*200))
    out.convert('RGB').save('sheet.png')
