"""补字：python font.py 字体包目录 → ../play/art/px-market.woff2。字体包是 npm 的 @vp-tw/cjk-web-fonts-fusion-pixel-font（Fusion Pixel 的分片，OFL 1.1）。加了新台词就重跑一次"""
import sys,os,re,glob; from fontTools.ttLib import TTFont; from fontTools import subset; from fontTools.merge import Merger
H=os.path.dirname(os.path.abspath(__file__))+'/'; C=H+'../../'; have=set()
for f in ('px-extra','px-latin'): have|=set(TTFont(C+f'pixel/art/{f}.woff2').getBestCmap())
t=''.join(re.sub(r'(?m)//.*$|^\s*\*.*$','',open(p,encoding='utf8').read()) for p in glob.glob(H+'../play/*.js')+[H+'../market.json']+glob.glob(C+'halls/play/*.js')+[C+'halls/rooms.json']+glob.glob(C+'royal/play/*.js')+glob.glob(C+'../gemini/world/src/*.js')); need={ord(c) for c in t if 0x3000<ord(c)<0xffee}-have; parts=[]
for p in sorted(glob.glob(sys.argv[1]+'/dist/12px/proportional/zh_hans/*.woff2')+glob.glob(sys.argv[1]+'/dist/12px/proportional/zh-[Hh]ans/*.woff2')+glob.glob(sys.argv[1]+'/dist/12px/proportional/zh-CN/*.woff2')):
    f=TTFont(p); k=need&set(f.getBestCmap())
    if not k: continue
    o=subset.Options(); o.layout_features=[]; o.hinting=False; o.notdef_outline=True; s=subset.Subsetter(o); s.populate(unicodes=k); s.subset(f); f.flavor=None; q=f'/tmp/claude-0/s/382158479890/scratchpad/px-part-{len(parts)}.ttf'; f.save(q); parts.append(q); need-=k
m=Merger().merge(parts) if len(parts)>1 else TTFont(parts[0]); m.flavor='woff2'; m.save(H+'../play/art/px-market.woff2'); n=len(m.getBestCmap()); [os.remove(p) for p in parts]
R=','.join(f'U+{u:X}' for u in sorted(m.getBestCmap())); open(H+'../play/font.css','w').write(f"/* tools/font.py 生成 */\n@font-face {{ font-family: PX; src: url(art/px-market.woff2) format('woff2'); unicode-range: {R}; }}\n"); print(n,'字',os.path.getsize(H+'../play/art/px-market.woff2'),'字节；还缺',''.join(map(chr,sorted(need))))
