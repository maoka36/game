"""Measure a moving camera in the actual shipped page, one browser at a time."""
from playwright.sync_api import sync_playwright
from bench import open_shop
import argparse, json, shutil

args = argparse.ArgumentParser()
args.add_argument("url")
args.add_argument("--chrome", default=shutil.which("chromium"))
opt = args.parse_args()

def trial(browser,w,h,slow):
    page=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=2,has_touch=True)
    cdp=page.context.new_cdp_session(page)
    if slow>1: cdp.send("Emulation.setCPUThrottlingRate",{"rate":slow})
    page.set_default_timeout(18000)
    issues=[]
    page.on("pageerror",lambda e: issues.append(str(e)))
    page.on("response",lambda r: issues.append(r.status) if r.status>=400 else None)
    page.goto(opt.url)
    page.wait_for_function("()=>!document.getElementById('load') && !!window.__WORLD_TEST__")
    ready=page.evaluate("performance.now()")
    open_shop(page)
    page.wait_for_timeout(450)
    page.keyboard.down("ArrowDown")
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().area==='capital'")
    page.keyboard.up("ArrowDown")
    page.wait_for_timeout(800)
    page.keyboard.down("ArrowRight")
    try:
        result=page.evaluate("""async () => {
          const from=__WORLD_TEST__.getSnapshot();
          const times=await new Promise(resolve=>{
            const t=[];
            const tick=ms=>{t.push(ms);if(ms-t[0]>=2700)resolve(t);else requestAnimationFrame(tick)};
            requestAnimationFrame(tick);
          });
          const to=__WORLD_TEST__.getSnapshot();
          const d=times.slice(1).map((ms,i)=>ms-times[i]).sort((a,b)=>a-b);
          const round=n=>Math.round(10*n)/10;
          return {area:to.area,x0:from.x,x1:to.x,seconds:round((times.at(-1)-times[0])/1000),
            samples:d.length,fps:round(d.length*1000/(times.at(-1)-times[0])),
            median_ms:round(d[Math.ceil(d.length*0.5)-1]),p95_ms:round(d[Math.ceil(d.length*0.95)-1]),
            over50_ms:d.filter(n=>n>50.1).length,max_ms:round(d.at(-1))};
        }""")
    finally:
        page.keyboard.up("ArrowRight")
    page.close()
    assert not issues and result["area"]=="capital" and result["x1"]-result["x0"]>90,(issues,result)
    return dict(viewport=f"{w}x{h}",DPR=2,throttle=slow,ready_ms=round(ready),**result)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=opt.chrome,args=["--disable-dev-shm-usage"])
    try:
        for w,h,slow in [(320,568,1),(390,844,1),(844,390,1),(390,844,4)]:
            print(json.dumps(dict(chromium=browser.version,**trial(browser,w,h,slow))),flush=True)
    finally:
        browser.close()
