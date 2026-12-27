"""出对照图。python sheets.py 字体目录 输出目录 [cams route scale strip arch]
字体目录放 Fusion Pixel 12px 的 fp_latin.ttf、fp_extra.ttf（OFL-1.1）。"""
import sys,os,json,math,numpy as np; from PIL import Image,ImageDraw,ImageFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); from district import *; from board import World,VW,VH,png; import finish_lite as fl
FD,OUT=sys.argv[1]+'/',sys.argv[2]+'/'; O=H+'../'; os.makedirs(OUT,exist_ok=True); _f={}
BG,INK,GOLD,DIM,TEAL=(33,26,40),(246,234,208),(242,188,74),(182,168,178),(92,200,186)
def F(k,s): return _f.setdefault((k,s),ImageFont.truetype(FD+f'fp_{k}.ttf',s))
def pick(c,s): return F('latin' if ord(c)<0x2b0 else 'extra',s)
def width(t,s): return sum(pick(c,s).getlength(c) for c in t)
def text(d,xy,t,s=24,c=INK,w=None,lh=1.55,mid=False):
    x,y=xy
    for para in t.split('\n'):
        cur=''; L=[]
        for ch in para:
            if w and width(cur+ch,s)>w and ch not in '，。、；：）': L.append(cur); cur=ch
            else: cur+=ch
        for l in L+[cur]:
            q=x-(width(l,s)/2 if mid else 0)
            for ch in l: d.text((round(q),y),ch,font=pick(ch,s),fill=c); q+=pick(ch,s).getlength(ch)
            y+=int(s*lh)
    return y
def fit(im,w): return im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
def cams(W):
    ph=[]; V=json.load(open(H+'views.json'))
    for k in 'ACB':
        a=fl.load(H+f'raw/g_{k}.png',(264,568)); v=a.crop((2,22,262,545)).convert('RGBA'); q=V['cam'+k]; d=q['d']; Q=[('guard',False,-84,-70,54),('guard',True,84,-70,54),('ella_up2',False,0,-214,0)]
        dr=ImageDraw.Draw(v,'RGBA')
        for key,fl_,e,n,y in Q:
            px,py=P(e,n,y,d); px,py=px-q['x']-2,py-q['y']-22; sh=Image.new('RGBA',v.size); ImageDraw.Draw(sh).ellipse((px-20,py-6,px+20,py+5),fill=(24,16,40,90)); v.alpha_composite(sh); c,ax,ay=W.sprite(key,fl_); t=Image.new('RGBA',v.size); t.paste(c,(round(px-ax),round(py-ay))); v.alpha_composite(t)
        im=W.phone(v); im.save(OUT+f'cam-{k}.png',optimize=True); ph.append(im)
    st=Image.open(O+'phone/02-门外街角.png').convert('RGB'); L=[('现有街角（第五轮实机）','参照物。店面和石板的方向、人物大小都以它为准。',INK),('A 高位斜俯视 · 地面纵深 0.85','台阶、水沟、绕行路线看得最全。立面被压掉，徽记顶进界面框，屋里看不见纵深；和街角并排，地面像是翘起来。',INK),('推荐 折中 · 地面纵深 0.50','和街角同一坡度。徽记、柱廊、门内大厅、台阶、水沟同屏都在。',GOLD),('B 低位街景 · 地面纵深 0.30','立面最气派。台阶挤成一片，落脚点难分；广场南北走几步画面几乎不动，柱子后面的人容易丢。',INK)]
    w=560; g=44; im=Image.new('RGB',(g+4*(w+g),1690),BG); d=ImageDraw.Draw(im); text(d,(g,36),'同一座公会，同一个人，同一个站位，只改俯角',48); text(d,(g,112),'三张公会图用同一份灰模、同一束光、同一套绘制要求；人高 110 像素、门高、墙高都不变。',24,DIM)
    for i,(p,(a,b,c)) in enumerate(zip([st,ph[0],ph[1],ph[2]],L)):
        x=g+i*(w+g); q=fit(p,w); 
        if i==2: d.rectangle((x-10,170,x+w+10,190+q.height),fill=GOLD)
        im.paste(q,(x,180)); y=text(d,(x,212+q.height),a,24,c,w); text(d,(x,y+4),b,24,DIM,w)
    im.save(OUT+'01-角度对照.png',optimize=True)
def city(W,cut=False):
    im=Image.new('RGBA',(2112,1060),(*BG,255)); oy=352
    for n in ['bakery','quay','street','seam','square']:
        if n in W.im: q=SCENES.get(n) or dict(x=320,y=300); im.alpha_composite(W.im[n],(q['x'],q['y']+oy))
    return im,oy
