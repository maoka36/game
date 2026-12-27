"""场景展示图：python sheets.py 输出目录 门口连拍目录 测试截图目录
出：两间屋子全景（含人物）、陈设对照、三种屏幕、进出门连拍、人物动作。字用 Fusion Pixel（OFL）"""
import sys,os,json,numpy as np; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; ART=H+'../play/art/'; OUT,DS,TS=[a+'/' for a in sys.argv[1:4]]; os.makedirs(OUT,exist_ok=True); R=json.load(open(H+'../rooms.json'))['rooms']; CM=json.load(open(ART+'cut.json')); PM=json.load(open(ART+'people.json')); OV=json.load(open(ART+'overlays.json')); FM=json.load(open(H+'../../royal/play/art/folk.json'))
im=lambda p:Image.open(p).convert('RGBA'); crew,folk,over=im(ART+'people.png'),im(H+'../../royal/play/art/folk.png'),im(ART+'overlays.png'); FONT=[f for f in (os.environ.get('PXFONT','').split(':')) if f]
def text(d,x,y,s,size=24,fill=(255,231,174)):
    fs=[ImageFont.truetype(f,size) for f in FONT]
    from fontTools.ttLib import TTFont
    global CMAP
    try: CMAP
    except NameError: CMAP=[set(TTFont(f).getBestCmap()) for f in FONT]
    for ch in s:
        f=next((fs[i] for i,c in enumerate(CMAP) if ord(ch) in c),fs[0]); d.text((x,y),ch,font=f,fill=fill); x+=f.getlength(ch)
def room(rid,look,frames):
    r=R[rid]; b=im(ART+rid+'.png').copy(); at=im(ART+rid+'-occ.png')
    def put(s,m,x,y,flip=False):
        q=s.crop((m[0],m[1],m[0]+m[2],m[1]+m[3])); b.alpha_composite(q.transpose(Image.FLIP_LEFT_RIGHT) if flip else q,(int(round(x)),int(round(y))))
    def props():
        for p in OV['props'].get(rid,[]): put(over,(p['sx'],p['sy'],p['w'],p['h']),p['x']+p.get('dx',0)*look.get('clutter',0),p['y'])
        for k,o in r['overlays'].items():
            m=OV['states'].get(o['states'].get(look.get(k,o['default'])) or '')
            if m: put(over,(m['sx'],m['sy'],m['w'],m['h']),m['x'],m['y'])
    props(); base=lambda L,x:np.interp(x,[p[0] for p in L],[p[1] for p in L]) if L[0][0]<=L[-1][0] else np.interp(x,[p[0] for p in L[::-1]],[p[1] for p in L[::-1]])
    for p in sorted(r['people'],key=lambda p:p['at'][1]):
        k=p['key']; n=f'{k}_{frames[k]}' if k in frames else k; S,M=(crew,PM) if n in PM else (folk,FM)
        if n not in M: continue
        f=M[n]; x,y=p['at']; fl=p.get('face',1)<0; ax=f['w']-f['ax'] if fl else f['ax']; put(S,(f['x'],f['y'],f['w'],f['h']),x-ax,y-f['ay']-p.get('lift',0),fl)
        if p.get('lift'): continue
        for o in CM[rid]:
            if x+45<o['x'] or x-45>o['x']+o['w'] or y>=base(o['base'],x) or y-f['ay']>o['y']+o['h']: continue
            put(at,(o['sx'],o['sy'],o['w'],o['h']),o['x'],o['y']); props() if o['key'] in ('desk','table') else None
    return b
BG=(28,24,46,255)
def board(w,h): i=Image.new('RGBA',(w,h),BG); return i,ImageDraw.Draw(i)
big=lambda i,k:i.resize((i.width*k,i.height*k),Image.NEAREST); save=lambda i,n:(i.convert('RGB').save(OUT+n+('.jpg' if i.width*i.height>3e6 else '.png'),**({'quality':90,'subsampling':0} if i.width*i.height>3e6 else {'optimize':True})),print(n,i.size))
for rid,n,look,fr in (('royal-hall','1-金狮大厅',dict(register='plain'),dict(greven='look')),('lamp-backroom','2-街灯后屋',dict(rack='empty',clutter=1),dict(maeve='invite'))):
    a=room(rid,look,fr); b,d=board(a.width*2+40,a.height*2+40); b.alpha_composite(big(a,2),(20,20)); save(b,n)
