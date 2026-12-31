"""Run against a fresh review-scenes.py build. Accept a URL and a screenshot directory."""
import json
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright


def exercise(browser, url, out, option, width, height):
    out.mkdir(exist_ok=True, parents=True)
    copper = option == "make"
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True,
                            reduced_motion="no-preference" if copper else "reduce")
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda event: errors.append(str(event)))
    wait = page.wait_for_timeout

    def tap(selector):
        page.locator(selector).first.tap()
        wait(250)

    def pick(key):
        tap(f'[data-pick="{key}"]')

    def saved():
        return page.evaluate("()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))")

    def desk():
        page.goto(url, wait_until="commit")
        tap('[data-scene="desk"]')
        page.wait_for_function("()=>window.__WORLD_TEST__&&!document.getElementById('load')")
        wait(600)

    def shot(name):
        page.screenshot(path=out / f"{option}-{name}.png", scale="css")

    desk()
    before = saved()
    for i in range(2):
        tap("#btn-ctx-primary")
        for key in ("guests", "pitLamp", option):
            pick(key)
        assert page.locator('[data-pick="fix"]').is_disabled()
        if i == 0:
            pick("close")
            assert saved()["materials"] == before["materials"]
            assert not saved()["neighbors"].get("pitLamp")
    page.locator('.town-adjust input').evaluate("""(el,v)=>{
        el.value=v;el.dispatchEvent(new Event('input'));
    }""", 6 if copper else 4)
    shot("aim")
    pick("fix")
    paid = saved()
    assert paid["neighbors"]["pitLamp"] == option
    for mat, delta in (("steel", 2 if copper else 1), ("copper", -1 if copper else 0)):
        assert paid["materials"][mat] == before["materials"][mat] + delta, (mat, paid["materials"])
    pick("close")
    panel = page.locator('.echo-panel[data-echo=lantern]')
    panel.wait_for()
    assert ("铜架" if copper else "系") in panel.inner_text()
    if copper:
        tap('[data-echo="auto"]')
    for n in ("tie", "stride", "soup"):
        page.locator(f'.echo-panel[data-shot="{n}"]').wait_for()
        wait(1680 if copper else 100)
        shot(n)
        if n != "soup":
            tap('[data-echo="next"]')
    # Interrupt the scene. The entry must already exist, without a second job.
    desk()
    tap("#btn-ctx-primary")
    pick("guests")
    assert page.locator('[data-pick="pitLamp"]').count() == 0
    desk()
    tap("#btn-dock-notebook")
    pick("past")
    pick("结")
    assert ("第六格" if copper else "第四格") in page.locator(".ward-paper").inner_text()
    shot("page")
    pick("watch")
    panel.wait_for()
    assert ("铜架" if copper else "系") in panel.inner_text()
    tap('[data-echo="skip"]')
    panel.wait_for(state="detached")
    after = saved()
    fields = ("ledger", "receipts", "items", "gold", "materials", "warehouseMaterials")
    for k in fields:
        assert after[k] == paid[k], k
    # Verify the mine itself from a copy in the isolated review slot.
    after["location"].update(area="mine", x=293, y=325)
    page.evaluate("(s)=>localStorage.setItem(__WORLD_TEST__.getStorageKey(),JSON.stringify(s))", after)
    desk()
    assert page.evaluate("()=>__WORLD_TEST__.getSnapshot().area") == "mine"
    shot("mine")
    assert not errors, errors
    page.close()
    print("PASS", option, width, height, "cancel, hang, reload, settled once, watch, mine")


if __name__ == "__main__":
    with sync_playwright() as api:
        chrome = api.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for route, w, h in [("make", 320, 568), ("share", 844, 390)]:
                exercise(chrome, sys.argv[1], Path(sys.argv[2]), route, w, h)
        finally:
            chrome.close()
