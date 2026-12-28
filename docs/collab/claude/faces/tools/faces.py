"""逐像素画的表情：python faces.py [预览.png]
底图是第五轮 pixel/art/people.png，不改它；这里只出「脸上换掉的像素」。同一朝向走路各帧的脸是同一批像素，所以画一次就能对到每一帧。
每个朝向每种表情是一串笔画：('眉'|'眼'|'嘴', 做法…)。眨眼帧不贴「眼」。平常脸 calm 是新的底，别的表情都从原图重新画起。"""
import json,os,sys,numpy as np
from PIL import Image,ImageDraw
H=os.path.dirname(os.path.abspath(__file__))+'/'; SRC=H+'../../pixel/art/'; OUT=H+'../play/art/'; os.makedirs(OUT,exist_ok=True)
P=json.load(open(SRC+'people.json')); A=np.array(Image.open(SRC+'people.png').convert('RGBA'))
cut=lambda n:A[P[n]['y']:P[n]['y']+P[n]['h'],P[n]['x']:P[n]['x']+P[n]['w']].copy()
C={k:tuple(int(v[i:i+2],16) for i in (0,2,4))+(255,) for k,v in dict(
  e='fbf0e0',s='f9dabf',d='f5bca1',o='b76053',q='997b6b',m='4b161a',k='060304',L='f49579',r='7a2a2e',t='e76959',w='ffffff',b='5a1a1c',
  j='fcdaba',K='feecc7',i='fbf6dd',I='fad2b6',f='0e0a12',D='f6f6f7',G='b7b0c1',c='c65e58',P='dfa36d',h='997b6b',n='351e1c',u='7f5a43',Y='bfe9f5',y='6fb7d6',a='311a1f').items()}
F=lambda p,x0,y0,x1,y1,c:(p,'fill',x0,y0,x1,y1,c)
X=lambda p,c,*q:(p,'px',c,q)
M=lambda p,x0,y0,x1,y1,dx,dy,c:(p,'move',x0,y0,x1,y1,dx,dy,c)   # 把一小块挪开，原处按 c 填
row=lambda p,y,x0,s:(p,'row',y,x0,s)   # 一行像素，. 表示不动

# ── 艾拉 ───────────────────────────────
wipe=[F('嘴',19,33,27,34,'s'),row('嘴',35,19,'eeeeeeeee'),row('嘴',36,20,'eeeeeee')]
closed=[F('眼',15,24,18,29,'s'),row('眼',30,16,'sss'),row('眼',24,15,'eee'),F('眼',19,26,20,29,'s'),F('眼',27,24,33,30,'s'),row('眼',25,17,'kk'),row('眼',26,15,'kkmmkk'),X('眼','k',(15,27),(20,27)),row('眼',25,29,'kkk'),row('眼',26,27,'kkmmmkk'),X('眼','k',(27,27),(33,27))]
ELLA=dict(
 calm=wipe+[row('嘴',35,21,'qoooq'),row('嘴',36,22,'ddd')],
 smile=[],
 joy=wipe+closed+[row('嘴',33,19,'q.....q'),row('嘴',34,20,'bbbbbb'),row('嘴',35,20,'qbrrbq'),row('嘴',36,21,'otto'),row('嘴',37,22,'dd')],
 frown=wipe+[row('眉',22,15,'mm'),row('眉',23,16,'mmm'),row('眉',24,18,'mk'),row('眉',21,30,'...m'),row('眉',22,29,'.mmm'),row('眉',23,27,'mmm'),row('眉',24,26,'mm'),row('嘴',35,22,'ooo'),X('嘴','o',(21,36),(25,36)),row('嘴',37,22,'ddd')])
