from job import *
n="bare hands, extra fingers, fused fingers, deformed hand, gold blade"
G="close-up, brown leather gloves, clenched fist gripping sword hilt, correct hand anatomy, thumb and four fingers, dark blue wrapped grip, golden wing crossguard, white dress, stone bridge, sunny meadow"
for s in (1,2): job(f'A{s}',G,s,1152,800,20,n=n,init='gA.png',mask='mA.png',str=.55)
job('B1',"close-up, silver steel longsword blade, straight blade, polished steel, reflection, white long dress folds, green grass, flowers, sunny",3,1152,576,18,n="gold blade, hand, person",init='gB.png',mask='mB.png',str=.5)
job('C1',"close-up, brown leather glove, relaxed hand hanging at side, correct hand anatomy, white dress, green meadow",4,768,768,20,n=n,init='gC.png',mask='mC.png',str=.55)
