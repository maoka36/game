"""展示图：PXFONT=字体.ttf[:补字.ttf] python sheets.py 输出目录 截图目录（play/shots.cjs 的输出） [录屏.mp4]
出：整条街（含人物）、佩剑两种状态、三种屏幕、同镜头来回、艾琳动作表、可搬动的件"""
import sys,os,json,subprocess,tempfile,numpy as np; from PIL import Image,ImageDraw,ImageFont; from fontTools.ttLib import TTFont
H=os.path.dirname(os.path.abspath(__file__))+'/'; ART=H+'../play/art/'; OUT,SH=sys.argv[1]+'/',sys.argv[2]+'/'; M=json.load(open(H+'../market.json')); im=lambda p:Image.open(p).convert('RGBA'); FT=[f for f in os.environ.get('PXFONT','').split(':') if f]; CM=[set(TTFont(f).getBestCmap()) for f in FT]; BG=(28,24,46,255); os.makedirs(OUT,exist_ok=True)
def text(d,x,y,s,size=24,fill=(255,231,174)):
    fs=[ImageFont.truetype(f,size) for f in FT]
    for ch in s: f=next((fs[i] for i,c in enumerate(CM) if ord(ch) in c),fs[0]); d.text((x,y),ch,font=f,fill=fill); x+=f.getlength(ch)
def board(w,h): i=Image.new('RGBA',(w,h),BG); return i,ImageDraw.Draw(i)
def save(i,n): big=i.width*i.height>1.6e6; i.convert('RGB').save(OUT+n+('.jpg' if big else '.png'),**(dict(quality=91,subsampling=0) if big else dict(optimize=True))); print(n,i.size)
big=lambda i,k:i.resize((i.width*k,i.height*k),0)
# 整条街 + 人
f=im(SH+'00-整条街.png'); X0,Y0=1760,-352; at=im(ART+'props.png'); P=json.load(open(ART+'props.json')); T=json.load(open(ART+'town.json')); tw=im(ART+'town.png'); E=json.load(open(ART+'eileen.json')); L=[]
def spr(sheet,q,x,y,flip): c=sheet.crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h'])); ax=q['w']-q['ax'] if flip else q['ax']; return (c.transpose(Image.FLIP_LEFT_RIGHT) if flip else c),(int(round(x-ax-X0)),int(round(y-q['ay']-Y0)))
def street(alt=None):
    o=im(SH+'00-换摆法.png') if alt else f.copy(); L=[(q['at'][1],*spr(tw,T[q['key']],*q['at'],q['face']<0)) for q in M['folk']]
    for q in M['props']: q={**q,**(alt or {}).get(q['id'],{})}; b=q['base']; L.append((np.mean([p[1] for p in b]) if len(b)>1 else b[0][1],*spr(at,P[q['kit']],round(q['at'][0]),round(q['at'][1]),False)))
    for _,c,p in sorted(L,key=lambda t:t[0]): o.alpha_composite(c,(max(0,p[0]),max(0,p[1])))
    return o
save(big(street().crop((0,0,1280,930)),2),'1-整条市场街')
def row(names,labels,w,h,n,crop=None):
    b,d=board(len(names)*(w+20)+20,h+70)
    for i,(k,t) in enumerate(zip(names,labels)): c=im(SH+k+'.png'); c=c.crop(crop) if crop else c; c.thumbnail((w,h),1) if c.width>w else None; b.paste(c,(20+i*(w+20),54)); text(d,20+i*(w+20),14,t)
    save(b,n)
row(['01-面包房门前','03-前店','02-酒馆门前','04-酒馆里'],['面包房门前','推门进前店','铜壶酒馆门前','推门进酒馆'],780,1688,'2-两扇新门')
row(['06-艾琳-未交','07-艾琳-已交'],['普通执勤：平常手机上看到的大小','巡防剑已交：同一个位置'],780,1688,'3-艾琳佩剑两种状态')
# 近看：同一帧放大
b,d=board(1240,760)
for i,(k,t) in enumerate((('06-艾琳-未交','未交：腰上空着'),('07-艾琳-已交','已交：剑挂在右腰，盾在左手'))):
    c=im(SH+k+'.png'); s=M['patrol']['stops'][0]['at']; a=np.array(c.convert('RGB')); z=json.load(open(SH+'at.json'))[k]; x,y=z; c=c.crop((int(x-150),int(y-270),int(x+150),int(y+50))).resize((600,640),0); b.paste(c,(13+i*614,70)); text(d,20+i*614,22,t,24)
