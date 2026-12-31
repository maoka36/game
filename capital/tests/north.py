"""Optional continuation of chapter.py. No scene jumps, save edits or debug actions."""
from routes import drives


def play_north(page, out):
    wait = page.wait_for_timeout

    def read():
        return page.evaluate("()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))")

    def snap():
        return page.evaluate("()=>__WORLD_TEST__.getSnapshot()")

    def shot(name):
        s = snap()
        print(name, s["area"], s["next"]["goal"], s["gold"], flush=True)
        page.screenshot(path=out / (name + ".png"), scale="css")

    def tap(selector):
        page.locator(selector).first.tap()
        wait(230)

    def context():
        tap("#btn-ctx-primary")

    def pick(key):
        tap(f"[data-pick={key}]")

    def close():
        pick("close")

    def hit(key):
        tap(f"[data-do={key}]")

    def phase(key):
        page.wait_for_selector(f"[data-phase={key}]")

    def scene(name):
        panel = page.locator('.echo-panel[data-echo="' + name + '"]')
        panel.wait_for()
        wait(425)
        shot("scene-" + name)
        tap(".echo-panel button[data-echo=skip]")

    def help_repair():
        tap("[data-rp=assist]")
        tap("[data-rp=finish]")

    def title():
        wait(400)
        if page.locator(".rd-chapter").count():
            tap(".rd-chapter button")

    def hold(ms):
        box = page.locator("[data-do=beat]").first.bounding_box()
        touch = page.context.new_cdp_session(page)
        point = {k: box[k] + box[size] / 2 for k, size in (("x", "width"), ("y", "height"))}
        try:
            touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
            wait(ms)
            touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        finally:
            touch.detach()

    def walk(direction, until):
        page.keyboard.down("Arrow" + direction)
        try:
            page.wait_for_function("()=>__WORLD_TEST__.getSnapshot()." + until)
        finally:
            page.keyboard.up("Arrow" + direction)
        wait(240)

    def resume():
        page.reload()
        page.wait_for_function("()=>!!window.__WORLD_TEST__ && !document.querySelector('#load')")
        drives(page)
        wait(900)
        title()

    assert read()["nextBlade"] == "roam"
    page.evaluate("()=>__GO__([430,310])")
    context()
    pick("go")
    title()
    walk("Up", "y<2680")
    walk("Right", "x>1475")
    context()
    pick("iron")
    help_repair()
    close()
    close()
    resume()
    assert read()["village"]["windmillFixed"] and snap()["area"] == "overworld"
    shot("mill")

    # Take the cart detour before meeting Lea. Her job stays open.
    walk("Left", "x<550")
    walk("Up", "y<2330")
    context()
    title()
    pick("prop")
    scene("axle")
    close()
    wait(3600)
    title()
    assert read()["westCart"]["cleared"]
    walk("Up", "y<1970")
    walk("Left", "x<467")
    context()
    pick("lamp")
    close()
    assert read()["road"]["waybill"]

    walk("Right", "x>538")
    walk("Down", "y>2330")
    walk("Right", "x>1670")
    walk("Up", "y<1962")
    context()
    title()
    assert snap()["area"] == "mine"
    walk("Left", "x<126")
    walk("Up", "y<127")
    shot("mine")
    context()
    pick("borrow")
    help_repair()
    scene("cage")
    close()
    assert read()["road"]["rubbing"]
    walk("Down", "y>323")
    walk("Right", "x>272")
    walk("Down", "area==='overworld'")
    walk("Down", "y>2430")
    walk("Left", "x<1110")
    walk("Down", "area==='capital'")
    page.evaluate("()=>__GO__([955,337])")
    context()
    title()
    page.evaluate("()=>__IN__('greven')")
    context()
    scene("contract")
    shot("contract")
    pick("trade")
    close()
    resume()
    assert read()["road"]["contract"] == "trade"
    page.evaluate("()=>__OUT__()")
    page.evaluate("()=>__GO__([430,310])")
    context()
    title()
    walk("Right", "x>1625")
    walk("Up", "y<1135")
    walk("Left", "x<1115")
    title()
    assert snap()["nearby"]["action"] == "road-fort"
    context()
    pick("signal")
    for key in ("water", "brace", "depart"):
        hit(key)
    page.locator("input:visible").first.tap()
    hit("align")
    phase("ring")
    hit("beat")
    hit("beat")
    hold(665)
    phase("win")
    hit("finish")
    close()
    title()
    context()
    pick("pump")
    lever = page.locator("input:visible").first
    lever.press("End")
    lever.press("Home")
    hit("stroke")
    hit("stroke")
    phase("pin")
    hit("latch")
    phase("win")
    hit("finish")
    scene("pump")
    close()
    title()
    assert read()["road"]["pump"]
    shot("fort")

    walk("Right", "x>1620")
    walk("Down", "y>2650")
    walk("Left", "x<1115")
    walk("Down", "area==='capital'")
    page.evaluate("()=>__GO__([160,370])")
    if snap()["area"] == "capital":
        context()
    title()
    walk("Up", "y<373")
    before = read()["gold"]
    context()
    pick("bell")
    for i in (0, 0, 1, 1, 2, 1):
        hit("ore" + str(i))
    for key in ("join2", "test", "mark"):
        hit(key)
    phase("stamp")
    hold(800)
    phase("win")
    hit("finish")
    scene("bell")
    shot("bell")
    close()
    close()
    title()
    assert read()["road"]["bell"] and read()["gold"] == before + 245

    walk("Down", "y>431")
    walk("Right", "x>248")
    context()
    pick("new")
    scene("box")
    shot("epilogue")
    pick("teach")
    close()
    paid = read()
    resume()
    assert read()["road"]["newcomer"] == "teach"
    assert read()["ledger"] == paid["ledger"] and read()["gold"] == paid["gold"]
    shot("open")
    print("PASS north", read()["gold"], flush=True)
