"""收拾定稿原稿：python clean.py 画师目录 → ../raw/final/{three,front,side,back,p_*}.png
手工改的：锤头画成方的、平常的嘴收平、眉毛改弯、围裙口袋补一颗缝上去的小爱心"""
import sys,os,numpy as np,cv2; from PIL import Image
D=sys.argv[1]+'/'; O=os.path.dirname(os.path.abspath(__file__))+'/../raw/final/'; os.makedirs(O,exist_ok=True); rd=lambda n:np.array(Image.open(D+n+'.png').convert('RGB')).astype('float32')
INK=(16,10,14); K=8
def mask(shape,fn): m=np.zeros((shape[0]*K,shape[1]*K),'uint8'); fn(m); return cv2.resize(m,(shape[1],shape[0]),interpolation=cv2.INTER_AREA)[...,None].astype('float32')/255
def poly(a,P,c): q=mask(a.shape,lambda m:cv2.fillPoly(m,[np.round(np.array(P)*K).astype('int32')],255)); return a*(1-q)+np.array(c,'float32')*q
def line(a,P,w,c):   # 一段弧线：起点、控制点、终点；w 两头粗细
    P=np.array(P,'float32'); t=np.linspace(0,1,80)[:,None]; C=(1-t)**2*P[0]+2*t*(1-t)*P[1]+t*t*P[2]
    def go(m):
        for i,(x,y) in enumerate(C): cv2.circle(m,(int(x*K),int(y*K)),max(1,int((w[0]+(w[1]-w[0])*i/79)*K/2)),255,-1)
    q=mask(a.shape,go); return a*(1-q)+np.array(c,'float32')*q
def heal(a,box,r=4):   # 抹掉一块，用四周的颜色长回来
    x0,y0,x1,y1=box; m=np.zeros(a.shape[:2],'uint8'); m[y0:y1,x0:x1]=1; b=cv2.inpaint(a.clip(0,255).astype('uint8'),m,r,cv2.INPAINT_TELEA).astype('float32'); s=cv2.GaussianBlur(m.astype('float32'),(0,0),1.2)[...,None]; return a*(1-s)+b*s
def hammer(a,at,k=1,ang=8):   # 方头锤，at 是锤头中心
    c,s=np.cos(np.radians(ang)),np.sin(np.radians(ang)); T=lambda P:[(at[0]+(x*c-y*s)*k,at[1]+(x*s+y*c)*k) for x,y in P]
    a=poly(a,T([(-19,-9),(19,-9),(19,9),(-19,9)]),INK); a=poly(a,T([(-16.5,-6.5),(16.5,-6.5),(16.5,6.5),(-16.5,6.5)]),(128,140,150)); a=poly(a,T([(-16.5,-6.5),(16.5,-6.5),(16.5,-1.5),(-16.5,-1.5)]),(202,214,220)); a=poly(a,T([(-16.5,3.5),(16.5,3.5),(16.5,6.5),(-16.5,6.5)]),(88,96,108)); a=poly(a,T([(-11,-9),(-9,-9),(-9,9),(-11,9)]),INK); return poly(a,T([(9,-9),(11,-9),(11,9),(9,9)]),INK)
def heart(a,at,k,c=(214,84,74)): t=np.linspace(0,2*np.pi,60); P=[(at[0]+16*np.sin(u)**3*k/16,at[1]-(13*np.cos(u)-5*np.cos(2*u)-2*np.cos(3*u)-np.cos(4*u))*k/16) for u in t]; Q=[(at[0]+(x-at[0])*1.3,at[1]+(y-at[1])*1.3) for x,y in P]; return poly(poly(a,Q,(250,226,190)),P,c)
MO=(168,84,78)
def three():
    a=rd('nT'); a=poly(a,[(330,476),(364,476),(364,498),(353,507),(328,491)],(200,136,62)); a=hammer(a,(346,484)); a=heart(a,(345,505),5.5); a=heal(a,(262,232,296,246)); a=line(a,[(270,238.4),(279,239.2),(288,238)],(2.8,2.8),MO); return a
def calm(): a=rd('nP'); a=heal(a,(186,266,224,290)); a=line(a,[(195,274.5),(204,275.6),(213,274)],(2.2,2.2),MO); return line(a,[(200,280),(204,281),(208,280)],(1.6,1.6),(244,190,174))
BR=(150,66,34); SK=(251,238,225); LE=(204,140,68)
def front():
    a=rd('nF'); a=poly(poly(a,[(220.5,104),(230,104.5),(239,111),(237,114),(228,112),(219,109)],SK),[(266.5,111),(276,105),(286.5,104.5),(288,108.5),(278,111),(269,114)],SK)
    a=line(line(a,[(221.5,107.5),(227,101.5),(236.5,104.5)],(1.6,2.4),BR),[(269.5,104.5),(279,101.5),(284.5,107)],(2.4,1.6),BR); a=heal(a,(238,165,270,181)); a=line(a,[(246,172.6),(254,173.4),(262,172.6)],(2.4,2.4),MO)
    y0,y1=436,466; q=a[y0:y1]; m=((q[...,1]-q[...,0]>50)&(q[...,2]>120)).astype('float32')[...,None]; g=q.mean(-1,keepdims=True)/165; a[y0:y1]=q*(1-m)+np.array((24,132,130),'float32')*np.clip(g,.55,1.12)*m   # 裙边和别的角度同一个青
    a=poly(a,[(293,363),(302.5,363),(312,364),(322,367),(319,398),(308,397),(292,392)],LE); a=line(a,[(289,392),(303,395),(319,398)],(1.8,1.8),INK); a=hammer(a,(306,370),.68,3); return heart(a,(305.5,385),4)
