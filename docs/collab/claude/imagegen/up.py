import sys,torch,torch.nn as nn,torch.nn.functional as F,numpy as np
from PIL import Image
S='./'
class RDB(nn.Module):
    def __init__(s,n=64,g=32):
        super().__init__(); [setattr(s,f'conv{i+1}',nn.Conv2d(n+i*g,g if i<4 else n,3,1,1)) for i in range(5)]
    def forward(s,x):
        c=[x]
        for i in range(4): c.append(F.leaky_relu(getattr(s,f'conv{i+1}')(torch.cat(c,1)),.2))
        return s.conv5(torch.cat(c,1))*.2+x
class RRDB(nn.Module):
    def __init__(s): super().__init__(); s.rdb1,s.rdb2,s.rdb3=RDB(),RDB(),RDB()
    def forward(s,x): return s.rdb3(s.rdb2(s.rdb1(x)))*.2+x
class Net(nn.Module):
    def __init__(s):
        super().__init__(); C=lambda a,b:nn.Conv2d(a,b,3,1,1); s.conv_first=C(3,64); s.body=nn.Sequential(*[RRDB() for _ in range(6)]); s.conv_body=C(64,64); s.conv_up1=C(64,64); s.conv_up2=C(64,64); s.conv_hr=C(64,64); s.conv_last=C(64,3)
    def forward(s,x):
        L=lambda t:F.leaky_relu(t,.2); f=s.conv_first(x); f=f+s.conv_body(s.body(f)); f=L(s.conv_up1(F.interpolate(f,scale_factor=2))); f=L(s.conv_up2(F.interpolate(f,scale_factor=2))); return s.conv_last(L(s.conv_hr(f)))
n=Net().eval(); n.load_state_dict(torch.load(S+'models/esr.pth',weights_only=True)['params_ema']); n=n.to(torch.bfloat16)
im=torch.from_numpy(np.array(Image.open(sys.argv[1]).convert('RGB'))).permute(2,0,1)[None].float()/255; H=im.shape[2]; o=[]
with torch.no_grad():
    for y in range(0,H,256):
        a,b=max(0,y-16),min(H,y+272); t=n(im[:,:,a:b].bfloat16()).float(); o.append(t[:,:,(y-a)*4:(y-a)*4+(min(H,y+256)-y)*4])
r=torch.cat(o,2)[0].clamp(0,1).permute(1,2,0).numpy(); Image.fromarray((r*255).round().astype('uint8')).resize((im.shape[3]*2,H*2),Image.LANCZOS).save(sys.argv[2])
