"""Touch smoke test for review-scenes.py. Run against a local chapters.html."""
import json
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(page, url, out):
    out.mkdir(exist_ok=True, parents=True)
    page.set_default_timeout(14500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url[:150]) if r.url.startswith("http") and r.url != url else None)
    wait = page.wait_for_timeout

    def tap(selector):
        page.locator(selector).first.tap()
        wait(300)

    def pick(value):
        tap(f'[data-pick="{value}"]')

    def read():
        return page.evaluate("()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))")

    def shot(name):
        wait(180)
        page.screenshot(path=out / (name + ".png"), scale="css")

    def enter(key):
        tap(f'[data-scene="{key}"]')
        page.wait_for_function("()=>window.__WORLD_TEST__ && !document.getElementById('load')")
        wait(670)
        assert page.evaluate("()=>__WORLD_TEST__.getStorageKey()") == "forge_guide_1_" + key
        assert not errors, errors

    def primary():
        tap("#btn-ctx-primary")

    # Leave sentinels in the two ordinary slots for the duration of this test.
    page.goto(url, wait_until="commit")
    page.wait_for_selector("#hearth")
    page.evaluate("()=>{for (const k of ['forge_next_play_v1','forge_voice_trial_v3'])localStorage.setItem(k, 'keep')}")
    for key, w, h in [
        ("anvil", 390, 844), ("cart", 320, 568), ("pit", 844, 390),
        ("kit", 320, 568), ("desk", 390, 844), ("camp", 568, 320),
    ]:
        page.set_viewport_size({"width": w, "height": h})
        page.reload(wait_until="commit")
        page.wait_for_selector("#hearth")
        shot(key + "-menu")
        enter(key)
        if key in ("kit", "camp"):
            tap("#btn-ctx-extra")
        else:
            primary()
        if page.locator(".rd-chapter button").count():
            tap(".rd-chapter button")
        if key == "anvil":
            tap("[data-ws=rack]")
            tap("[data-ws=try]")
        elif key == "kit":
            pick("keep")
            pick("craft")
            assert read()["social"]["armorItems"][-1]["camp"] == "keep"
        elif key == "desk":
            pick("guests")
            pick("home")
            shot("supper")
            pick("talk")
            pick("close")
            assert read()["neighbors"]["suppers"]["potter"]["count"] == 1
            primary()
            pick("rank")
            pick("joint")
            pick("yes")
            pick("close")
            for dest in ("patrol", "keep", "ford"):
                primary()
                pick("rank")
                pick("next")
                pick("sw-forged-sample-" + dest)
                pick("sign")
                shot(dest + "-signed")
                pick("close")
                if dest == "patrol":
                    primary()
                    pick("guests")
                    pick("returning")
                    shot("return-visit")
                    pick("close")
                    assert "keepsake" not in read()["neighbors"]
                    primary()
                    pick("guests")
                    pick("returning")
                    before = read()
                    pick("hook")
                    wait(1080)
                    shot("swallow-hook")
                    pick("close")
                    after = read()
                    assert after["neighbors"]["keepsake"]["kind"] == "hook"
                    for field in ("ledger", "receipts", "items", "gold", "warehouseMaterials"):
                        assert before[field] == after[field]
                    page.reload(wait_until="commit")
                    enter("desk")
                    assert read()["neighbors"]["keepsake"]["first"] == "order-route-1"
                    shot("swallow-shop")
            primary()
            pick("rank")
            gold = read()["gold"]
            pick("pay")
            assert read()["gold"] == gold + 36 and read()["neighbors"]["court"]["paid"]
            pick("close")
            tap("#btn-dock-notebook")
            pick("past")
            pick("燕")
            assert "罗兰" in page.locator(".ward-paper").inner_text()
            shot("swallow-latest")
            pick("close")
            pick("close")
        else:
            pick({"camp": "soup", "cart": "hand", "pit": "mithril"}[key])
            if key != "camp":
                page.wait_for_selector(".rp-job")
        shot(key)
        print("PASS", key, w, h, flush=True)
    s = read()
    assert s["road"]["flask"]
    page.reload(wait_until="commit")
    page.wait_for_selector("#hearth")
    assert "继续" in page.locator("[data-scene=camp]").inner_text()
    enter("camp")
    assert read()["road"]["flask"] == s["road"]["flask"]
    # Move this test save into an injured state underground.
    s["smith"]["hp"] = 800
    s["location"].update(area="mine", x=122, y=123, overworldPos={"x": 1690, "y": 1960})
    s["road"]["seen"] = list(range(1, 11))
    page.evaluate("s=>localStorage.setItem(__WORLD_TEST__.getStorageKey(),s)", json.dumps(s))
    page.reload(wait_until="commit")
    enter("camp")
    tap("#btn-dock-notebook")
    pick("soup")
    assert "flask" not in read()["road"] and read()["smith"]["hp"] == 1160
    assert page.evaluate("()=>['forge_next_play_v1','forge_voice_trial_v3'].every(k=>localStorage.getItem(k)==='keep')")
    assert not errors, errors
    print("PASS resume, one flask +360, regular and voice slots preserved, no external requests")


if __name__ == "__main__":
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            exercise(browser.new_page(has_touch=True, is_mobile=True), sys.argv[1], Path(sys.argv[2]))
        finally:
            browser.close()
