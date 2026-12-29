"""Run against a local built game in a disposable Chromium context."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import json, sys, shutil, threading, math, functools
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('capital/tests').resolve()))
from bench import open_shop
root = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]); out.mkdir(exist_ok=True,parents=True)
server = ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=['--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{server.server_port}/capital/')
 open_shop(page)
 def snap():return page.evaluate("()=>{const s=__WORLD_TEST__.getSnapshot();return [s.x,s.y,s.gold,s.receipts.length,s.area]}")
 page.evaluate("()=>sessionStorage.setItem('testSave',localStorage.getItem('forge_world_v01'))")
 page.add_init_script("""if(sessionStorage.getItem('point')){
 let s=JSON.parse(sessionStorage.testSave);let [x,y]=JSON.parse(sessionStorage.point);
 Object.assign(s.location,{x,y,area:'capital',streetSide:'front'});localStorage.setItem('forge_world_v01',JSON.stringify(s));}""")
 for w,h in [(390,844),(320,568),(844,390)]:
  page.set_viewport_size({'width':w,'height':h})
  for name,x,y in [('barrel',2543.3,106.2),('rim',2532.9,100.1),('bench',2683.7,108.6)]:
   page.evaluate("a=>sessionStorage.setItem('point',JSON.stringify(a))",[x,y])
   page.reload()
   page.wait_for_function("()=>window.__WORLD_TEST__&&!document.getElementById('load')&&!document.querySelector('.fb')")
   page.wait_for_timeout(200)
   s=snap();assert s[4]=='capital'
   if w==390:page.screenshot(path=out/(name+'.png'))
   travel=0
   for arrow in ['Down','Left','Right','Up']:
    page.keyboard.down('Arrow'+arrow);page.wait_for_timeout(430);page.keyboard.up('Arrow'+arrow)
    page.wait_for_timeout(170)
    e=snap(); assert s[2:]==e[2:]
    travel=max(travel,math.dist(s[:2],e[:2]))
    if travel>20:break
   results.append([w,h,name,s[:2],round(travel,1)])
   print(results[-1],flush=True)
 b.close()
assert not errors,errors
(out/'mobile.json').write_text(json.dumps(results,indent=1))
assert all(r[-1]>20 for r in results),results
