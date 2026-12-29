"""诺拉第三轮新脸：P 栗色侧马尾 Q 橙色长发 R 酒红短发。主创选了 P，成品和表情在 nora_face.py，这里留画法和另外两版。
nora_cell.png 是换脸前的原格，只取身体。
脸和发顶以游戏原画艾琳正面为底，瞳色、眼睛、嘴、刘海、长发另画。
python3 nora_heads.py 在当前目录出 sheet5.png"""
from PIL import Image, ImageDraw, ImageFilter
import math, sys
import json
from pathlib import Path
ROYAL=Path(__file__).resolve().parents[2]
FOLK=str(Path(__file__).resolve().parent/'nora_cell.png')
W,H,Z=64,122,8
OX,OY=4,10
hx=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))+(255,)
INK=hx('#24121c')
HAIR=dict(K='#4a1712',D='#7d2a12',d='#a8410f',m='#d2641a',l='#ee8a2c',h='#ffb45a')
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
IRIS={'amber':('#6b2f16','#b8661f','#ffc65c'),'green':('#0f4a3e','#2a8a62','#9be08a'),'hazel':('#4f3a18','#8f7a2c','#e6cf6a')}
MOUTH={'smile':(23,32,['c.....c','.cclcc.','..lll..']),'talk':(23,31,['cCCCCCc','.CtttC.','..rrr..','...g...']),'grin':(23,31,['cCCCCCc','CtttttC','.CrrrC.','..ggg..'])}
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
def bow(l,x,y,c=('#0f5558','#1f8a84','#6fd6c0')):
    for s in (-1,1): l.poly([(x,y),(x+s*4.4,y-2.8),(x+s*5,y+2.2)],c[0]); l.poly([(x+s*.6,y),(x+s*3.9,y-1.9),(x+s*4.3,y+1.4)],c[1]); l.poly([(x+s*1.4,y-.4),(x+s*3.7,y-1.6),(x+s*3.8,y-.5)],c[2])
    l.poly([(x-.6,y+.6),(x-2.8,y+5.4),(x-.6,y+4.8)],c[1]); l.poly([(x+.6,y+.6),(x+2.6,y+5.4),(x+3.4,y+3.8)],c[0]); l.oval(x,y,1.3,1.4,c[2])
def quant(im,n=40):
    a=im.getchannel('A'); q=im.convert('RGB').quantize(n,method=Image.MEDIANCUT,dither=0).convert('RGBA'); q.putalpha(a); return q
def body():
    c=Image.open(FOLK).convert('RGBA'); p=c.load(); o=Image.new('RGBA',(W,H)); q=o.load()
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
SKN=dict(b='#fcefdf',m='#fadcc2',r='#f8b8a0',d='#ee937c',e='#c96f5c')
ROW={y:(17,36) for y in range(15,32)}
ROW.update({31:(17,35),32:(18,35),33:(19,34),34:(21,32),35:(24,29)})
def wave(l,x,y,w,h,n,d,t,lit=2,amp=2,end=.2,edge='K',sl=0):
    pts=[(x+sl*min(1,k/4.5)+d*amp*math.sin(math.pi*n*k/9),y+h*k/9) for k in range(10)]; lock(l,pts,w,t,lit,side=-d,start=.8,end=end,edge=edge)
def ed(l,col=INK):
    g=Image.new('RGBA',(W,H)); s=l.load(); q=g.load()
    for y in range(1,H-1):
        for x in range(1,W-1):
            if not s[x,y][3] and any(s[x+i,y+j][3] for i,j in((1,0),(-1,0),(0,1),(0,-1))): q[x,y]=col
    g.alpha_composite(l); return g
