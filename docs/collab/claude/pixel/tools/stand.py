"""只重画五个人侧面站定的图（ryan/ella/finn/lea/bran 的 *_side），直接补进现有图集：python tools/stand.py 原图目录 [预览.png]
图集里别的格子、位置、调色板一律不动。"""
import sys,os,json,numpy as np; H=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,H); import rig,rigs; from PIL import Image
A=H+'../art/'; M=json.load(open(A+'people.json')); im=Image.open(A+'people.png'); tr=im.info.get('transparency',0); idx=np.array(im); pal=np.array(im.getpalette(),'uint8').reshape(-1,3); used=np.unique(idx[idx!=0]); row=[]
for who in ('ryan','ella','finn','lea','bran'):
    n=who+'_side'; f=M[n]; r=getattr(rigs,n)(); r_=[idx[M[k]['y']:M[k]['y']+M[k]['h'],M[k]['x']:M[k]['x']+M[k]['w']] for k in M if k.startswith(who)]; own=np.unique(np.concatenate([q.reshape(-1) for q in r_])); own=own[own!=0]   # 只用这个人自己已有的颜色
    a=rig.side(r,0,still=True).done(pal[own].astype('float32')); X0,Y0=r['art'].W//2-f['ax'],r['art'].H-rig.FOOT-f['ay']; keep=(a[...,3]>0).sum(); a=a[Y0:Y0+f['h'],X0:X0+f['w']]; assert (a[...,3]>0).sum()==keep,n   # 格子大小、锚点照旧，表情贴片不用跟着改
    d=((a[...,None,:3].astype(int)-pal[own].astype(int)[None,None])**2).sum(-1); q=np.where(a[...,3]>0,own[d.argmin(-1)],0)
    box=np.s_[f['y']:f['y']+f['h'],f['x']:f['x']+f['w']]; old=idx[box].copy(); idx[box]=q; top=f['h']*6//10; print(n,'上半身变动像素',int((old[:top]!=q[:top]).sum()),'腿脚变动像素',int((old[top:]!=q[top:]).sum())); row.append((old,q))
o=Image.fromarray(idx,'P'); o.putpalette(pal.reshape(-1).tolist()); 
if '--write' in sys.argv: o.save(A+'people.png',optimize=True,transparency=tr)
else:
    V=Image.new('RGB',(5*330,460),(92,74,82))
    for i,p in enumerate(row):
        for j,q in enumerate(p): b=np.dstack([pal[q],(q>0)*np.uint8(255)]); b=Image.fromarray(b.astype('uint8')); b=b.resize((b.width*3,b.height*3),0); V.paste(b,(i*330+j*165,440-b.height),b)
    V.save(sys.argv[2])
