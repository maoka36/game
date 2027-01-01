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
        assert page.evaluate("()=>__WORLD_TEST__.getStorageKey()") == "forge_third_1_" + key
        assert not errors, errors

    def primary():
        tap("#btn-ctx-primary")

    page.set_viewport_size({"width": 320, "height": 568})
    page.goto(url, wait_until="commit")
    page.wait_for_selector("#hearth")
    enter("desk")
    primary()
    for action in ("regular", "sw-forged-sample-patrol", "sign", "close"):
        pick(action)
    before = read()
    primary()
    for action in ("guests", "returning", "clip"):
        pick(action)
    wait(1100)
    shot("clip")
    pick("close")
    page.reload(wait_until="commit")
    enter("desk")
    assert read()["neighbors"]["keepsake"]["kind"] == "clip"
    tap("#btn-dock-notebook")
    pick("past")
    pick("燕")
    assert "LD-1" in page.locator(".ward-paper").inner_text()
    shot("clip-ledger")
    pick("close")

    for seal, key in zip("桥井契信印七", ("axle", "cage", "contract", "pump", "bell", "box")):
        pick(seal)
        pick("watch")
        panel = page.locator(".echo-panel")
        assert panel.get_attribute("data-echo") == key
        assert panel.locator("button[data-echo=auto]").get_attribute("aria-pressed") == "false"
        first = panel.get_attribute("data-shot")
        page.keyboard.press("ArrowRight")
        assert panel.get_attribute("data-shot") != first
        shot(key)
        page.keyboard.press("ArrowLeft")
        assert panel.get_attribute("data-shot") == first
        page.keyboard.press("Escape")
        panel.wait_for(state="detached")
        wait(340)
        print("PASS", key)
    after = read()
    for field in ("ledger", "receipts", "items", "gold", "warehouseMaterials"):
        assert before[field] == after[field], field
    assert not errors, errors
    print("PASS clip, reload, six manual replays, no new charges or resources")


if __name__ == "__main__":
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            exercise(browser.new_page(has_touch=True, is_mobile=True, reduced_motion="reduce"), sys.argv[1], Path(sys.argv[2]))
        finally:
            browser.close()
