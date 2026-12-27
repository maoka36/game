"""拼街区全景 scenes/city.png，并把分镜和素材清单写进 index.html。python page.py 字体目录"""
import sys,json,re; sys.argv+=['.']; from sheets import *
W=World(); im,_=city(W); im.convert('RGB').quantize(256,dither=0).save(O+'scenes/city.png',optimize=True)
N=json.load(open(O+'phone/frames.json')); L={'lamp-royal':'公会路灯','lamp-town':'街坊路灯','board':'告示板','lion':'石狮','trail':'青绿帽路桩灯','guide':'路牌','bench':'长椅','arch':'拱门','window':'公会窗','columns':'柱廊','banner':'金狮旗','parapet':'河岸矮墙','stairs':'石阶','barrel':'木桶','crate':'木箱','fountain':'喷泉','folk/guard':'公会卫兵','folk/nora':'诺拉','folk/clerk':'公会文书'}
K=[[k,L[k]] for k in L if os.path.exists(O+f'kit/{k}.png')]; s=open(O+'index.html').read(); s=re.sub(r'/\*F\*/.*?/\*F\*/',lambda m:'/*F*/'+json.dumps(N['go']+N['back'],ensure_ascii=False)+'/*F*/',s,flags=re.S); s=re.sub(r'/\*K\*/.*?/\*K\*/',lambda m:'/*K*/'+json.dumps(K,ensure_ascii=False)+'/*K*/',s,flags=re.S); open(O+'index.html','w').write(s); print(len(K),im.size)