import colorsys
def lum(c): return .3*c[0]+.59*c[1]+.11*c[2]
def sat(c): m=max(c[:3]); return 0 if not m else (m-min(c[:3]))/m
RAMP.update(honey=['#2a1210','#6a3418','#9c5a22','#cf8a34','#f0b850','#ffe08e'],rose=['#2a0c14','#6e1f1c','#a63a20','#d6602c','#f58f4a','#ffc68a'],ginger=['#2e0d0e','#7a2410','#b44614','#e2701e','#f99a3a','#ffcc78'],brown=['#1f0f12','#4c261a','#754022','#a0642e','#c98e48','#efc67e'])
SMI={'M':'#a85f55','R':'#ee8672','O':'#8c3036','T':'#fff7ee'}
def mouth(p,x,y,mood,w=6):   # x,y: middle top
    a=x-w//2
    if mood=='smile': q=[(a,y,'M'),(a+w-1,y,'M')]+[(a+i,y+1,'R' if 1<i<w-2 else 'M') for i in range(1,w-1)]
    elif mood=='talk': q=[(a,y,'M'),(a+w-1,y,'M')]+[(a+i,y,'T') for i in range(1,w-1)]+[(a+i,y+1,'O' if i in(1,w-2) else 'R') for i in range(1,w-1)]+[(a+i,y+2,'M') for i in range(2,w-2)]
    else: q=[(a+i,y,'O') for i in range(w)]+[(a+i,y+1,'T') for i in range(1,w-1)]+[(a,y+1,'O'),(a+w-1,y+1,'O')]+[(a+i,y+2,'R' if 1<i<w-2 else 'O') for i in range(1,w-1)]
    for i,j,c in q: p[i,j]=hx(SMI[c])
def place(c,dx,dy): im=Image.new('RGBA',(W,H)); im.alpha_composite(c,(0,0)) if 0 else im.paste(c,(OX+dx,OY+dy)); return im
def neck():
    n=L(); n.poly([(26.6,31),(33,31),(33.2,38),(34.6,41),(29,42.4),(26.2,40.2),(27,37)],SKN['m']); n.poly([(26,32),(34,31),(33.4,36.4),(30,37.6),(27,37)],SKN['d']); return n.small()
def ink(c): return abs(c[0]-36)<8 and abs(c[1]-20)<8 and abs(c[2]-31)<9
FN={}
def build3(k,m='smile'): return FN[k](m)
SK={'b':'#fff3e6','m':'#fdeadb','p':'#fcc9b8','s':'#eba98a','d':'#c97a62'}
def eileen_src():
    d=ROYAL/'a09/cast/eileen'; m=json.load(open(d/'art.json'))['frames']['down0']
    return Image.open(d/'art.png').convert('RGBA').crop((m['x'],m['y'],m['x']+m['w'],m['y']+m['h']))
def facecore(iris,mood,brow,lash='#241018'):
    """原画的脸：结构不动，只换瞳色、眉和嘴。"""
    s=eileen_src(); q=s.load(); o=Image.new('RGBA',s.size); p=o.load(); I=[hx(c) for c in IR[iris]]
    L0={17:(15,33),18:(14,34),19:(14,34),20:(14,33),21:(14,33),22:(15,32),23:(15,32),24:(15,32),25:(15,32),26:(15,32),27:(16,31),28:(17,30),29:(18,30),30:(19,28),31:(20,27)}
    for y in range(8,32):
        a,b=L0.get(y,(15,33))
        for x in range(a,b+1):
            c=q[x,y]; l=lum(c)
            if y<18: p[x,y]=hx(SK['m']); continue
            eye=(y==18 and (x<20 or x>27)) or (19<=y<=22 and (x<=20 or x>=27))
            if not eye: 
                pink=c[0]>245 and c[1]<215 and c[2]<205 and y in(23,24,25) and (x<20 or x>28)
                p[x,y]=hx(SK['p'] if pink else SK['b'] if y>=27 and l>248 else SK['s'] if l<205 and y>=26 else SK['m'])
            elif c[2]>c[0]+8 and sat(c)>.12 and l<225 and c[2]>100: p[x,y]=I[0] if l<78 else I[1] if l<112 else I[2] if l<150 else hx('#eef0fa')
            elif l>200 and c[2]>240 and c[1]<215: p[x,y]=hx('#ffffff')
            elif l<75: p[x,y]=hx(lash) if (l<30 or c[2]<c[0]+14) else I[0]
            elif c[0]>240 and c[2]<235: p[x,y]=hx(SK['m'])
            else: p[x,y]=hx('#e8e6f2') if l>140 else hx(SK['s'])
    for x in (15,16,31,32): 
        if p[x,17][3]: p[x,17]=hx(SK['m'])
    # brows: calm open arcs, mirrored
    for i,(x,y) in enumerate(((15,16),(16,15),(17,15),(18,15),(19,15),(20,16))):
        p[x,y]=p[47-x+0,y]=hx(brow)
    p[24,24]=p[23,24]=hx(SK['m']); p[24,24]=hx(SK['s'])
    if mood=='grin':
        for y in range(18,23):
            for x in list(range(14,22))+list(range(26,35)): 
                if p[x,y][3]: p[x,y]=hx(SK['m'])
        for x0 in (15,27):
            for i,d in enumerate((21,20,19,19,20,21)): p[x0+i,d]=hx(lash)
    mouth(p,24,27,mood,6); return o
