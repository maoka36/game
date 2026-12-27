"""合成走动演示（不是实机）：真实人物帧 + 本轮场景 + 真实遮挡规则。python walk.py 输出.mp4 [起,止 秒]"""
import sys,math,subprocess,numpy as np; from PIL import Image; from district import P; from board import World,VW,VH,SCENES
W=World(); p=lambda *a:tuple(P(*a)); V=150; FPS=30
# (点, 停留秒)；路线用街区坐标
GO=[((160,362),.4),((220,440),0),((400,540),0),((560,600),0),((680,618),0),(p(-160,-330),0),(p(0,-262),0),(p(0,-216),0),(p(0,-92,54),0),(p(0,-66,54),1.3),(p(0,-92,54),0),(p(0,-216),0),(p(40,-262),0),(p(110,-266),1.6),(p(180,-200),0),(p(278,-110),0),(p(284,10),0),(p(284,110),0),(p(420,140),1.0),(p(700,120),0),(p(860,80),0),(p(912,74),1.4),(p(700,120),0),(p(420,120),0),(p(284,110),0),(p(284,10),0),(p(278,-110),0),(p(200,-190),.6)]
def path():
    pos=[]; x,y=GO[0][0]
    for i,((tx,ty),w) in enumerate(GO):
        d=math.hypot(tx-x,ty-y); n=max(1,round(d/V*FPS)) if d>1 else 0
        for k in range(n): pos.append((x+(tx-x)*(k+1)/n,y+(ty-y)*(k+1)/n,True))
        x,y=tx,ty; pos+= [(x,y,False)]*round(w*FPS)
    a=np.array([q[:2] for q in pos]); mv=[q[2] for q in pos]   # 拐角稍微走圆
    k=np.ones(9)/9; b=np.stack([np.convolve(np.pad(a[:,i],4,mode='edge'),k,'valid') for i in (0,1)],1); return b,mv
def main():
    pts,mv=path(); T=[float(v)*FPS for v in sys.argv[2].split(',')] if len(sys.argv)>2 else (0,len(pts)); print(len(pts)/FPS,'s')
    ff=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','780x1688','-r',str(FPS),'-i','-','-c:v','libx264','-crf','23','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[1]],stdin=subprocess.PIPE)
    dist=0; cam=None; d,flip='down',False; fade=0; look=.62; gate=p(284,24)[1]
    for i,(x,y) in enumerate(pts):
        dx,dy=(pts[i]-pts[i-1]) if i else (0,0); s=math.hypot(dx,dy); dist+=s
        if s>.6:
            if abs(dx)>abs(dy)*.9: d,flip='side',dx>0
            else: d,flip=('down' if dy>0 else 'up'),False
        behind=y<gate+(x-p(284,24)[0])*-.16 and x>1120 and not (x<1130 and y>300)   # 过了拱门中线
        north=behind; fade=min(1,fade+4/FPS) if north else max(0,fade-4/FPS); area='bakery' if x>1500 else 'quay' if north else 'square'
        want=.62 if x<200 else .84 if 600<x and area=='square' else .74 if area!='square' else .62+(x-200)/400*.22; look+=(want-look)*.06
        L=(0,1312,0 if x<520 else -320,720) if area=='square' else (960,2112,-352,448); tx=min(max(x-VW/2,L[0]),L[1]-VW); ty=min(max(y-VH*look,L[2]),L[3]-VH); cam=(tx,ty) if cam is None else (cam[0]+(tx-cam[0])*.12,cam[1]+(ty-cam[1])*.12)
        key=f'ella_{d}{int(dist/64*12)%12}' if s>.6 else ('ella' if d=='down' else f'ella_{d}'); key=key if key in W.meta else 'ella'
        if not(T[0]<=i<T[1]): continue
        folk=[q for q in [('guard',False,*p(-84,-70,54)),('guard',True,*p(84,-70,54)),('nora',True,*p(178,-262)),('bran',False,232,352)] if q[0] in W.folk or q[0]=='bran']
        if area!='square': folk=[]
        f=(('quay' if area=='square' else 'square'),1-abs(fade-(0 if area=='square' else 0))) if 0<fade<1 else None
        if area=='square' and 0<fade<1: f=('quay',fade)
        v,_=W.view(area,(key,flip and d=='side',x,y),look,folk,cam=cam,fade=f); ff.stdin.write(W.phone(v).tobytes())
    ff.stdin.close(); ff.wait()
if __name__=='__main__': main()
