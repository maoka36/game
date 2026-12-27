import sys,numpy as np,cv2,onnxruntime as ort,torch
from PIL import Image
S='./'; src,out=sys.argv[1:3]
im=np.array(Image.open(src).convert('RGB')); h,w=im.shape[:2]; s=1024; k=s/max(h,w); r=cv2.resize(im,(int(w*k),int(h*k))).astype('float32')/255
pad=np.zeros((s,s,3),'float32'); y,x=(s-r.shape[0])//2,(s-r.shape[1])//2; pad[y:y+r.shape[0],x:x+r.shape[1]]=r
o=ort.InferenceSession(S+'models/seg.onnx',providers=['CPUExecutionProvider']); m=o.run(None,{o.get_inputs()[0].name:pad.transpose(2,0,1)[None]})[0][0,0]
m=cv2.resize(m[y:y+r.shape[0],x:x+r.shape[1]],(w,h)); Image.fromarray((m.clip(0,1)*255).astype('uint8')).save(out)