w3=[F('嘴',30,34,37,34,'K'),row('嘴',35,30,'KKKKKKK'),row('嘴',36,30,'KKKKK')]
c3=[F('眼',26,25,29,30,'K'),F('眼',36,24,41,30,'K'),row('眼',26,26,'mkkm'),X('眼','k',(25,27),(30,27)),row('眼',26,37,'mkkkm'),X('眼','k',(36,27),(42,27))]
ELLA3=dict(
 calm=w3+[row('嘴',35,31,'qoooq'),row('嘴',36,32,'III')],
 smile=[],
 joy=w3+c3+[row('嘴',34,31,'bbbbbb'),row('嘴',35,31,'qbrrbq'),row('嘴',36,32,'ottq')],
 frown=w3+[row('眉',22,26,'mm'),row('眉',23,27,'mmm'),row('眉',22,39,'mm'),row('眉',23,36,'mmm'),row('嘴',35,32,'ooo'),X('嘴','o',(31,36),(35,36))])
ELLAS=dict(
 calm=[row('嘴',35,18,'oq')],
 smile=[row('嘴',34,20,'q'),row('嘴',35,18,'oo')],
 joy=[F('眼',20,24,25,31,'s'),row('眼',26,21,'kkk'),X('眼','k',(20,27),(24,27)),row('嘴',34,18,'bbb'),row('嘴',35,18,'tb')],
 frown=[row('眉',24,19,'mm'),row('眉',23,21,'mmm'),row('嘴',34,18,'oq'),X('嘴','q',(20,35))])

# ── 布兰 ───────────────────────────────
b3=[row('嘴',33,19,'jjjjjjjjj'),row('嘴',34,18,'jjjjjjjjj'),row('嘴',35,18,'jjjjjjjjj'),row('嘴',36,19,'jjjjj')]
# 嘴角往下压才不像在笑：平常是一条两端微垂的线；咬牙时上窄下宽、眼睛眯起
BRAN3=dict(
 calm=b3+[M('眉',24,18,32,22,0,-1,'j'),row('嘴',34,20,'ffffff'),row('嘴',35,19,'fn....nf'),row('嘴',36,21,'PPPP')],
 grin=[],
 grit=b3+[F('眉',17,19,21,20,'j'),F('眉',25,18,30,20,'j'),M('眉',17,18,21,22,0,2,'j'),M('眉',24,18,31,21,0,2,'j'),F('眼',16,28,20,28,'j'),row('眼',27,16,'kkkk'),row('眼',27,26,'kkkkk'),F('眼',25,28,30,28,'j'),row('嘴',33,20,'kkkkkk'),row('嘴',34,19,'kDDGDDGk'),row('嘴',35,18,'kGGhGGhGGk'),row('嘴',36,18,'kkjjjjjjkk'),X('嘴','y',(33,17),(32,18),(34,18),(32,19),(34,19),(33,20)),X('嘴','Y',(33,18),(33,19))])
BRAND=dict(
 calm=[M('眉',34,17,40,21,0,-1,'I'),row('嘴',31,28,'IIIIIIIII'),row('嘴',32,28,'IkkkkkkkI'),row('嘴',33,27,'nk.......kn')],
 grin=[row('嘴',32,28,'kDDDDDDDDk'),row('嘴',33,29,'kGDDDDGk'),row('嘴',34,30,'kkkkkk')],
 grit=[F('眉',25,18,30,19,'I'),F('眉',35,17,40,19,'I'),M('眉',25,17,30,20,0,2,'I'),M('眉',35,17,40,20,0,2,'I'),row('眼',26,27,'kkkkk'),row('眼',26,36,'kkkkk'),row('嘴',31,30,'kkkkkkk'),row('嘴',32,29,'kDDGDDGDk'),row('嘴',33,28,'kGGhGGhGGGk'),row('嘴',34,28,'kk.......kk'),X('嘴','y',(43,20),(42,21),(44,21),(42,22),(44,22),(43,23)),X('嘴','Y',(43,21),(43,22))])
bs=[row('嘴',31,21,'dII'),row('嘴',32,21,'II'),row('嘴',33,21,'d')]
BRANS=dict(calm=bs+[row('嘴',32,21,'nnu')],grin=[],grit=[M('眉',20,17,26,19,0,1,'I'),row('嘴',32,21,'GD')])
FACES=dict(ella_down=ELLA,ella=ELLA3,ella_side=ELLAS,bran_down=BRAND,bran=BRAN3,bran_side=BRANS)

