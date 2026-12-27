"""出连续手机分镜。python story.py 输出目录"""
import sys; from PIL import Image; from district import P; from board import World
W=World(); O=sys.argv[1]+'/'; p=lambda *a:tuple(P(*a))
G=[('guard',False,*p(-84,-70,54)),('guard',True,*p(84,-70,54))]
E=lambda d,i,x,flip=False:(f'ella_{d}{i}',flip,*x)
F=[('03-街角往东','square',E('side',5,(560,604),True),.8,[],{}),('04-广场入口','square',E('side',4,p(-300,-420),True),.84,G,{}),('05-石阶下','square',E('up',2,p(0,-236)),.84,G,{}),('06-正门前','square',E('up',7,p(0,-78,54)),.84,G,{}),
('07-水沟边','square',E('side',1,p(96,-262),True),.84,G+[('nora',True,*p(168,-250))],{}),('08-侧拱前','square',E('up',5,p(284,-90)),.84,G,{}),
('09-拱下','square',E('up',8,p(284,20)),.84,G,{}),('10-穿过侧拱','quay',E('up',9,p(284,34)),.84,[],{}),('11-河岸','quay',E('side',2,p(420,150),True),.72,[],{}),('12-往小灯走','bakery',E('side',9,p(700,120),True),.68,[],{}),('13-后屋门口','bakery',E('up',3,p(904,64)),.68,[('nora',False,*p(1010,70))],{}),
('14-回程-后巷','bakery',E('side',6,p(740,120)),.68,[],{}),('15-回程-拱后','quay',E('down',2,p(284,110)),.72,[],{}),('16-回程-出拱','square',E('down',7,p(284,-60)),.84,G,{}),('17-回程-广场','square',E('side',3,p(-300,-420)),.84,G,{}),('18-回程-街角','square',E('side',8,(500,590)),.78,[],{})]
CAP={'03':'街角的石板直接铺进广场，没有切换。','04':'绕过屋角，公会忽然占满画面。左手是告示板。','05':'站在石阶下。徽记压在头顶，人只到台阶的一半。','06':'两名卫兵看着前方，没人低头看那张收据。','07':'退单被吹进水沟，诺拉捞了起来。','08':'顺着水沟走到侧拱。拱下亮着一盏青绿帽的小灯。','09':'踏进拱门，河对岸的钟面升到屋顶上方。','10':'过了拱门中线，公会退成矮墙，镜头和人都没动。','11':'河岸。石桥、钟塔在左，柱子在身后。','12':'桥头路牌。左边金狮回广场，右边木牌往巷里。','13':'面包房旁的小屋。门边青绿帽提灯，檐下一排会员的灯。','14':'从后屋出来，先看见路牌上的金狮和桥。','15':'走到拱门后面，柱子挡住半个人。','16':'穿出来，广场和石阶在原来的位置。','17':'回到告示板前，往左就是铁匠街。','18':'再走几步，家门口的炉光。'}
if __name__=='__main__':
    import json; go,back=[['01-铺内出门','铁匠铺里，拿上第一张收据出门。',1],['02-门外街角','门外街角，往右下走。',1]],[]
    for n,a,h,l,f,k in F:
        f=[q for q in f if q[0] in W.folk or q[0] in W.meta]; v,c=W.view(a,h,l,f,**k); W.phone(v).save(O+n+'.png',optimize=True); (back if '回程' in n else go).append([n,CAP[n[:2]],0]); print(n,c)
    a,b,*r=E('up',8,p(284,24)); v,c=W.view('square',(a,b,*r),.84,[q for q in G if q[0] in W.folk]); W.phone(v).save(O+'arch-a.png',optimize=True); v,_=W.view('quay',(a,b,*r),.84,[],cam=c); W.phone(v).save(O+'arch-b.png',optimize=True)
    json.dump(dict(go=go,back=back),open(O+'frames.json','w'),ensure_ascii=False,indent=1)