FN.clear()

RAMP.update(chest=['#231013','#55291c','#86481f','#b26a2c','#d8954a','#f6cc85'],ginger=['#2e0d0e','#7e2612','#b84818','#e6742a','#fb9f48','#ffd08a'],wine=['#240a14','#5a1526','#8c2433','#b83e42','#dd6a58','#f9a884'])
EL=['.KKKKK.','KK1w11K','Ke1wK2.','.e21K2.','..2332.']
ER=['.KKKKK.','K1w11KK','.2wK1eK','.21K2e.','.2332..']
def eyes(p,iris,lash):
    I=[hx(c) for c in IR[iris]]; m={'K':hx(lash),'1':I[0],'2':I[1],'3':I[2],'w':hx('#ffffff'),'e':hx('#e9e6f2')}
    for x0,E in ((14,EL),(27,ER)):
        for j,r in enumerate(E):
            for i,c in enumerate(r): p[x0+i,18+j]=m[c] if c!='.' else hx(SK['m'])
def head(iris,mood,rm,brow,sweep,lash='#2a1016'):
    s=eileen_src(); q=s.load(); R=[hx(c) for c in RAMP[rm]]; o=facecore(iris,mood,brow,lash); p=o.load()
    if mood!='grin': eyes(p,iris,lash)
    for x in range(15,33):
        for y in (15,16): p[x,y]=hx(SK['m'])          # 眉毛藏在刘海里
    jaw={27:(16,31),28:(17,30),29:(18,30),30:(19,28),31:(20,27)}
    for y in range(33):
        for x in range(s.width):
            c=q[x,y]; l=lum(c)
            if not c[3]: continue
            a,b=jaw.get(y,(15,32) if y>=23 else (14,33))
            warm=c[0]>c[2]+14
            if y>=18 and a<=x<=b: continue
            if y<18 and warm and 15<=x<=33 and y>8: 
                if l<150 and not(16<=x<=31 and y>=16): p[x,y]=R[1] if l<95 else hx(SK['s'])
                continue
            if 12<=y<=17 and 26<=x<=30 and l>248: p[x,y]=hx(SK['b']); continue
            if y==17 or y==16:
                if 16<=x<=31 and (l<158 and c[2]<c[0]+4) : continue
            if ink(c): p[x,y]=INK if (x<12 or x>35 or y<2) else R[0]; continue
            if y>=26 and (x<=10 or x>=37) and c[2]>c[0]+40: p[x,y]=R[0]; continue
            p[x,y]=R[1] if warm or c[2]>c[0]+40 else R[0] if l<48 else R[1] if l<118 else R[2] if l<186 else R[3] if l<244 else R[4]
    for x,y in ((21,17),(22,18),(23,18),(24,18),(25,18)): pass
    for y in range(18,21):                       # 刘海尖收在眉心
        for x in range(21,27): p[x,y]=hx(SK['m'])
    for x,y,t in ((22,17,1),(23,17,2),(24,17,1),(23,18,1)): p[x,y]=R[t]
    # 头顶一圈柔光
    for x,y in ((13,9),(14,8),(15,8),(16,7),(17,7),(18,7),(19,7),(28,7),(29,7),(30,8),(31,8),(32,9),(20,6),(27,6)): p[x,y]=R[5]
    if sweep:                                    # 斜刘海：左边缺口盖上，额头只露右边
        HAIR.update(dict(zip('KDdmlh',RAMP[rm]))); t=L()
        for pts,w,c,li in (([(30,8),(25,11.5),(20,15),(14.6,18)],4.4,'d',1),([(30,9.6),(26,13),(22.4,16.2),(18.6,17.6)],3.6,'m',2),([(30,7.6),(23,8.6),(16.4,12),(12.6,19)],4.4,'m',2)): lock(t,pts,w,c,li,side=-1,start=.35,end=.12,edge='D')
        g=crisp(t.small()).crop((OX,OY,OX+s.width,OY+40)); gp=g.load()
        for y in range(5,19):
            for x in range(11,31):
                if gp[x,y][3] and p[x,y][3] and p[x,y]!=INK and not(y==18 and x>13): p[x,y]=gp[x,y]
    return o
