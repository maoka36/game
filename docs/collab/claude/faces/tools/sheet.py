"""对比图：PXFONT=像素字体.ttf python sheet.py 截图目录 输出.png。大头取自 faces.py 的同一份笔画，下排是实机截图"""
import sys,os; from PIL import Image,ImageDraw,ImageFont
D,O=sys.argv[1],sys.argv[2]; sys.argv=sys.argv[:1]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import faces as F
f=lambda n:ImageFont.truetype(os.environ['PXFONT'],n); BG,IN,GO,DIM=(27,20,32),(255,241,207),(224,168,84),(190,170,170); K=5; N=44*K; W=1500; V=Image.new('RGB',(W,2900),BG); d=ImageDraw.Draw(V)
d.text((40,28),'平常脸不笑，笑要有原因',font=f(48),fill=IN); d.text((40,92),'每人三格：旧脸、平常、有事的时候。身子和动作没动',font=f(24),fill=GO)
L=[('艾拉','ella_down',8,'joy','打出好剑'),('莱恩','ryan_down',4,'joy','打出好剑'),('布兰','bran',4,'grit','剑太重'),('莉雅','lea',8,'joy','收到剑'),('芬恩','finn_down',4,'oh','剑打坏了'),('诺拉','nora',6,'smile','交谈时'),('梅芙','maeve_greet',2,'smile','请你坐'),('水果摊主','fruiter',14,'smile','搭话时'),('卖陶罐的','potter',3,'smile','搭话时'),('面包师傅','baker',12,'smile','搭话时'),('酒馆掌柜','barkeep',2,'smile','搭话时')]
for i,(who,v,x0,k,t) in enumerate(L):
    X,Y=40+i%2*730,150+i//2*286
    for j,q in enumerate(('old','calm',k)):
        a=Image.fromarray(F.paint(F.cut(v),F.FACES[v].get(q,[]))[4:48,x0:x0+44]); a=a.resize((a.width*K,a.height*K),0); c=Image.new('RGB',(N,N),(92,74,82) if j else (60,56,66)); c.paste(a,(0,0),a); V.paste(c,(X+j*(N+10),Y))
    for j,s in enumerate((who,'平常',t)): d.text((X+j*(N+10),Y+N+6),s,font=f(24),fill=IN if j==0 else GO if j==2 else DIM)
X,Y=770,150+5*286+20
for j,s in enumerate(('本来就不笑的没有动：','卫兵、文书、格雷文、粮商、脚夫、','老船工、买菜的人、艾琳。')): d.text((X,Y+j*40),s,font=f(24),fill=DIM)
Y=150+6*286+20; d.text((40,Y),'游戏里：掌柜、莉雅、芬恩一起反应',font=f(36),fill=IN)
for i,(k,t) in enumerate((('old','旧脸'),('calm','平常'),('good','打出好剑'),('bad','剑打坏了'))):
    im=Image.open(f'{D}/{k}.png').convert('RGB').crop((100,130,780,1070)).resize((340,470),0); X=40+i*360; V.paste(im,(X,Y+60)); d.text((X,Y+540),t,font=f(36),fill=GO if i==0 else IN)
V.crop((0,0,W,Y+615)).save(O,optimize=True)
