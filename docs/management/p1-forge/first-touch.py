"""Run from bc02009 with Playwright and Chromium. No edits to the served app or saves.
python3 first-touch.py http://127.0.0.1:5313/ --standalone --route first --size 390x844 --out /tmp/first-check
"""
from pathlib import Path
import json
path = Path('capital/tests/journey.py').resolve()
helpers = path.read_text().split('\ntry:\n    page.goto(opt.url)')[0]
assert helpers.endswith('\n')
__file__ = str(path)
exec(compile(helpers, str(path), 'exec'))

def hit(seg, heavy):
    selector=f'[data-seg="{seg}"]'
    if not heavy:
        tap(selector)
        return
    r=page.locator(selector).bounding_box()
    point={"x":r["x"]+r["width"]/2,"y":r["y"]+r["height"]/2}
    cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[point]})
    page.wait_for_selector(selector+'[data-power="heavy"]')
    cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
    wait(125)

def observe():
    sim=snap()["forge"]["draftState"]["sim"]
    return [sim["strikes"], sim["heavyStrikes"], sim["corrections"],page.locator("#wf-fit").text_content(), page.locator("#wf-temp").text_content()]

def play(name,segments,heavy,correct_at):
    global page,cdp
    page.goto(opt.url)
    ready()
    tap('[data-g="1"]')
    tap("#wlic-stamp")
    wait(490)
    point(212,416)
    point(206,369)
    act("open-forge")
    assert page.locator('[data-forge-mode="beginner"]').is_visible()
    tap("#wf-beginner-repair")
    before=snap()
    tap("#wf-start")
    trace=[observe()]
    for i,x in enumerate(segments,1):
        hit(x,i<=heavy)
        trace.append(observe())
        if i==correct_at:
            tap("#wf-correct")
            trace.append(observe())
    page.screenshot(path=out/(name+".png"),scale="css")
    tap("#wf-finish")
    stampable=page.locator("#wf-do-stamp").is_enabled()
    assert snap()["materials"]==before["materials"]
    if stampable:
        tap("#wf-do-stamp")
        after=snap()
        assert after["materials"]["iron"]==before["materials"]["iron"]-10
        assert len(after["items"])==len(before["items"])+1
    assert not errors,errors
    result=dict(route=name,trace=trace,stampable=stampable)
    print(json.dumps(result,ensure_ascii=False),flush=True)
    return result

try:
    results=[]
    for name,seq,h,c in [('study',[0,1,2]*3,0,6),('stable',[0,1,2]*4,0,12),('heavy',[0,1,2,0,1,2,2],3,7),('repeat',[1]*9,0,6)]:
        results.append(play(name,seq,h,c))
        page.context.close()
        if name!='repeat':
            page=browser.new_page(viewport={"width":width,"height":height},device_scale_factor=2,has_touch=True)
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.set_default_timeout(6500)
            cdp=page.context.new_cdp_session(page)
            wait=page.wait_for_timeout
            if opt.standalone: page.on("request",check_request)
    (out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
finally:
    browser.close()
    pw.stop()
