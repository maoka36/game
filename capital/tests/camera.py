"""Measure only the shop painting actually composited on the visible canvas.
No state writes. Drag from the center to both walls and compare against the old package with --old.
"""
import argparse,json,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from bench import open_shop
p=argparse.ArgumentParser()
p.add_argument('url')
p.add_argument('size')
p.add_argument('out',type=Path)
p.add_argument('--old',action='store_true')
args=p.parse_args()
w,h=map(int,args.size.split('x'))
out=args.out/args.size
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True)
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    const backgrounds=new WeakMap();
    window.framesSeen=[];
    CanvasRenderingContext2D.prototype.drawImage=function(i,...v){
      if(i instanceof HTMLImageElement && i.naturalWidth===448 && i.naturalHeight===560 && v.length===2) {
        const t=this.getTransform();
        backgrounds.set(this.canvas,{cx:-t.e,cy:-t.f,vw:this.canvas.width,vh:this.canvas.height});
      }
      if (this.canvas.id==='game-cv' && i instanceof HTMLCanvasElement) {
        if(backgrounds.has(i)) {
          const state=window.__WORLD_TEST__?.getSnapshot();
          if(state?.area==='shop') window.framesSeen.push({x:state.x,y:state.y,...backgrounds.get(i),offsetX:0,offsetY:0});
        } else if(v.length===2 && window.framesSeen.length){
          const rec=window.framesSeen.at(-1);
          rec.offsetX=v[0]; rec.offsetY=v[1];
        }
      }
      return draw.call(this,i,...v);
    }
 }""")
 page.goto(args.url)
 page.wait_for_function("()=>window.__WORLD_TEST__&&!document.getElementById('load')")
 open_shop(page)
 page.wait_for_timeout(700)
 cdp=page.context.new_cdp_session(page)
 def touch(kind,dx=0,dy=0):
    pts=[] if kind=='touchEnd' else [{'x':int(w/2)+dx,'y':int(h*.51)+dy,'id':0}]
    cdp.send("Input.dispatchTouchEvent",{'type':kind,'touchPoints':pts})
 def shot(name):
    page.screenshot(path=out/(name+'.png'),scale='css')
    print(name,page.evaluate('()=>framesSeen.at(-1)'),flush=True)
 def drag(dx,millis):
    touch('touchStart')
    touch('touchMove',dx,0)
    page.wait_for_timeout(millis)
    touch('touchEnd')
    page.wait_for_timeout(430)
 shot('start')
 drag(-68,320)
 shot('desk')
 drag(-68,620)
 shot('left')
 drag(68,960)
 shot('right')
 drag(68,1060)
 shot('edge')
 rec=page.evaluate('()=>framesSeen')
 (out/'frames.json').write_text(json.dumps(rec))
 assert rec and not errors,errors
 print('frames',len(rec),'peak overlay xy',max(abs(r['offsetX']) for r in rec),max(abs(r['offsetY']) for r in rec),flush=True)
 if not args.old:
    assert all(r['offsetX']==r['offsetY']==0 and 0<=r['cx']<=448-r['vw'] and 0<=r['cy']<=560-r['vh'] for r in rec)
    if h>w:
        front=[r for r in rec if 172<=r['x']<=276 and 435<=r['y']<=480]
        assert len(front)>4 and len({(r['cx'],r['cy']) for r in front})==1,front[-5:]
    assert max(r['x'] for r in rec)-min(r['x'] for r in rec)>145
    print('PASS stable center, bounded camera, no second shift')
 b.close()
