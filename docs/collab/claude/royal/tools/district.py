"""街区数据：同一坐标系（第五轮街角左上角 = (0,0)，1 单位 = 1 美术像素）。运行后写出 ../district.json。"""
import math,json,os
C,S=math.cos(math.radians(18)),math.sin(math.radians(18)); D=.5; ORIGIN=(950,384); HERE=os.path.dirname(os.path.abspath(__file__))+'/'
def P(e,n,y=0,d=D): return [round(ORIGIN[0]+e*C-n*S,1),round(ORIGIN[1]-d*(e*S+n*C)-y,1)]
poly=lambda *q:[P(*a) for a in q]
def ring(e,n,r,k=18): return [P(e+r*math.cos(i*2*math.pi/k),n+r*math.sin(i*2*math.pi/k)) for i in range(k)]
SCENES={'street':dict(x=0,y=0,w=576,h=576),'square':dict(x=576,y=-320,w=736,h=1024),'quay':dict(x=960,y=-352,w=640,h=800),'bakery':dict(x=1536,y=-256,w=576,h=704),'east':dict(x=1248,y=-200,w=384,h=904)}
# 可走地面。stairs 的 y 已含台阶高度，走在上面画面自然升高
FLOOR={
 'square':poly((-430,-262),(-344,-262),(-344,-24),(-150,-42),(-150,-222),(150,-222),(150,-42),(250,-42),(256,-12),(256,66),(320,66),(320,-12),(334,-50),(526,-50),(526,66),(686,66),(686,-640),(-430,-640)),
 'stairs':poly((-120,-216),(120,-216),(120,-92,54),(54,-40,54),(46,20,54),(-46,20,54),(-54,-40,54),(-120,-92,54)),
 'quay':poly((-290,72),(256,72),(320,66),(334,76),(526,76),(526,62),(690,62),(690,216),(-290,216)),
 'lane':poly((690,-260),(690,216),(806,216),(812,182),(904,182),(904,116),(1046,116),(1062,100),(1090,74),(1500,74),(1500,-260))}
BLOCK={'fountain':ring(112,-470,84),'notice-board':poly((-256,-176),(-172,-176),(-172,-160),(-256,-160)),'lamp-square':ring(-262,-318,11),'bench':poly((168,-82),(236,-82),(236,-58),(168,-58)),'lamp-quay':ring(196,212,11),'lamp-quay-2':ring(586,212,11), 'lamp-trail':ring(340,150,11),'guide-post':ring(748,62,9)}
# 前景遮挡：人的脚底在 base 线以北（画面上方）时，把这件盖在人前面
OCC={'house-west':[(-434,-254),(-348,-254)],'house-east':[(338,70),(520,70)],'guild-wing':[(-238,62),(238,62)],'notice-board':[(-256,-168),(-172,-168)],'lamp-square':[(-270,-318),(-254,-318)],'lion':[(-146,-214),(146,-214)],'fountain':[(30,-470),(194,-470)],'bench':[(168,-70),(236,-70)],'arch':[(238,2),(338,2)],'lamp-quay':[(188,212),(204,212)],'lamp-trail':[(330,150),(350,150)],'guide-post':[(705,62),(786,62)],'lamp-guild':[(909,125),(1043,125)],'yard':[(1050,0),(1130,0)]}
DOORS={'shop':dict(at=[160,356],to='铺内'),'guild':dict(at=P(0,6,54),to='公会大厅（未做）'),'lamp-guild':dict(at=P(964,112),to='街灯公会后屋内景（未做）')}
LINKS=[dict(a='street',b='square',at=[576,600],how='同一地面直接走，镜头连续卷动'),dict(a='square',b='quay',at=P(288,28),how='镜头不动；人过拱门中线，公会剖到脚踝高，约 0.25 秒'),dict(a='square',b='quay',at=P(606,62),how='绕过东侧民居，同一地面直接走'),dict(a='quay',b='bakery',at=P(690,130),how='同一地面直接走，镜头连续卷动')]
if __name__=='__main__':
    json.dump(dict(unit='1 = 1 美术像素；世界坐标 = 街区坐标 + (735,3074)',camera=dict(yaw=18,depth=D,person=110,view=[260,523],foot=dict(street=.62,square=.8,quay=.72,bakery=.68)),scenes=SCENES,floor=FLOOR,block=BLOCK,occluders={k:[P(*a) for a in v] for k,v in OCC.items()},doors=DOORS,links=LINKS),open(HERE+'../district.json','w'),ensure_ascii=False,indent=1)