A=[room('royal-hall',dict(register=v),dict(greven=f)).crop((200,300,440,520)) for v,f in (('plain','look'),('pencilled','stow'))]; B=[room('lamp-backroom',dict(rack=v,clutter=1),dict(maeve='greet')).crop((96,60,336,280)) for v in ('empty','delivered')]
b,d=board(4*500+20,1000)
for i,(q,t) in enumerate(zip(A+B,('候补簿 · 空白','候补簿 · 已记铅笔','剑架 · 空着','剑架 · 已交货'))):
    x=20+i*500; b.alpha_composite(big(q,2),(x,60)); text(d,x+4,20,t)
for i,(k,s) in enumerate((('register','plain'),('register','pencilled'),('rack','empty'),('rack','delivered'))):
    c=OV['cards'].get(k,{}).get(s)
    if c: b.alpha_composite(over.crop((c['sx'],c['sy'],c['sx']+c['w'],c['sy']+c['h'])).resize((480,round(480*c['h']/c['w'])),Image.NEAREST),(20+i*500,560))
text(d,24,945,'上：屋里看见的样子。下：走近点开看的特写。两种状态各是一张独立小图，切换不动人、不动碰撞。'); save(b,'3-陈设对照')
L=[(z,at,w) for z in ('320x568','390x844','844x390') for at in ('hall','backroom') for w in ('门口','会长')]
b,d=board(2320,1900); x=20; y=60; text(d,24,20,'三种屏幕：进门第一眼、走到会长面前')
for z,ww in (('320x568',250),('390x844',300)):
    for at in ('hall','backroom'):
        for w in ('门口','会长'):
            p=f'{TS}size-{at}-{z}-{w}.png'
            if not os.path.exists(p): continue
            q=im(p); q=q.resize((ww,round(q.height*ww/q.width)),Image.LANCZOS); b.alpha_composite(q,(x,y)); x+=ww+20
y=740; x=20
for at in ('hall','backroom'):
    for w in ('门口','会长'):
        p=f'{TS}size-{at}-844x390-{w}.png'
        if os.path.exists(p): q=im(p).resize((1130,522),Image.LANCZOS); b.alpha_composite(q,(x,y)); x+=1150
    x=20; y+=560
save(b.crop((0,0,2320,y)),'4-三种屏幕')
D=[('hall-in','进金狮'),('hall-out','出金狮'),('back-in','进后屋'),('back-out','出后屋'),('shop-in','进铺子'),('shop-out','出铺子')]; J={}
import glob
for p in glob.glob(DS+'*.json'): J.update(json.load(open(p)))
b,d=board(20+7*236,60+6*350); text(d,24,20,'三扇门的连续画面，每格隔 1/15 秒。横线是脚底：换画面前后同一高度')
for j,(k,t) in enumerate(D):
    if k not in J: continue
    F=J[k]; c=next(i for i in range(1,len(F)) if F[i]['area']!=F[i-1]['area']); y=60+j*350
    ids=[c-1,c+1,c+3,c+5,c+7,c+9,c+11] if k.endswith('in') else [c-4,c-3,c-2,c-1,c,c+2,c+4]
    for i,f in enumerate(ids):
        f=max(0,min(len(F)-1,f)); q=im(f'{DS}{k}-{f:02d}.png'); fx,fy=[v*3 for v in F[f]['foot']]; w=690; hh=960; x0=int(max(0,min(q.width-w,390-w/2))); y0=int(max(0,min(q.height-hh,J[k][c]['foot'][1]*3-hh*.72))); q=q.crop((x0,y0,x0+w,y0+hh)).resize((230,320),Image.LANCZOS); b.alpha_composite(q,(20+i*236,y+24)); ly=int(y+24+(fy-y0)/3); d.line((20+i*236,ly,20+i*236+229,ly),fill=(255,215,94,255))
    text(d,24,y,t)
save(b,'5-进出门连拍')
S=[('greven_write0','写'),('greven_write1','写'),('greven_look','抬头'),('greven_press','按住纸'),('greven_stow','收铅笔'),('maeve_pin0','看轴销'),('maeve_pin1','转着看'),('maeve_greet','抬头'),('maeve_sweep1','挪桌面'),('maeve_invite','请坐'),('trader','粮商'),('carrier','脚夫'),('cat','猫')]; b,d=board(1960,420); x=24
for n,t in S:
    if n not in PM: continue
    f=PM[n]; q=big(crew.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])),2); q=q.crop(q.getbbox()); b.alpha_composite(q,(x,340-q.height)); text(d,x,360,t); x+=max(q.width,24*len(t))+22
save(b.crop((0,0,x,420)),'6-人物动作')
