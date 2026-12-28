"""Run against the unmodified Claude faces sample using local static HTTP."""
import http.server, threading, functools, json, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
base=Path('docs/collab/claude/faces/play')
if not base.exists(): base=Path('faces')/base
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(base))) as server, sync_playwright() as p:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=shutil.which("chromium"))
    for w,h in [(390,844),(320,568),(844,390)]:
        page=browser.new_page(viewport=dict(width=w,height=h),device_scale_factor=2)
        page.set_default_timeout(17000)
        page.add_init_script("""(()=>{
            const start=performance.now(), transitions=window.trace=[];
            function tick() {
                const room=window.__HALLS__?.rooms;
                if (room && window.__FACES__ && window.__HALLS__.engine?.area==='lamp-backroom'){
                    const a=room.state().acts.maeve, face=window.__FACES__.mood.get('maeve');
                    const last=transitions.at(-1);
                    if (a && (!last || last.a!==a || last.face!==face))
                        transitions.push({a,face,t:Math.round(performance.now()-start)});
                }
                requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        })()""")
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html?at=backroom')
        page.wait_for_function("()=>window.__FACES__ && window.__HALLS__?.engine?.sim")
        page.wait_for_timeout(900)
        t900=page.evaluate("()=>window.trace.at(-1)")
        page.wait_for_function("()=>window.trace.some(r=>r.a.startsWith('wait')&&r.face==='calm')")
        trace=page.evaluate("window.trace")
        keys=[('busy','calm'),('invite','smile'),('wait','calm')]
        matches=[any(t['a'].startswith(k) and t['face']==f for t in trace) for k,f in keys]
        print(json.dumps(dict(viewport=[w,h],after900ms=t900,trace=trace,matched=matches)),flush=True)
        assert all(matches)
        page.close()
    browser.close()
    server.shutdown()
