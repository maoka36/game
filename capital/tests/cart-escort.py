"""Play the cart chapter through combat, the bounty and the inn without editing saves."""
import argparse
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(page, url, out, early_reload):
    out.mkdir(exist_ok=True, parents=True)
    page.set_default_timeout(18000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:180]) if m.type == "error" else None)
    # Record even a transient second showing, including during load. Reset on navigation.
    page.add_init_script("""window.axleShows = []
        new MutationObserver(records => {
          for (const r of records) for (const node of r.addedNodes) {
            if (!node.matches?.('.echo-panel[data-echo=axle]')) continue
            const s = JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))
            window.axleShows.push([s.westCart.phase, s.gold])
          }
        }).observe(document, {subtree:true, childList:true})""")

    def read():
        return page.evaluate("()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))")

    def tap(selector):
        page.locator(selector).tap()
        page.wait_for_timeout(180)

    def pick(key):
        tap(f'[data-pick="{key}"]')

    def shot(name):
        page.screenshot(path=out / (name + ".png"), scale="css")

    def enter():
        tap('[data-scene="cart"]')
        page.wait_for_function("()=>window.__WORLD_TEST__ && !document.getElementById('load')")
        page.wait_for_timeout(600)

    def walk(key, axis, target):
        page.keyboard.down(key)
        try:
            page.wait_for_function("a=>__WORLD_TEST__.getSnapshot()[a[0]]<=a[1]", arg=[axis, target])
        finally:
            page.keyboard.up(key)

    def check(shows, rewarded=False):
        s = read()
        assert not errors, errors
        actual = page.evaluate("window.axleShows")
        assert actual == shows, actual
        assert s["gold"] == gold + (45 if rewarded else 0)
        cart = s["westCart"]
        assert cart["escortActual"] == "smith" and cart["ropeCut"] and cart["cleared"] == rewarded
        assert s["road"]["combatCutSeen"] and not s["road"].get("prop")
        rows = [r for r in s["ledger"] if r["kind"] == "west_bridge_clear"]
        assert len(rows) == int(rewarded), rows
        if rewarded:
            assert rows[0]["delta"] == 45 and rows[0]["id"] == cart["firstRewardLedgerId"]

    page.goto(url, wait_until="commit")
    enter()
    gold = read()["gold"]
    assert not read()["westCart"]["ropeCut"]
    tap("#btn-ctx-primary")
    pick("escort")
    tap("[data-start-escort=smith]")
    shot("combat")
    page.wait_for_selector('.echo-panel[data-shot="release"]')
    tap("[data-echo=next]")
    assert "蓝线" in page.locator(".echo-panel footer").inner_text()
    shot("thread")
    tap("[data-echo=next]")
    assert "罗兰" in page.locator(".echo-panel footer").inner_text()
    tap("[data-echo=next]")
    shows = [["ropeCut", gold]]
    check(shows)
    if early_reload:
        # Reload after the last line, during the short roll to the opposite bank.
        page.reload(wait_until="commit")
        enter()
        shows = []
    page.wait_for_function("()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey())).westCart.cleared")
    page.wait_for_selector(".rd-chapter", state="hidden")
    check(shows, True)

    tap("#btn-dock-notebook")
    pick("past")
    pick("桥")
    assert "罗兰" in page.locator(".ward-paper").inner_text()
    shot("record")
    pick("watch")
    tap("[data-echo=skip]")
    pick("close")
    shows.append(["cleared", gold + 45])
    check(shows, True)

    walk("w", "y", 1960)
    walk("a", "x", 473)
    tap('#btn-ctx-primary[data-action="road-waybill"]')
    line = page.locator(".ward-paper").inner_text()
    assert "乔里" in line and "蓝线" in line
    shot("inn")
    ore = read()["materials"]["mithril"]
    pick("stamp")
    pick("close")
    check(shows, True)
    page.reload(wait_until="commit")
    enter()
    tap("#btn-dock-notebook")
    pick("past")
    pick("驿")
    assert "灯油" in page.locator(".ward-paper").inner_text()
    shot("waybill")
    check([], True)
    s = read()
    assert s["road"]["waybill"] == "stamp" and s["materials"]["mithril"] == ore + 2
    print("PASS cart, one automatic scene, one bounty, journal replay and inn. Early reload", early_reload)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="URL of the review chapters.html")
    parser.add_argument("out", type=Path, help="Screenshot directory")
    parser.add_argument("--early-reload", action="store_true", help="Reload while the cart is crossing")
    args = parser.parse_args()
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            phone = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
            exercise(phone, args.url, args.out, args.early_reload)
        finally:
            browser.close()
