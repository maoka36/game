"""把成品场景、真实人物帧和真实界面框拼成手机画面（390×844 视口，美术像素放大 3 倍 = 设备 2 倍屏）。"""
import json,os,sys,numpy as np; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); from district import SCENES,OCC,P; PX=H+'../../pixel/'; O=H+'../'; VW,VH,K=260,523,3
def png(p): return Image.open(p).convert('RGBA')
class World:
    def __init__(s):
        s.im={n:png(O+f'scenes/{n}.png') for n in ('square','quay','bakery') if os.path.exists(O+f'scenes/{n}.png')}; s.im['street']=png(PX+'art/street.png')
        if os.path.exists(O+'scenes/seam.png'): s.im['seam']=png(O+'scenes/seam.png')
        s.meta=json.load(open(PX+'art/people.json')); s.sheet=png(PX+'art/people.png'); s.ui=png(H+'ui.png'); s.folk={n[:-4]:png(O+'kit/folk/'+n) for n in os.listdir(O+'kit/folk')} if os.path.exists(O+'kit/folk') else {}
        s.occ={}; ids=json.load(open(H+'masks/ids.json'))
        for n in ('square','quay','bakery'):
            if n not in s.im: continue
            m=np.array(Image.open(H+f'masks/{n}.png')); a=np.array(s.im[n])
            for t,line in OCC.items():
                if t=='yard' : continue
                k=m==ids[t]
                if n=='square' and t in ('house-east','guild-wing'): continue
                if k.sum()<20: continue
                b=a.copy(); b[~k]=0; bb=Image.fromarray(b).getbbox(); s.occ[n,t]=(Image.fromarray(b).crop(bb),SCENES[n]['x']+bb[0],SCENES[n]['y']+bb[1],[P(*q) for q in line])
    def sprite(s,key,flip=False):
        if key in s.folk: c=s.folk[key]; ax,ay=c.width//2,c.height-3
        else: f=s.meta[key]; c=s.sheet.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])); ax,ay=f['ax'],f['ay']
        if flip: c=c.transpose(Image.FLIP_LEFT_RIGHT); ax=c.width-1-ax
        return c,ax,ay
    def base(s,area,cx,cy):
        v=Image.new('RGBA',(VW,VH),(29,26,42,255)); order={'square':['bakery','quay','street','seam','square'],'quay':['street','square','bakery','quay'],'bakery':['street','square','quay','bakery']}[area]
        for n in order:
            if n in s.im: q=dict(seam=dict(x=0,y=0),**SCENES)[n] if n!='seam' else SEAM; v.alpha_composite(s.im[n],(max(0,q['x']-cx),max(0,q['y']-cy)),(max(0,cx-q['x']),max(0,cy-q['y']))) if q['x']-cx<VW and q['y']-cy<VH and cx-q['x']<s.im[n].width and cy-q['y']<s.im[n].height else None
        return v
    def view(s,area,hero,look=.8,folk=(),cam=None,fade=None):
        """hero=(键,翻转,x,y)；folk 同；fade=(另一块区域,比例)"""
        x,y=hero[2],hero[3]; LIM={'square':(0,1312,-320,704),'quay':(960,2112,-352,448),'bakery':(960,2112,-256,448)}[area]
        cx,cy=cam or (min(max(x-VW//2,LIM[0]),LIM[1]-VW),min(max(y-VH*look,LIM[2]),LIM[3]-VH)); cx,cy=round(cx),round(cy); v=s.base(area,cx,cy)
        if fade: v=Image.blend(v,s.base(fade[0],cx,cy),fade[1])
        Q=sorted([hero,*folk],key=lambda q:q[3]); sh=Image.new('RGBA',(VW,VH)); d=ImageDraw.Draw(sh)
        for q in Q: a,b=q[2]-cx,q[3]-cy; d.ellipse((a-20,b-6,a+20,b+5),fill=(24,16,40,84))
        v.alpha_composite(sh); sc=[n for n in s.im if n==area or (area!='square' and n in('quay','bakery'))]
        for q in Q:
            c,ax,ay=s.sprite(q[0],q[1]); a,b=round(q[2]-cx-ax),round(q[3]-cy-ay); t=Image.new('RGBA',(VW,VH)); t.paste(c,(a,b)); v.alpha_composite(t)
            for (n,k),(o,ox,oy,L) in s.occ.items():
                if n not in sc: continue
                (x0,y0),(x1,y1)=L; f=min(1,max(0,(q[2]-x0)/(x1-x0))); by=y0+(y1-y0)*f
                if q[3]<by and abs(ox+o.width/2-q[2])<o.width/2+45: t=Image.new('RGBA',(VW,VH)); t.paste(o,(ox-cx,oy-cy)); v.alpha_composite(t)
        return v,(cx,cy)
    def phone(s,v,ui=True,button=None):
        f=Image.new('RGBA',(780,1688),(29,26,42,255)); f.paste(v.resize((780,VH*3),0),(0,0))
        if ui: f.alpha_composite(s.ui)
        return f.convert('RGB')
SEAM=dict(x=320,y=300,w=512,h=512)
