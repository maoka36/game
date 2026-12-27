"""编号图缩到 1 倍存进 masks/，供拆层和拼画面用"""
import sys,os,json,numpy as np; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/'; os.makedirs(H+'masks',exist_ok=True); json.dump(json.load(open(sys.argv[1]+'/ids.json')),open(H+'masks/ids.json','w'))
for n in ('square','quay','bakery','kit','seam','east'):
    im=Image.open(f'{sys.argv[1]}/{n}_id.png').convert('RGB'); a=np.array(im.resize((im.width//2,im.height//2),0)).astype(int); v=np.round(a[...,0]/3); v[a[...,2]<200]=0; Image.fromarray(v.astype('uint8')).save(H+f'masks/{n}.png',optimize=True)
