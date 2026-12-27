"""重绘原图的修正：python poses.py 原图目录 输出目录。只做拼接和去杂物，不重画人
格雷文只有左手戴铁手套；收铅笔要真的插进口袋。梅芙挪桌面那张多画了一张桌子。票据去掉现代钞票的花纹。粮袋贴回后屋底图。"""
import sys,os,shutil,numpy as np,cv2; from PIL import Image
K,O=[a+'/' for a in sys.argv[1:3]]; os.makedirs(O,exist_ok=True); op=lambda n:np.array(Image.open(K+n+'.png').convert('RGB')); sv=lambda n,a:Image.fromarray(a.clip(0,255).astype('uint8')).save(O+n+'.png'); z=lambda v:int(round(v*4/3))   # 坐标按 384×480 预览图量
for n in ('greven_a','trader','carrier','cat','book_plain','book_pencil','rack_empty','rack_full'): shutil.copy(K+n+'.png',O+n+'.png')
a,look,press,stow=[op(n) for n in ('greven_a','greven_look','greven_press','greven_stow')]
def head(b,h):   # 只换脸：脸框内取另一张，框外不动
    q=b.copy(); y0,y1,x0,x1=z(60),z(172),z(125),z(262); q[y0:y1,x0:x1]=h[y0:y1,x0:x1]; return q
def bg(im): c=np.median(im[:40,:40].reshape(-1,3),0); return c
def reb(im,to): d=np.abs(im.astype(int)-bg(im)).sum(-1)<60; q=im.copy(); q[d]=to; return q
B0=bg(a); look,press,stow=[reb(v,B0) for v in (look,press,stow)]; a=reb(a,B0)
sv('greven_look',head(a,look))
p=head(press,look); y0,y1,x0,x1=z(240),z(294),z(94),z(144); r=p[y0:y1,x0:x1]; h=cv2.cvtColor(r,cv2.COLOR_RGB2HSV); g=(h[...,1]<80)&(h[...,2]<190)&~((h[...,0]>112)&(h[...,1]>60)); g=cv2.morphologyEx(g.astype('uint8'),cv2.MORPH_OPEN,np.ones((3,3)))>0; v=np.clip((h[...,2][g].astype('float32')-38)/90,0,1); r[g]=np.stack([np.interp(v,[0,.3,.6,1],c) for c in ((70,214,246,255),(36,140,184,214),(38,112,150,184))],-1)   # 按纸的只有左手戴铁手套，拿铅笔的右手改回皮肤
sv('greven_press',p)
s=head(a,stow); hs=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); m=np.zeros(a.shape[:2],'uint8'); y0,y1,x0,x1=z(198),z(247),z(116),z(160); r=hs[y0:y1,x0:x1]; m[y0:y1,x0:x1]=((r[...,0]<34)&(r[...,1]>120)&(r[...,2]>120)|((r[...,0]>150)&(r[...,1]>60)&(r[...,1]<200)))*1; m=cv2.dilate(m,np.ones((5,5)))*(np.abs(a.astype(int)-B0).sum(-1)>=60)
m[z(228):,:z(140)]=0; s[m>0]=(34,34,86)   # 铅笔拿走后露出的袖子
for (x0,y0,x1,y1,c) in ((222,186,234,222,(28,18,32)),(224,188,232,193,(236,120,130)),(224,193,232,197,(190,190,200)),(224,197,229,221,(255,206,40)),(229,197,232,221,(206,140,20))): s[z(y0):z(y1),z(x0):z(x1)]=c
sv('greven_stow',s)
def scarf(im):   # 头巾从亮绿收成旧青绿
    h=cv2.cvtColor(im,cv2.COLOR_RGB2HSV).astype('float32'); m=(h[...,0]>55)&(h[...,0]<92)&(h[...,1]>110); m[z(210):]=False; h[...,0][m]=84; h[...,1][m]*=.62; h[...,2][m]*=.8; return cv2.cvtColor(h.clip(0,255).astype('uint8'),cv2.COLOR_HSV2RGB)
for n in ('maeve_a','maeve_greet','maeve_invite'): sv(n,scarf(op(n)))
w=op('maeve_sweep'); poly=np.array([(0,235),(62,250),(84,274),(122,277),(140,271),(160,280),(172,296),(214,302),(222,300),(222,322),(204,330),(208,480),(0,480)])*4/3; m=np.zeros(w.shape[:2],'uint8'); cv2.fillPoly(m,[poly.astype(int)],1); hs=cv2.cvtColor(w,cv2.COLOR_RGB2LAB).astype(int); skin=(hs[...,0]>190)&(hs[...,1]>132)&(hs[...,2]<155)&(np.indices(m.shape)[1]>z(74)); skin=cv2.dilate(skin.astype('uint8'),np.ones((5,5)))>0; skin[z(302):]=False; w[(m>0)&~skin]=bg(w); sv('maeve_sweep',scarf(w))
q=op('props'); h=cv2.cvtColor(q,cv2.COLOR_RGB2LAB).astype('float32'); r=np.zeros(q.shape[:2],bool); r[:,:185]=True; r&=(np.abs(q.astype(int)-bg(q)).sum(-1)>90)&(h[...,1]<130); h[...,1][r]=130; h[...,2][r]=np.maximum(h[...,2][r],143); h[...,0][r]=np.where(h[...,0][r]>70,np.maximum(h[...,0][r],195),h[...,0][r]); sv('props',cv2.cvtColor(h.clip(0,255).astype('uint8'),cv2.COLOR_LAB2RGB))
l=np.array(Image.open(K+'lamp.png').convert('RGB').resize((704,704))); f=np.array(Image.open(K+'lamp_sacks.png').convert('RGB').resize((256,256),Image.LANCZOS)); M=np.zeros((256,256),'uint8')
for x,y,rr in ((92,96,26),(68,135,30),(126,131,28)): cv2.circle(M,(x,y),rr,1,-1); cv2.circle(M,(x,y-rr+2),11,1,-1)
M[163:]=0; t=l[440:696,130:386]; t[M>0]=f[M>0]; sv('lamp',l)
