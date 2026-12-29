"""像素笔画：一笔 = 做法 + 坐标 + 颜色。第八轮后做的表情（../faces/tools/faces.py）原样读进来当底，不改它。"""
import os,sys; import numpy as np
sys.dont_write_bytecode=True; HERE=os.path.dirname(os.path.abspath(__file__)); UP=os.path.join(HERE,'../../'); _f=UP+'faces/tools/faces.py'
_ns={'__file__':_f,'__name__':'faces_src'}; exec(compile(open(_f,encoding='utf-8').read().split('cells=[]')[0],_f,'exec'),_ns)   # 只取笔画和图集，不执行它写文件的后半段
OLD,MORE,P,SHEET,cut,find,WIN,C=[_ns[k] for k in ('FACES','MORE','P','SHEET','cut','find','WIN','C')]
fill=lambda x0,y0,x1,y1,c:('fill',x0,y0,x1,y1,c)
row=lambda y,x,s,pal=None:('row',y,x,s,pal)            # 一行像素，. 不动
px=lambda c,*q:('px',c,q)
slide=lambda x0,y0,x1,y1,dx,dy,c:('slide',x0,y0,x1,y1,dx,dy,c)   # 整块挪开，露出来的地方填 c
def col(c,pal=None):
    v=(pal or {}).get(c) or C.get(c)
    if v is None: v=tuple(int(c[i:i+2],16) for i in (0,2,4))+(255,)
    return v
def paint(a,ops):
    a=a.copy(); o=a.copy()
    for op in ops:
        if op[0]=='fill': _,x0,y0,x1,y1,c=op; a[y0:y1+1,x0:x1+1]=col(c)
        elif op[0]=='px':
            for x,y in op[2]: a[y,x]=col(op[1])
        elif op[0]=='row':
            for i,c in enumerate(op[3]):
                if c!='.': a[op[1],op[2]+i]=col(c,op[4])
        elif op[0]=='slide':
            _,x0,y0,x1,y1,dx,dy,c=op; b=o[y0:y1+1,x0:x1+1].copy(); a[y0:y1+1,x0:x1+1]=col(c); a[y0+dy:y1+1+dy,x0+dx:x1+1+dx]=b
        elif op[0]=='move':   # 旧笔画：只挪暗色像素
            _,x0,y0,x1,y1,dx,dy,c=op; b=o[y0:y1+1,x0:x1+1]; dark=b[...,:3].astype(int).sum(-1)<300; a[y0:y1+1,x0:x1+1][dark]=col(c); t=a[y0+dy:y1+1+dy,x0+dx:x1+1+dx]; t[dark]=b[dark]
    return a
SLOT={'眉':'brow','眼':'eyes','嘴':'mouth'}
def old_view(v):
    """旧的整张表情拆成三格：{brow:{名:笔画},eyes:…,mouth:…}；一格里没有笔画 = 原图就是这样"""
    out=dict(brow={},eyes={},mouth={})
    for k,ops in OLD.get(v,{}).items():
        for t,s in SLOT.items(): out[s][k]=[o[1:] for o in ops if o[0]==t]
    return out
