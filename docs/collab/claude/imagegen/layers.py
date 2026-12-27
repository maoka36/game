import numpy as np,cv2
from PIL import Image,ImageDraw
D='./'
im=np.array(Image.open('lea2x.png').convert('RGB')); m=np.array(Image.open('mask.png').resize((1664,2432),Image.BICUBIC)).astype('float32')/255
p=Image.new('L',(1664,2432),0); d=ImageDraw.Draw(p); an=np.arctan2(240,722); ux,uy=np.cos(an),np.sin(an); P=lambda s,t:((297+ux*s-uy*t)*2,(907+uy*s+ux*t)*2)
d.polygon([P(20,-17.6),P(720,-14.6),P(720,14.6),P(20,17.6)],fill=255); d.polygon([P(-200,-10),P(-60,-10),P(-60,10),P(-200,10)],fill=0)
m=np.clip((m-.42)/.3,0,1); m=np.maximum(m,cv2.GaussianBlur(np.array(p).astype('float32')/255,(0,0),.8))
n,l,st,_=cv2.connectedComponentsWithStats((m>.05).astype('uint8')); k=1+st[1:,4].argmax(); m*=(l==k)
fill=np.zeros_like(m,dtype='uint8'); cs,_=cv2.findContours((m>.5).astype('uint8'),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
Image.fromarray(np.dstack([im,(m*255).astype('uint8')])).save(D+'lea-cutout.webp',quality=84,alpha_quality=80,method=6)
s=cv2.resize(im,(416,608),interpolation=cv2.INTER_AREA); hole=cv2.dilate((cv2.resize(m,(416,608))>.03).astype('uint8'),np.ones((9,9))); f=cv2.inpaint(s,hole,5,cv2.INPAINT_TELEA); f=cv2.resize(cv2.GaussianBlur(f,(0,0),2),(1664,2432),interpolation=cv2.INTER_CUBIC)
w=cv2.GaussianBlur(cv2.dilate((m>.03).astype('float32'),np.ones((13,13))),(0,0),4)[...,None]; bg=(im*(1-w)+f*w).astype('uint8'); Image.fromarray(bg).save(D+'lea-scene.webp',quality=80,method=6)
Image.fromarray(bg).resize((416,608)).save('bg.png')