save(b,'4-佩剑近看')
b,d=board(640+20+844*2+60,1210)
for k,t,x,y,w in (('09-小屏','320×568',20,54,640),('08-横屏','844×390',680,54,1688)): c=im(SH+k+'.png'); b.paste(c.resize((w,round(c.height*w/c.width)),0) if c.width!=w else c,(x,y)); text(d,x,14,t)
for k,(alt,t) in enumerate(((None,'原来的摆法'),(M['altProps'],'换一套摆法：挪走的地方地是完整的'))): b.paste(street(alt).crop((446,350,1280,640)),(680+k*854,900)); text(d,680+k*854,862,t)
save(b,'5-小屏、横屏和换摆法')
# 件
K=sorted(P,key=lambda k:-P[k]['h']); W=sum(P[k]['w']*3+40 for k in K)+40; b,d=board(W,560); x=40; names=dict(fruit='水果摊',pots='陶罐摊',well='水井',lamp='街灯',tree='盆栽',bench='长凳',barrel='木桶',crate='果箱',sign='路牌')
for k in K: q=P[k]; c=big(at.crop((q['x'],q['y'],q['x']+q['w'],q['y']+q['h'])),3); b.alpha_composite(c,(x,470-c.height)); text(d,x,500,names[k]); n=sum(p['kit']==k for p in M['props']); text(d,x,528,f'用了 {n} 处',12,(190,176,210)); x+=q['w']*3+40
save(b,'6-可搬动的件')
if len(sys.argv)>3:   # 同一镜头的来回：从连续录屏里按时间抽帧
    J=json.load(open(sys.argv[3].replace('.mp4','.json'))); N=12; D=len(J['帧'])/J['fps']; ts=[D*(i+.35)/N for i in range(N)]; ts=[t+.9 for _,t in ((0,s[0]) for s in J['段落'])][:N] or ts; b,d=board(20+6*300,20+2*690); tmp=tempfile.mkdtemp()
    for i,t in enumerate(ts): p=f'{tmp}/{i}.png'; subprocess.run([os.environ.get('FFMPEG','ffmpeg'),'-y','-loglevel','error','-ss',str(t),'-i',sys.argv[3],'-frames:v','1',p]); c=im(p); c=c.resize((280,606),Image.LANCZOS); b.paste(c,(20+i%6*300,54+i//6*690)); text(d,20+i%6*300,16+i//6*690,J['段落'][i][1] if i<len(J['段落']) else f'{t:.0f} 秒')
    save(b,'7-一口气走完')
    # 两扇新门：每次过门前后各取几帧，镜头不切、不黑屏、不跳位
    A=[q[0] for q in J['帧']]; X=[i for i in range(1,len(A)) if A[i]!=A[i-1] and {A[i],A[i-1]}&{'bakery-front','kettle-tavern'}]; NM={'bakery-front':'前店','kettle-tavern':'酒馆'}; dt=(-.5,-.3,-.15,0,.15,.3,.5,.8); W,HH=280,330; b,d=board(20+len(dt)*(W+12),16+len(X)*(HH+48))
    for r,k in enumerate(X):
        t0=k/J['fps']; text(d,20,16+r*(HH+48),('进' if A[k] in NM else '出')+NM.get(A[k],NM.get(A[k-1]))+f'  {t0:.1f} 秒处，前 0.5 秒到后 0.8 秒')
        for i,o in enumerate(dt): p=f'{tmp}/d{r}{i}.png'; subprocess.run([os.environ.get('FFMPEG','ffmpeg'),'-y','-loglevel','error','-ss',str(max(0,t0+o)),'-i',sys.argv[3],'-frames:v','1',p]); b.paste(im(p).crop((0,440,780,1360)).resize((W,HH),Image.LANCZOS),(20+i*(W+12),48+r*(HH+48)))
    save(b,'8-进出两扇新门连拍')
