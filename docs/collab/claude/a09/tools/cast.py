"""把一个人的 parts.py（眉眼嘴）和 arms.py（手势）打成独立素材包：cast/<人>/art.png + art.json。
python tools/cast.py smith bran      每个人互不影响，换谁只重打谁。底图仍是 pixel/art/people.png，这里不复制整套走路帧。"""
import os,sys,json,importlib.util; sys.dont_write_bytecode=True
H=os.path.dirname(os.path.abspath(__file__)); A=H+'/../'; UP=H+'/../../'; sys.path[:0]=[H,UP+'pixel/tools']
import numpy as np; from PIL import Image; import strokes as S, rig, rigs; from px import quant
FACES=json.load(open(UP+'faces/play/art/faces.json'))
def load(who,f):
    p=A+f'cast/{who}/{f}.py'
    if not os.path.exists(p): return None
    s=importlib.util.spec_from_file_location(who+f,p); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
class Pack:
    def __init__(s): s.im=[]; s.memo={}
    def add(s,a):
        k=(a.shape,a.tobytes())
        if k not in s.memo: s.memo[k]=len(s.im); s.im.append(a)
        return s.memo[k]
    def save(s,path,W=256):
        o=sorted(range(len(s.im)),key=lambda i:-s.im[i].shape[0]); x=y=rh=0; pos={}
        for i in o:
            h,w=s.im[i].shape[:2]
            if x+w>W: x=0; y+=rh+1; rh=0
            pos[i]=(x,y); x+=w+1; rh=max(rh,h)
        O=np.zeros((y+rh,W,4),'uint8')
        for i,(x,y) in pos.items(): h,w=s.im[i].shape[:2]; O[y:y+h,x:x+w]=s.im[i]
        im=Image.fromarray(O); n=len(np.unique(O[O[...,3]>0],axis=0))
        if n<=255: im=im.quantize(n+1,method=Image.FASTOCTREE,dither=0) if np.array_equal(np.array(im.quantize(n+1,method=Image.FASTOCTREE,dither=0).convert('RGBA')),O) else im
        im.save(path,optimize=True); return pos
def trim(a):
    ys,xs=np.where(a[...,3]>0); return a[ys.min():ys.max()+1,xs.min():xs.max()+1],xs.min(),ys.min()
def build(who):
    parts,arms=load(who,'parts'),load(who,'arms'); pk=Pack(); J=dict(id=who,views={},bodies={},arms={},mid={},link={}); todo=[]
    def put(a,extra):   # extra 里放锚点；坐标等图集排好再回填
        t,x,y=trim(a); r=dict(i=pk.add(t),w=t.shape[1],h=t.shape[0],**{k:v for k,v in extra(x,y).items()}); todo.append(r); return r
    for v,sl in parts.VIEWS.items():
        base=S.cut(v); w=sl.pop('win',None); V=J['views'][v]=dict(at={k:list(map(int,o)) for k,o in FACES[v]['at'].items()} if v in FACES else {v:[0,0]})
        for s in ('brow','eyes','mouth'):
            V[s]={}
            for n,ops in sl[s].items():
                b=S.paint(base,ops); d=(b!=base).any(-1)
                if not d.any(): V[s][n]=0; continue
                p=np.zeros_like(b); p[d]=b[d]; V[s][n]=put(p,lambda x,y:dict(dx=int(x),dy=int(y)))
    if arms:
        for body in arms.BODIES:
            r=getattr(rigs,body)(); t=r['art']; f=S.P[body]; org=S.cut(body); pal=np.unique(org[org[...,3]>0][:,:3],axis=0).astype('float32')
            zero=np.zeros_like(t.m); keep=[dict(q) for q in r['arms']]
            def frame(hide):
                q_=arms.strip(r,hide) if hasattr(arms,'strip') else r; return rig.depth(dict(q_,arms=[dict(q,m=zero) if 'rl'[i] in hide.lower() else q for i,q in enumerate(keep)]),0,still=True).done(pal)
            full=frame(''); Y=full.shape[0]-rig.FOOT-f['ay']; X=full.shape[1]//2-f['ax']; ref=np.zeros_like(full); ref[Y:Y+f['h'],X:X+f['w']]=org
            print(who,body,'与原图轮廓差',int(((full[...,3]>0)!=(ref[...,3]>0)).sum()),'像素')
            for hide in sorted({g[1] for g in arms.RAW.values()}):
                c=frame(hide); same=(c==full).all(-1); c[same]=ref[same]; J['bodies'][body+'-'+hide]=dict(of=body,**{k:v for k,v in put(c,lambda x,y:dict(ax=int(c.shape[1]//2-x),ay=int(c.shape[0]-rig.FOOT-y))).items()}); todo[-1]=J['bodies'][body+'-'+hide]
        r=getattr(rigs,arms.BODIES[0])(); t=r['art']; f=S.P[arms.BODIES[0]]; allp=np.concatenate([S.cut(b)[S.cut(b)[...,3]>0][:,:3] for b in arms.BODIES]); 
        over=getattr(arms,'OVER',None)
        def arm(cel): a=cel.done(pal2); return put(a,lambda x,y:dict(ax=int(a.shape[1]//2-x),ay=int(a.shape[0]-rig.FOOT-y)))
        cels={}
        rig.RAW=A+'raw'
        for n,(raw,hide,P) in arms.RAW.items():
            q=rig.Art(raw,t.k,t.cx,t.gy); c=rig.Cel(t)
            for poly in (P if isinstance(P[0],list) else [P]): c.put(q.poly(poly),art=q)
            cels[n]=(c,hide)
        for n,M in arms.MID.items():
            c=rig.Cel(t)
            for i,s in enumerate('rl'):
                if s in M: c.put(r['arms'][i]['m'],r['arms'][i]['s'],None,M[s][0],1,M[s][1])
            cels['~'+n]=(c,''.join(s for s in 'rl' if s in M))
        px=np.concatenate([allp]+[c.c[::4,::4][c.al[::4,::4]>0] for c,_ in cels.values()]).astype('float32'); quant(px[::max(1,len(px)//40000)],72); pal2=quant.pal
        for n,(c,hide) in cels.items(): J['mid' if n[0]=='~' else 'arms'][n.lstrip('~')]=dict(hide=hide,**arm(c)); todo[-1]=J['mid' if n[0]=='~' else 'arms'][n.lstrip('~')]
        J['link']=arms.LINK
    pos=pk.save(A+f'cast/{who}/art.png')
    def fill(o):
        if isinstance(o,dict):
            if 'i' in o: o['x'],o['y']=pos[o.pop('i')]
            for v in o.values(): fill(v)
    fill(J); json.dump(J,open(A+f'cast/{who}/art.json','w'),separators=(',',':'),ensure_ascii=False,default=int); print(who,len(pk.im),'块',os.path.getsize(A+f'cast/{who}/art.png'),'字节')
for w in sys.argv[1:]: build(w)
