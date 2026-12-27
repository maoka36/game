from PIL import Image,ImageDraw,ImageFilter
import math
K=4; src=Image.open('out/a1_lea.png').convert('RGB'); im=src.resize((src.width*K,src.height*K),Image.LANCZOS); d=ImageDraw.Draw(im)
a=math.atan2(1085-845,832-110); ux,uy=math.cos(a),math.sin(a); O=(297,907)
def P(s,t): return ((O[0]+ux*s-uy*t)*K,(O[1]+uy*s+ux*t)*K)      # s 沿剑身, t 垂直(正=下)
def poly(pts,c,o=None,w=2):
    d.polygon(pts,fill=c)
    if o: d.line(pts+[pts[0]],fill=o,width=int(w*K),joint='curve')
def sm(pts,n=10):
    r=[];N=len(pts)
    for i in range(N):
        p0,p1,p2,p3=[pts[(i+k-1)%N] for k in range(4)]
        for j in range(n):
            t=j/n; r.append(tuple(.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t**3) for k in (0,1)))
    return r
# 裙子把旧刃盖掉
dress=[(334,880),(420,880),(560,935),(600,960),(604,1078),(520,1060),(400,1000),(334,985)]
poly([(x*K,y*K) for x,y in dress],(226,226,240)); poly([(x*K,y*K) for x,y in [(334,880),(400,880),(420,1005),(334,985)]],(250,249,252)); poly([(x*K,y*K) for x,y in [(505,915),(560,935),(585,1070),(540,1062)]],(188,188,214))
# 草地上的旧刃
g=[(604,960),(832,1040),(832,1110),(604,1078)]; patch=src.crop((604,1090,832,1216)).resize((228*K,160*K)); m=Image.new('L',im.size,0); ImageDraw.Draw(m).polygon([(x*K,y*K) for x,y in g],fill=255); t=im.copy(); t.paste(patch,(604*K,955*K)); im.paste(t,(0,0),m); d=ImageDraw.Draw(im)
# 银色直剑
L=700; ink=(48,52,84)
poly([P(26,-19),P(L,-15),P(L,15),P(26,19)],(236,242,252),ink,2.2); poly([P(26,1),P(L,1),P(L,13),P(26,17)],(150,172,212)); poly([P(26,-4),P(L,-3),P(L,3),P(26,4)],(196,210,236)); d.line([P(26,4),P(L,3)],fill=(110,130,176),width=K); 
for s in (120,150,330): poly([P(s,-18),P(s+16,-18),P(s-4,18),P(s-20,18)],(255,255,255))
# 剑柄、握拳（手背朝外，四指并排扣下，拇指压向护手）
poly([P(-190,-9),P(-22,-10),P(-22,10),P(-190,9)],(40,52,96),(24,26,52),2)
B,Dk,Lt,I=(112,68,50),(70,40,36),(158,104,76),(40,22,26)
def H(pts): return sm([P(s,t) for s,t in pts])
W=lambda x,y:(x*K,y*K)
poly(sm([W(246,800),W(300,806),W(290,850),W(276,888),W(214,868),W(232,836)]),B,I,2)      # 腕到手背
poly(sm([W(246,806),W(262,808),W(248,850),W(232,866),W(222,862),W(236,838)]),Lt)
for i in range(4):                                                                         # 四指，从护手侧往后
    s=-34-i*17; poly(H([(s,-14),(s+8,-16),(s+9,4),(s+6,20),(s-3,23),(s-9,18),(s-9,0),(s-8,-14)]),B if i else (124,78,58),I,1.6); poly(H([(s-5,-10),(s-1,-11),(s-1,4),(s-5,4)]),Lt); poly(H([(s-7,13),(s+6,12),(s+4,19),(s-4,20)]),Dk)
poly(H([(-46,-30),(-30,-28),(-20,-14),(-18,2),(-26,6),(-33,-6),(-46,-14)]),B,I,1.8); poly(H([(-40,-26),(-31,-24),(-25,-14),(-30,-13),(-38,-20)]),Lt)
# 垂下的手：放松，手指并拢微弯
bg=src.crop((655,800,700,925)).resize((90*K,125*K)); im.paste(bg.crop((0,0,60*K,125*K)),(594*K,822*K)) if False else None
poly([(x*K,y*K) for x,y in [(592,858),(648,858),(652,930),(592,930)]],(168,196,70)); 
poly(sm([W(606,838),W(642,838),W(648,862),(W(644,890)),W(632,922),W(620,926),W(608,900),W(602,866)]),B,I,2)
for x0,y0,x1,y1 in ((614,884,618,922),(624,886,626,924),(634,884,633,918)): d.line([W(x0,y0),W(x1,y1)],fill=I,width=int(1.5*K))
poly(sm([W(604,858),W(612,864),W(611,884),W(605,898),W(599,892),W(600,872)]),B,I,1.8); poly(sm([W(610,846),W(622,846),W(620,878),W(613,880)]),Lt)
im=im.filter(ImageFilter.GaussianBlur(1.2)); im.resize(src.size,Image.LANCZOS).save('guide.png'); im.save('guide4.png')
def crop(n,b,w,h): im.crop([v*K for v in b]).resize((w,h),Image.LANCZOS).save(n)
def mask(n,b,w,h,shapes,bl):
    m=Image.new('L',(w,h),0);q=ImageDraw.Draw(m)
    for s in shapes:q.polygon([((x-b[0])*w/(b[2]-b[0]),(y-b[1])*h/(b[3]-b[1])) for x,y in s],fill=255)
    m.filter(ImageFilter.GaussianBlur(bl)).save(n)
A=(100,752,420,976); crop('gA.png',A,1152,800+0); 
C=(552,792,712,952); crop('gC.png',C,768,768)
mask('mA.png',A,1152,800,[[(225,785),(312,785),(312,850),(345,880),(420,900),(420,976),(330,955),(240,925),(180,900),(180,850),(225,835)]],14)
mask('mC.png',C,768,768,[[(590,826),(656,826),(664,940),(586,940)]],14)
B2=(320,868,832,1124); crop('gB.png',B2,1152,576); mask('mB.png',B2,1152,576,[[(320,868),(420,868),(620,935),(832,1010),(832,1124),(600,1090),(380,1010),(320,980)]],16)
import json; json.dump(dict(A=A,B=B2,C=C),open('boxes.json','w'))