def route(W):
    im,oy=city(W); im=im.resize((im.width*2,im.height*2),0); ov=Image.new('RGBA',im.size); d=ImageDraw.Draw(ov); m=lambda L:[(x*2,(y+oy)*2) for x,y in L]
    fl_=dict(FLOOR); fl_['street']=[[110,360],[204,340],[290,344],[352,326],[392,284],[482,284],[512,356],[536,394],[572,470],[600,574],[620,706],[330,706],[330,566],[6,566],[6,384],[64,366]]
    for k,v in fl_.items():
        if k=='quay': continue
        d.polygon(m(v),fill=(70,230,170,54))
    for v in BLOCK.values(): d.polygon(m(v),fill=(255,80,80,120))
    for k,v in OCC.items():
        if k in('guild-wing','house-east','lamp-quay','lamp-trail'): continue
        d.line(m([P(*q) for q in v]),fill=(255,214,60,255),width=8)
    ov.putalpha(Image.fromarray(np.where(np.array(im)[...,:3].astype(int).sum(-1)==sum(BG),0,np.array(ov)[...,3]).astype('uint8'))); d=ImageDraw.Draw(ov)
    p=lambda *a:tuple(P(*a)); go=[(160,362),(230,450),(400,540),(560,610),(690,622),p(-160,-330),p(0,-262),p(0,-216),p(0,-92,54),p(0,-62,54)]; alt=[p(0,-262),p(150,-262),p(280,-120),p(284,0)]; dash=[p(284,0),p(284,110),p(420,140),p(606,150)]; go2=[p(606,150),p(700,120),p(860,78),p(964,96)]; by=[p(280,-120),p(420,-130),p(590,-90),p(606,150)]
    def way(L,c,dashed=False,w=10):
        L=m(L)
        for a,b in zip(L,L[1:]):
            n=math.hypot(b[0]-a[0],b[1]-a[1]); k=0
            while k<n:
                e=min(n,k+(22 if dashed else n)); d.line([(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n),(a[0]+(b[0]-a[0])*e/n,a[1]+(b[1]-a[1])*e/n)],fill=c,width=w); k+=40 if dashed else n
        (x0,y0),(x1,y1)=L[-2:]; t=math.atan2(y1-y0,x1-x0); d.polygon([(x1+26*math.cos(t),y1+26*math.sin(t)),(x1+20*math.cos(t+2.3),y1+20*math.sin(t+2.3)),(x1+20*math.cos(t-2.3),y1+20*math.sin(t-2.3))],fill=c)
    way(go,(255,255,255,235)); way(alt,(120,240,225,255)); way(dash,(120,240,225,255),True); way(go2,(120,240,225,255)); way(by,(255,170,90,235),True,8)
    im.alpha_composite(ov); d=ImageDraw.Draw(im)
    def tag(x,y,t,c=INK,dx=0,dy=0):
        X,Y=x*2+dx,(y+oy)*2+dy; w=width(t,36)+36; d.rectangle((X-w/2,Y-30,X+w/2,Y+30),fill=(33,26,40,255),outline=c,width=3); text(d,(X,Y-20),t,36,c,mid=True)
    tag(130,140,'铁匠街七号'); tag(470,60,'往河边的坡巷',DIM); tag(*p(0,40,300),'金狮皇家公会',GOLD); tag(*p(-277,0,250),'大钟楼',DIM); tag(*p(288,0,215),'侧拱',TEAL); tag(*p(440,600,-30),'河对岸钟塔（走不到）',DIM,0,40); tag(*p(560,360),'石桥',DIM); tag(*p(960,130,190),'街灯公会后屋',TEAL); tag(*p(860,220,300),'面包房'); tag(*p(112,-560),'喷泉',DIM,0,10); tag(*p(606,-150),'绕行也能到河岸',(255,170,90)); tag(560,660,'街角与广场直接相连',INK)
    y=im.height; f=Image.new('RGB',(im.width,y+150),BG); f.paste(im.convert('RGB'),(0,0)); d=ImageDraw.Draw(f); x=50
    for c,t in (((70,200,150),'可走地面'),((255,80,80),'实物，走不过去'),((255,214,60),'遮挡线：人在线后面会被挡住'),((255,255,255),'进公会'),((120,240,225),'循灯找街灯公会，虚线段走在建筑后面'),((255,170,90),'绕行')): d.rectangle((x,y+52,x+44,y+92),fill=c); text(d,(x+60,y+52),t,36); x+=int(width(t,36))+150
    f=f.resize((f.width*2//3,f.height*2//3),Image.LANCZOS); f.save(OUT+'02-路线草图.png',optimize=True)
def scale(W):
    im,oy=city(W); v=im.crop((800,oy+40,1312,oy+560)); K=3; v=v.resize((v.width*K,v.height*K),0); f=Image.new('RGB',(v.width+980,v.height+60),BG); f.paste(v.convert('RGB'),(30,30)); d=ImageDraw.Draw(f); T=lambda x,y:((x-800)*K+30,(y-40)*K+30)
    for key,fx,e,n,y in (('ella',False,-20,-250,0),('guard',True,84,-70,54),('bran',False,60,-262,0),('ella_side3',True,274,-70,0)):
        if key not in W.meta and key not in W.folk: continue
        c,ax,ay=W.sprite(key,fx); px,py=P(e,n,y); c=c.resize((c.width*K,c.height*K),0); a,b=T(px-ax,py-ay); f.paste(c,(round(a),round(b)),c)
    def bar(x,y0,y1,t,c=GOLD,L=False): (a,b),(a,e)=T(x,y0),T(x,y1); d.line((a,b,a,e),fill=c,width=6); [d.line((a-14,q,a+14,q),fill=c,width=6) for q in (b,e)]; o=a-52-width(t,36) if L else a; d.rectangle((o+18,(b+e)/2-22,o+34+width(t,36),(b+e)/2+24),fill=BG); text(d,(o+26,(b+e)/2-18),t,36,c)
    a=P(-20,-250); bar(a[0]-34,a[1]-110,a[1],'人 110',L=True); a=P(-46,-36,54); bar(a[0],a[1]-172,a[1],'正门 172'); a=P(326,-8); bar(a[0]+6,a[1]-154,a[1],'侧拱 154',L=True); a=P(150,-216); bar(a[0]+10,a[1]-44,a[1],'44')
    x=v.width+80; y=text(d,(x,40),'一页比例说明',60,GOLD); y=text(d,(x,y+16),'单位是美术像素。手机上 1 像素放大 3 倍（2 倍屏），整幅画面宽 260、高 523。',30,DIM,860)
    for a,b in (('镜头','平行投影。人往里走，不会变小。朝向固定，东西向的墙往右上抬 9 度，与铁匠铺门脸一致。'),('纵深','地面往里 100，画面往上 50。墙、门、人永远按原高画。'),('人','掌柜 110，卫兵和布兰 118 上下。'),('门','民居门 100 到 124，公会正门 172。门越高，来头越大。'),('台阶','每级高 9，进深 20。公会门前六级，共 54，正好到掌柜的腰。'),('路','铺外石坪和广场用大石板，小巷和河岸用小卵石。看脚下就知道在谁的地界。'),('水沟','宽 18，从公会台阶一路流进河里，可以跨过去。'),('灯','冷白玻璃是公会的灯，暖黄是街灯，青绿铜帽是街灯公会的记号。'),('抬头','广场上把人放低到画面 84% 处，上方多露 115 像素。只平移，不缩放，不转镜头。')): text(d,(x,y+40),a,36,GOLD); y=text(d,(x+120,y+40),b,36,INK,760)
    f.save(OUT+'03-比例说明.png',optimize=True)
def strip(W):
    N=json.load(open(O+'phone/frames.json')); w=390; g=26
    for name,title,ks in (('04-连续画面-去程','去程：出店，进公会，循灯找到后屋',N['go']),('05-连续画面-回程','原路返回：同样的落点，同样的路标',N['back'])):
        cols=min(7,len(ks)); rows=math.ceil(len(ks)/cols); h=round(w*1688/780); im=Image.new('RGB',(g+cols*(w+g),130+rows*(h+190)),BG); d=ImageDraw.Draw(im); text(d,(g,30),title,48)
        for i,(f,t,live) in enumerate(ks): x=g+i%cols*(w+g); y=120+i//cols*(h+190); im.paste(fit(Image.open(O+f'phone/{f}.png').convert('RGB'),w),(x,y)); q=text(d,(x,y+h+14),('实机截图 ' if live else '静态分镜 ')+f[:2],24,TEAL if live else DIM); text(d,(x,q),t,24,INK,w,1.4)
        im.save(OUT+name+'.png',optimize=True)
if __name__=='__main__':
    W=World(); [globals()[k](W) for k in (sys.argv[3:] or ['cams','route','scale','strip'])]