def comp(mood,iris,rm,brow,sweep,backs=(),fronts=(),tie=None,shape=None):
    HAIR.update(dict(zip('KDdmlh',RAMP[rm]))); im=Image.new('RGBA',(W,H))
    b=L()
    if shape: b.poly(shape,HAIR['D'])
    for a in backs: wave(b,*a)
    if shape or backs: im.alpha_composite(ed(crisp(b.small())))
    im.alpha_composite(body()); im.alpha_composite(neck()); im.alpha_composite(BODYCOL()); f=L()
    for a in fronts: wave(f,*a)
    if fronts: im.alpha_composite(ed(crisp(f.small()),hx(HAIR['K'])))
    h=head(iris,mood,rm,brow,sweep); im.alpha_composite(place(h,4,4))
    if tie: t=L(); bow(t,*tie); im.alpha_composite(ed(t.small(),hx('#1a0c14')))
    return edge_out(im)
def buildP(m): return comp(m,'amber','chest','#8a4c26',1,fronts=[(39.4,34,4,22,1.4,-1,'d',1,1.2,.08),(43.6,34,4.6,22,1.4,1,'d',1,1.2,.08),(41.4,33,5.2,27,1.6,1,'m',2,1.3,.08)],tie=(41.6,38.6))
def buildQ(m): return comp(m,'green','ginger','#a4481c',0,shape=[(15,14),(41,14),(43.6,32),(44.4,48),(38,47),(33,42),(23,42),(18,47),(11.4,48),(12.4,32)],backs=[(16.6,22,5.4,30,1.8,-1,'d',2,1,.12,'K',-1),(39.6,22,5.4,32,1.8,1,'d',2,1,.12,'K',1)],fronts=[(15.4,31,4.8,22,1.4,-1,'m',2,1.2,.08,'K',-.6),(40.8,31,5,24,1.4,1,'m',2,1.2,.08,'K',.6)])
def buildR(m): return comp(m,'hazel','wine','#7d1c2c',1)
FN.update({'P':buildP,'Q':buildQ,'R':buildR})
if __name__=='__main__':
    out=Image.new('RGBA',(4*460,1010),(90,90,110,255))
    for i,k in enumerate(FN):
        im=build3(k); a=im.crop((OX+5,OY-2,OX+51,OY+52)); out.alpha_composite(a.resize((a.width*10,a.height*10),0),(i*460,0)); out.alpha_composite(im.resize((W*4,H*4),0),(i*460+20,540))
        for j,m in enumerate(('talk','grin')): t=build3(k,m).crop((OX+8,OY,OX+46,OY+43)); out.alpha_composite(t.resize((t.width*4,t.height*4),0),(i*460+290,570+j*200))
    out.convert('RGB').save('sheet5.png')