def paint(a,ops,parts=('眉','眼','嘴')):
    a=a.copy(); o=a.copy()
    for op in ops:
        if op[0] not in parts: continue
        if op[1]=='fill': _,_,x0,y0,x1,y1,c=op; a[y0:y1+1,x0:x1+1]=C[c]
        elif op[1]=='px':
            for x,y in op[3]: a[y,x]=C[op[2]]
        elif op[1]=='row':
            for i,c in enumerate(op[4]):
                if c!='.': a[op[2],op[3]+i]=C[c]
        else:
            _,_,x0,y0,x1,y1,dx,dy,c=op; b=o[y0:y1+1,x0:x1+1]; dark=b[...,:3].astype(int).sum(-1)<300; a[y0:y1+1,x0:x1+1][dark]=C[c]
            t=a[y0+dy:y1+1+dy,x0+dx:x1+1+dx]; t[dark]=b[dark]
    return a
def find(base,t,win):
    x0,y0,x1,y1=win; q=base[y0:y1,x0:x1]; h,w=q.shape[:2]; best=(9e9,0,0)
    for y in range(max(0,y0-6),min(t.shape[0]-h,y0+6)+1):
        for x in range(0,t.shape[1]-w+1):
            e=int((t[y:y+h,x:x+w]!=q).any(-1).sum())
            if e<best[0]: best=(e,x-x0,y-y0)
    return best
WIN=dict(ella_down=(18,30,34,38),ella=(26,31,40,39),ella_side=(18,30,32,38),bran_down=(26,21,40,30),bran=(18,22,34,31),bran_side=(20,20,30,30))
cells=[]; meta={}
for v,E in FACES.items():
    base=cut(v); names=[n for n in P if n==v or n==v+'_blink' or (n.startswith(v) and n[len(v):].isdigit())]; at={}
    for n in names:
        e,dx,dy=(0,0,0) if n.endswith('_blink') else find(base,cut(n),WIN[v]); at[n]=[dx,dy]
        if e>14: print('对不准',n,e)
    faces={}
    for k,ops in E.items():
        faces[k]={}
        for tag,parts in (('all',('眉','眼','嘴')),('blink',('眉','嘴'))):
            p=paint(base,ops,parts); d=(p!=base).any(-1)
            if not d.any(): continue
            ys,xs=np.where(d); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; c=np.zeros((y1-y0,x1-x0,4),'uint8'); m=d[y0:y1,x0:x1]; c[m]=p[y0:y1,x0:x1][m]; cells.append((c,faces[k],tag,int(x0),int(y0)))
    meta[v]=dict(at=at,faces=faces)
W=sum(c.shape[1]+1 for c,*_ in cells); HH=max(c.shape[0] for c,*_ in cells); Z=np.zeros((HH,W,4),'uint8'); x=0
for c,f,tag,dx,dy in cells: Z[:c.shape[0],x:x+c.shape[1]]=c; f[tag]=[x,0,c.shape[1],c.shape[0],dx,dy]; x+=c.shape[1]+1
Image.fromarray(Z).save(OUT+'faces.png',optimize=True); json.dump(meta,open(OUT+'faces.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(cells),'张贴片',Z.shape,os.path.getsize(OUT+'faces.png'),'B；对到',sum(len(m['at']) for m in meta.values()),'帧')
if len(sys.argv)>1:
    K=7; V=Image.new('RGB',(5*46*K,6*44*K),(110,115,140)); d=ImageDraw.Draw(V)
    for r,(v,E) in enumerate(FACES.items()):
        for i,(k,ops) in enumerate([('old',[])]+list(E.items())): a=paint(cut(v),ops)[4:46,(20 if v=='ella' else 10 if v=='bran_side' else 12 if v=='bran_down' else 4):][:,:44]; im=Image.fromarray(a); im=im.resize((im.width*K,im.height*K),0); V.paste(im,(i*46*K+4,r*44*K+4),im); d.text((i*46*K+6,r*44*K+4),v+' '+k,fill='yellow')
    V.save(sys.argv[1])
