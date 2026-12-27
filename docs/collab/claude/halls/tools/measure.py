"""在真实截图里找掌柜的像素，量每扇门换画面前后的脚位和人高：python measure.py doorshots目录 输出.md
做法：把截图缩回 1 倍，用走路和站立的每一帧去做带遮罩的匹配，三种大小（0.94、1、1.06）里取最像的。不依赖游戏自己报的坐标。"""
import sys,os,json,glob,numpy as np,cv2; from PIL import Image
D,OUT=sys.argv[1]+'/',sys.argv[2]; H=os.path.dirname(os.path.abspath(__file__))+'/'; P=json.load(open(H+'../../pixel/art/people.json')); A=np.array(Image.open(H+'../../pixel/art/people.png').convert('RGBA')); F={k:v for k,v in P.items() if k.startswith('ella_') and 'blink' not in k}
def find(im,near):
    best=(9e9,)
    for sc in (1,.94,1.06):
        for n,f in F.items():
            t=A[f['y']:f['y']+f['h'],f['x']:f['x']+f['w']]
            for fl in ((0,1) if '_side' in n else (0,)):
                q=t[:,::-1] if fl else t; ax=f['w']-f['ax'] if fl else f['ax']
                if sc!=1: q=cv2.resize(q,None,fx=sc,fy=sc,interpolation=cv2.INTER_NEAREST)
                h,w=q.shape[:2]; m=(q[...,3]>0).astype('uint8'); X=int(near[0]-ax*sc)-9; Y=int(near[1]-f['ay']*sc)-9; X=max(0,X); Y=max(0,Y); r=im[Y:Y+h+18,X:X+w+18]
                if r.shape[0]<h or r.shape[1]<w: continue
                s=cv2.matchTemplate(r.astype('float32'),q[...,:3].astype('float32'),cv2.TM_SQDIFF,mask=np.dstack([m]*3).astype('float32')); s=np.nan_to_num(s,nan=9e9,posinf=9e9); v=s.min()/m.sum()/3
                if v<best[0]: y,x=np.unravel_index(s.argmin(),s.shape); best=(v,X+x+ax*sc,Y+y+f['ay']*sc,sc,n)
    return best
NAME={'shop-out':'铺门 出','shop-in':'铺门 进','hall-in':'金狮 进','hall-out':'金狮 出','back-in':'后屋 进','back-out':'后屋 出'}; rows=[]; J={}
for p in glob.glob(D+'*.json'): J.update(json.load(open(p)))
for d in NAME:
    if d not in J: continue
    R=J[d]; k=next(i for i in range(1,len(R)) if R[i]['area']!=R[i-1]['area']); M=[]
    for i in (k-1,k,k+1,k+4): im=np.array(Image.open(f'{D}{d}-{i:02d}.png').convert('RGB').resize((390*2//3,844*2//3),Image.NEAREST)) if False else np.array(Image.open(f'{D}{d}-{i:02d}.png').convert('RGB'))[1::3,1::3]; M.append(find(im,R[i]['foot']))
    a,b,c,e=M; rows.append(f"| {NAME[d]} | {a[1]:.0f}, {a[2]:.0f} | {b[1]:.0f}, {b[2]:.0f} | {np.hypot(b[1]-a[1],b[2]-a[2]):.1f} | {c[1]:.0f}, {c[2]:.0f} | {a[3]:.2f} → {b[3]:.2f} → {e[3]:.2f} | {max(m[0] for m in M)**.5:.0f} |"); print(rows[-1])
open(OUT,'w').write('| 门 | 换画面前一帧脚位 | 后一帧 | 相差 | 再下一帧 | 人的大小（前 → 后 → 4 帧后） | 匹配误差 |\n|---|---|---|---|---|---|---|\n'+'\n'.join(rows)+'\n')
