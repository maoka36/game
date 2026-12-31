"""First sword on a small touch screen. No save editing, fixed clocks or injected gestures in game code."""
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from bench import Bench

out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    p = browser.new_page(is_mobile=True, has_touch=True, viewport={'width':320, 'height':568}, device_scale_factor=2)
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.set_default_timeout(14000)
    def tap(sel): p.locator(sel).first.tap()
    def shot(tag): p.screenshot(path=out/(tag+'.png'), scale='css')
    def rotate(width, height):
        p.set_viewport_size({'width':width,'height':height})
        p.wait_for_timeout(550)
    cdp = p.context.new_cdp_session(p)
    def finger(event, x=None, y=None):
        s = bench.see()
        points = [] if x is None else [{'x': (s['x']+x)*s['k'], 'y': (s['y']+y)*s['k']}]
        cdp.send('Input.dispatchTouchEvent', {'type':'touch'+event, 'touchPoints':points})
    bench = Bench(p, tap)
    obj = "[...document.querySelectorAll('.fb')].find(e=>e.bench).bench"
    p.goto(sys.argv[1])
    tap('.nb-go')
    tap('.fb-skip')
    bench.ready()
    bench.smelt()
    before = bench.see()
    assert before['mode'] == 'hammer'
    finger('Start', 90, 165)
    p.wait_for_timeout(390)
    rotate(568,320)
    assert not p.evaluate(obj+'.stage.ptr')
    finger('End')
    assert before['w'] == bench.see()['w']
    shot('wide')
    rotate(320,568)
    bench.hammer(plunge=False)
    before = bench.see()
    print('Ready',before)
    shot('shape')
    for abort in [True,False]:
        finger('Start',90,120)
        finger('Move',90,182)
        p.wait_for_selector('.fb-paper p[aria-label^="汽细"]', state='attached',timeout=3200)
        if abort:
            shot('steam')
            finger('Cancel')
            assert bench.see()['w'] == before['w'] and bench.see()['mode'] == 'hammer'
        else:
            finger('End')
    assert p.evaluate(obj+'.craft.quench.steam') == 'fine'
    p.wait_for_timeout(1400)
    assert bench.see()['mode'] == 'grind'
    p.reload()
    if p.locator('.nb-go').count(): tap('.nb-go')
    bench.ready()
    assert bench.see()['mode'] == 'grind' and p.evaluate(obj+'.craft.quench.steam') == 'fine'
    bench.grind()
    bench.hilt()
    shot('delivered')
    tap('#fb-done')
    assert not errors, errors
    print('PASS rotation, cancelled dip, timed lift, reload, hilt, handoff')
    browser.close()
