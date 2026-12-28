"""收拾定稿原稿：python clean.py 画师目录 → ../raw/{three,front,side,back,p_*}.png。眼睛统一成紫色"""
import sys,os,numpy as np,cv2; from PIL import Image
D=sys.argv[1]+'/'; O=os.path.dirname(os.path.abspath(__file__))+'/../raw/'
SRC=dict(three='gA3',front='gF',side='gS2',back='gU2',p_calm='gP',p_smile='gP',p_happy='gQ_happy',p_surprise='gQ_surprise',p_angry='gQ_angry',p_shy='gQ_shy',**{'p_'+k:'gP_'+k for k in ('guard','worry','pain','tired','determined')})
for n,s in SRC.items():
    a=np.array(Image.open(D+s+'.png').convert('RGB'))
    if n=='three':   # 盾顶真正被砸出来的豁口：透底、深色断边、卷起的亮铁、两道裂纹
        P=np.array([(408,326),(414,344),(423,340),(430,364),(439,357),(448,391),(456,372),(464,378),(466,350),(472,344),(471,300),(408,300)],'int32'); bg=tuple(int(v) for v in a[320,560])
        cv2.polylines(a,[P[:10]+[0,3]],False,(232,226,214),13); cv2.fillPoly(a,[P],bg); cv2.polylines(a,[P[:10]],False,(24,18,34),4)
        for q in ([(430,366),(422,380),(425,392)],[(448,393),(446,403)],[(464,380),(472,392),(470,402)]): cv2.polylines(a,[np.array(q,'int32')],False,(16,18,44),3)
    if n.startswith('p_'):
        h=cv2.cvtColor(a,cv2.COLOR_RGB2HLS).astype(int); z=np.zeros(a.shape[:2],bool); z[172:218,144:178]=z[172:218,206:262]=True   # 只动两只眼睛
        H,L,S=h[...,0],h[...,1],h[...,2]; m=z&(S>45)&(L<215)&(((H>85)&(H<140))|((H>12)&(H<28)&(L<165)&(S>110)))
        h[...,0][m]=140; h[...,2][m]=np.clip(S[m],70,150); a=np.where(m[...,None],cv2.cvtColor(h.astype('uint8'),cv2.COLOR_HLS2RGB),a)
    def patch(a,src,x0,y0,x1,y1):
        q=np.array(Image.open(D+src+'.png').convert('RGB')).astype(float); w=np.zeros(a.shape[:2],'float32'); w[y0:y1,x0:x1]=1; w=cv2.GaussianBlur(w,(9,9),0)[...,None]; return (a*(1-w)+q*w).astype('uint8')
    if n=='p_smile': a=patch(patch(a,'gQ_happy',150,140,276,174),'gP_smile',176,238,250,272)   # 平常的眼睛，眉头松开，嘴角一点笑
    if n=='p_determined': a=patch(a,'gP_smile',176,238,250,272)   # 露牙换成抿嘴
    Image.fromarray(a).save(O+n+'.png',optimize=True)