def side():
    a=rd('nS'); a=poly(a,[(208,374),(222,373),(236,380),(236,391),(226,399),(209,391)],LE); a=hammer(a,(221,381),.62,20); return heart(a,(230,393),3.8)
def back():   # 去掉多画出来的第二只蝴蝶结，补回头发的边
    a=rd('nU'); bg=a[60,360].copy(); a=poly(a,[(281.5,37),(294,24),(309,22),(317,28),(319,74),(314.5,71),(310.5,62.5),(306,55),(300.5,50.5),(291,43)],bg); a=poly(a,[(315,73),(319,74),(334,90),(334,99),(322.8,106),(321.8,94),(319,81)],bg)
    a=line(a,[(279,36.5),(292,42),(301,51)],(2.6,2.6),INK); a=line(a,[(300,51),(308,55),(313,70)],(2.6,2.6),INK); return line(a,[(312.5,69),(320,82),(321.6,106)],(2.6,2.6),INK)
def blush(a,k=.55):   # 腮红太重的往肤色收一收
    z=np.zeros(a.shape[:2],bool); z[190:275,140:300]=True; r,g,b=a[...,0],a[...,1],a[...,2]; m=np.where(z&(r>225)&(b>100)&(g>70),np.clip((215-g)/90,0,1),0).astype('float32'); m=cv2.GaussianBlur(m,(0,0),1)[...,None]*k; return a*(1-m)+np.array((252,212,192),'float32')*m
def worry(): a=rd('nP_worry'); a=poly(a,[(214,163),(224,163),(224,171),(216,173)],SK); return line(a,[(218.5,168),(224,173),(232,175.5)],(2.6,3.4),BR)
def patch(a,n,box):   # 从另一张同位置的画稿里借一块
    x0,y0,x1,y1=box; m=np.zeros(a.shape[:2],'float32'); m[y0:y1,x0:x1]=1; m=cv2.GaussianBlur(m,(0,0),1.6)[...,None]; return a*(1-m)+rd(n)*m
def tired():
    a=patch(rd('nP_tired'),'nP',(227,234,300,310))
    for P in ([(252,249),(259,250.5),(268,248)],[(255,254.5),(261,255.5),(267,254)]): q=line(a.copy(),P,(3.2,2),(104,84,82)); a=a*.35+q*.65
    return a
def focus():   # 平常的脸，眉毛压低、往中间收一点，嘴抿住
    a=calm(); a=poly(a,[(154,160.5),(170,160.5),(174.5,171.5),(166,171),(153,167)],SK); a=poly(a,[(216,167),(230,159.5),(247,158.5),(252.5,167),(236,169),(219,174)],SK)
    a=line(line(a,[(151,170.5),(163,170.5),(177,179)],(2.6,4.4),BR),[(217,181),(232,172),(257,171)],(4.6,2.6),BR); a=heal(a,(188,266,220,288)); return line(a,[(196,275.5),(204,273.8),(212,275)],(2.8,2.8),MO)
def brass(a,box):   # 发夹从橄榄绿提成亮黄铜
    x0,y0,x1,y1=box; q=a[y0:y1,x0:x1]; r,g,b=q[...,0],q[...,1],q[...,2]; m=((r-g<45)&(g-b>18)&(r>45)&(r>b)).astype('float32'); m=cv2.GaussianBlur(m,(0,0),.5)[...,None]; L=(r*.4+g*.6)[...,None]/150; t=np.clip(L,0,1.35); gold=np.array((226,170,66),'float32')*t+np.clip(t-1,0,1)*np.array((60,110,150),'float32'); a[y0:y1,x0:x1]=q*(1-m)+gold*m; return a
BOX=dict(three=(358,95,402,140),front=(298,60,326,94),side=(250,74,286,112),back=(0,0,1,1))
JOBS=dict(back=back,front=front,side=side,three=three,p_calm=calm,p_smile=lambda:rd('nP'),p_happy=lambda:rd('nP_happy'),p_proud=lambda:rd('nP_proud'),p_surprise=lambda:rd('nP_surprise'),p_worry=worry,p_shy=lambda:blush(rd('nP_shy')),p_focus=focus,p_pout=lambda:rd('nP_pout'),p_sad=lambda:patch(rd('nP_sad'),'nP',(217,277,240,293)),p_tired=tired)
if __name__=='__main__':
    for n,fn in JOBS.items():
        if len(sys.argv)<3 or n in sys.argv[2:]: Image.fromarray(brass(fn(),BOX.get(n,(312,90,352,142))).clip(0,255).astype('uint8')).save(O+n+'.png',optimize=True)
