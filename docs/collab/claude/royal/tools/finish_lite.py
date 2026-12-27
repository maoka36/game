"""单张底图缩到 1 倍并限色"""
import os,sys,numpy as np,cv2; from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../../pixel/tools'); from px import quant
def load(p,size,n=160):
    a=np.array(Image.open(p).convert('RGB').resize(size,Image.BOX)).astype('float32'); b=cv2.GaussianBlur(a,(0,0),.8); return Image.fromarray(quant((a+(a-b)*.6).clip(0,255).reshape(-1,3),n).reshape(size[1],size[0],3))
