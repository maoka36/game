#!/usr/bin/env python3
"""Independent Group H browser samples. Real page, real pointer/touch. Not a rules simulator."""
import json, shutil, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5180/capital/"
OUT = Path(__file__).resolve().parent / "browser-out"
OUT.mkdir(exist_ok=True)
SIZES = [(320, 568), (390, 844), (844, 390)]
HOLDS = [180, 219, 220, 260]
CHROME = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("google-chrome-stable")

READ = """()=>{const el=[...document.querySelectorAll('.fb')].find(e=>e.bench);if(!el)return null;
const b=el.bench,c=b.craft,[x,y]=b.origin;
return {mode:b.mode,k:b.stage.k/devicePixelRatio,x,y,len:b.disp.len,form:c.form,w:c.w,heat:c.heat,
light:c.light,heavy:c.heavy,fit:c.w,stage:c.stage,profileId:c.profileId,easy:c.easy};}"""


def snap(page):
    return page.evaluate("() => window.__WORLD_TEST__ ? __WORLD_TEST__.getSnapshot() : null")


def bench(page):
    return page.evaluate(READ)


def wait_ready(page):
    page.wait_for_function("()=>!!window.__WORLD_TEST__ && !document.getElementById('load')", timeout=30000)
    page.wait_for_timeout(400)


def skip_opening(page):
    page.wait_for_selector(".fb-skip", timeout=20000)
    page.locator(".fb-skip").click()
    page.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)", timeout=30000)
    page.wait_for_timeout(400)


def canvas_point(page, lx, ly):
    s = bench(page)
    return (lx + s["x"]) * s["k"], (ly + s["y"]) * s["k"]


def hold_hammer(page, hold_ms, touch=False):
    s = bench(page)
    x, y = canvas_point(page, 90, 196 - 0.5 * s["len"])
    before = bench(page)
    if touch:
        page.touchscreen.tap(x, y) if hold_ms < 40 else None
        # Playwright touchscreen has no hold helper; use mouse for threshold unless touch flag with CDP.
    page.mouse.move(x, y)
    page.mouse.down()
    page.wait_for_timeout(hold_ms)
    page.mouse.up()
    page.wait_for_timeout(180)
    after = bench(page)
    return {"holdMs": hold_ms, "before": before, "after": after,
            "dLight": (after["light"] - before["light"]) if after and before else None,
            "dHeavy": (after["heavy"] - before["heavy"]) if after and before else None}


def cdp_touch_hold(page, hold_ms):
    s = bench(page)
    x, y = canvas_point(page, 90, 196 - 0.5 * s["len"])
    cdp = page.context.new_cdp_session(page)
    before = bench(page)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 0}]})
    page.wait_for_timeout(hold_ms)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_timeout(180)
    after = bench(page)
    return {"holdMs": hold_ms, "kind": "cdp-touch", "before": before, "after": after,
            "dLight": (after["light"] - before["light"]) if after and before else None,
            "dHeavy": (after["heavy"] - before["heavy"]) if after and before else None}


def run_size(browser, w, h):
    context = browser.new_context(viewport={"width": w, "height": h}, has_touch=True, device_scale_factor=2)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL, wait_until="domcontentloaded")
    wait_ready(page)
    start = snap(page)
    shot = OUT / f"boot-{w}x{h}.png"
    page.screenshot(path=str(shot), full_page=False)
    row = {
        "size": f"{w}x{h}",
        "gold": start["gold"] if start else None,
        "storageHint": page.evaluate("() => __WORLD_TEST__.getStorageKey ? __WORLD_TEST__.getStorageKey() : null"),
        "licensed": start["licensed"] if start else None,
        "errors": errors[:],
        "shot": str(shot),
    }
    skip_opening(page)
    smelt = bench(page)
    row["afterSkip"] = smelt
    # Pour immediately: independent dirty-metal sample, not another group's skip-teaching claim.
    if page.locator("#fb-pour").count():
        page.locator("#fb-pour").click()
        page.wait_for_timeout(1400)
    page.wait_for_function("()=>{const b=[...document.querySelectorAll('.fb')].find(e=>e.bench); return b && b.bench.mode==='hammer';}", timeout=15000)
    row["hammerEnter"] = bench(page)
    holds = []
    for ms in HOLDS:
        holds.append(hold_hammer(page, ms))
    row["mouseHolds"] = holds
    # One CDP touch hold on each size, independent of mouse path.
    row["touchHold220"] = cdp_touch_hold(page, 220)
    row["touchHold180"] = cdp_touch_hold(page, 180)
    # Rotate / resize mid-hammer.
    page.set_viewport_size({"width": h, "height": w} if w < h else {"width": 390, "height": 844})
    page.wait_for_timeout(400)
    row["afterRotate"] = bench(page)
    page.screenshot(path=str(OUT / f"hammer-{w}x{h}.png"))
    # Reload mid-billet.
    page.reload()
    wait_ready(page)
    page.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)", timeout=20000)
    row["afterReload"] = bench(page)
    row["goldAfter"] = snap(page)["gold"]
    row["errors"] = errors
    context.close()
    return row


def main():
    results = {"url": URL, "chrome": CHROME, "samples": []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--disable-dev-shm-usage"])
        for w, h in SIZES:
            results["samples"].append(run_size(browser, w, h))
        browser.close()
    out = Path(__file__).resolve().parent / "browser-results.json"
    out.write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(json.dumps({"wrote": str(out), "sizes": [s["size"] for s in results["samples"]],
                      "golds": [s["gold"] for s in results["samples"]]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
