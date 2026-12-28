"""对比图：PXFONT=像素字体.ttf python sheet.py 截图目录 输出.png。大头取自 faces.py 的同一份笔画，下排是实机截图原样"""
import sys,os; from PIL import Image,ImageDraw,ImageFont
D,O=sys.argv[1],sys.argv[2]; sys.argv=sys.argv[:1]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import faces as F
f=lambda n:ImageFont.truetype(os.environ['PXFONT'],n); BG,IN,GO=(27,20,32),(255,241,207),(224,168,84); W=1640; V=Image.new('RGB',(W,2250),BG); d=ImageDraw.Draw(V)
d.text((40,28),'平常脸不笑，笑要有原因',font=f(48),fill=IN); d.text((40,92),'艾拉和布兰先试。身子和动作没动，只换眉、眼、嘴',font=f(24),fill=GO)
K=8
def row(y,v,x0,items):
    for i,(k,t,u) in enumerate(items):
        a=Image.fromarray(F.paint(F.cut(v),F.FACES[v].get(k,[]))[2:48,x0:x0+46]); c=Image.new('RGB',(46*K,46*K),(92,74,82) if i else (60,56,66)); a=a.resize((a.width*K,a.height*K),0); c.paste(a,(0,0),a); X=40+i*396; V.paste(c,(X,y)); d.text((X,y+46*K+8),t,font=f(36),fill=GO if i==0 else IN); d.text((X,y+46*K+50),u,font=f(24),fill=(190,170,170))
row(150,'ella_down',6,[('old','旧：一直浅笑','不管发生什么都这样'),('calm','新的平常脸','嘴放平，专注'),('joy','打出好剑','笑开，眼睛眯起'),('frown','剑打坏了','皱眉，嘴角往下')])
row(640,'bran',4,[('old','旧：一直咧嘴','站着不动也在笑'),('calm','新的平常脸','挑眉，嘴角绷着'),('grin','被夸、拿到合手的剑','这时才咧嘴'),('grit','剑太重','咬牙冒汗，嘴上不说')])
d.text((40,1140),'游戏里的实际大小',font=f(36),fill=IN)
for i,(k,t) in enumerate((('old','旧脸'),('calm','新脸：平常'),('joy','好剑、被夸'),('frown','打坏、太重'))):
    im=Image.open(f'{D}/{k}.png').convert('RGB').crop((330,100,714,1000)); X=40+i*396; V.paste(im,(X,1200)); d.text((X,2116),t,font=f(36),fill=GO if i==0 else IN)
d.text((40,2180),'旁边的莉雅还没改，正好可以对比',font=f(24),fill=(190,170,170)); V.save(O,optimize=True)
