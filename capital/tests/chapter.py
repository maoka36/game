"""Run the two commissions from a fresh save. Requires a built next-play page."""
import argparse
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright
from bench import Bench
from routes import drives


def play(page, options):
    width, height = map(int, options.size.split("x"))
    out = options.out / f"chapter-{options.size}-{options.handle}"
    out.mkdir(parents=True, exist_ok=True)
    page.set_viewport_size({"width": width, "height": height})
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda error: errors.append(error.stack))
    page.on("request", lambda req: errors.append(req.url[:120])
            if req.url != options.url and not req.url.startswith(("data:", "blob:")) else None)
    wait = page.wait_for_timeout

    def start():
        page.wait_for_function("()=>!!window.__WORLD_TEST__ && !document.querySelector('#load')")
        drives(page)
        wait(550)

    def reload():
        page.reload()
        start()

    def snapshot():
        return page.evaluate("()=>__WORLD_TEST__.getSnapshot()")

    def read():
        return page.evaluate("()=>JSON.parse(localStorage.getItem(__WORLD_TEST__.getStorageKey()))")

    def order():
        return read()["social"]["smallGuild"]["patrolSupply"]

    def shot(name):
        s = snapshot()
        print(name, s["area"], s["next"]["phase"], s["gold"], flush=True)
        page.screenshot(path=out / (name + ".png"), scale="css")
        assert not errors, errors

    def until(condition, timeout=120000):
        page.wait_for_function("()=>{const s=__WORLD_TEST__.getSnapshot();return " + condition + "}", timeout=timeout)

    def phase(name, locked=False):
        until(f"s.next.phase==='{name}' && s.next.locked==={str(locked).lower()}")

    def tap(selector):
        page.locator(selector).first.tap()

    def hold(key, condition):
        page.keyboard.down(key)
        try:
            until(condition, 11000)
        finally:
            page.keyboard.up(key)
        wait(650)

    def walk(route):
        result = page.evaluate("()=>" + route)
        print(route, result, flush=True)
        assert result in ("到", "出去了"), result
        wait(540)

    def act():
        tap("#btn-ctx-primary")
        wait(750)

    def skip():
        wait(650)
        page.keyboard.press("Escape")

    bench = Bench(page, tap)
    try:
        page.goto(options.url)
        start()
        tap(".nb-go")
        page.wait_for_selector(".fb-skip")
        if not options.watch:
            tap(".fb-skip")
        else:
            page.wait_for_function("()=>[...document.querySelectorAll('.fb')].some(e=>e.bench)", timeout=140000)
        bench.ready()
        bench.smelt()
        reload()
        bench.ready()
        assert bench.see()["mode"] == "hammer"
        bench.hammer()
        bench.grind()
        bench.hilt()
        shot("first")
        tap("#fb-done")
        page.wait_for_selector("#fb-mark", timeout=90000)
        wait(500)
        tap('.fb-id-pics [data-g="1"]')
        tap("#fb-mark")
        page.wait_for_selector("#fb-coin", timeout=50000)
        tap("#fb-coin")
        wait(1800)
        assert len(snapshot()["receipts"]) == 1 and read()["bran"]["commission"]["epilogue"]
        if options.watch:
            page.wait_for_selector(".nb-card.ready", timeout=120000)
            tap(".nb-fold")
        else:
            skip()
        phase("walk")
        page.wait_for_function("()=>document.querySelector('#nb-tag small')?.textContent.includes('铺门')")
        tap("#nb-tag .nb-open")
        assert "驮队" in page.locator(".nb-goal").inner_text()
        shot("walk-journal")
        tap('[data-do="close"]')
        tap("#nb-tag .nb-x")
        assert not page.locator("#nb-tag .nb-open").is_visible()
        hold("ArrowDown", "s.area==='capital'")
        wait(600)
        assert not page.locator("#nb-tag .nb-open").is_visible()
        tap("#nb-tag .nb-x")
        tap("#btn-dock-map")
        assert "金狮旗" in page.locator(".nb-city-map p").inner_text()
        assert page.locator(".nb-city-map [data-route]").count() == 1
        shot("walk-map")
        tap(".nb-city-map button")
        walk("__GO__([955,337])")
        page.wait_for_function("()=>document.querySelector('#nb-tag small')?.textContent.includes('进公会')")
        act()
        hold("ArrowUp", "s.next.phase==='queue'")
        if not options.watch:
            skip()
        phase("rejected")
        wait(450)
        walk("__OUT__()")
        phase("steps")
        hold("ArrowRight", "s.next.phase==='called'")
        if not options.watch:
            skip()
        phase("nora")
        wait(1900)
        shot("nora-turn")
        tap("#btn-dock-map")
        assert "拱门" in page.locator(".nb-city-map p").inner_text()
        assert "172,114" in page.locator(".nb-city-map [data-route]").get_attribute("points")
        tap(".nb-city-map button")
        walk("__GO__([1838,191])")
        # Arriving before Nora can leave the player at either side of the
        # door. She must go in first, and the next step must work from there.
        until("!s.next.locked && s.nearby?.id==='lamp-door' && s.nearby.label==='跟诺拉进去'")
        assert snapshot()["nearby"]["label"]=="跟诺拉进去"
        shot("lamp")
        act()
        if not options.watch:
            skip()
        phase("receive", True)
        if not options.watch:
            skip()
        phase("carry")
        wait(600)
        accepted = order()
        reload()
        phase("carry")
        assert accepted["state"] == "accepted" and order() == accepted
        shot("carry")
        walk("__OUT__()")
        # Follow the same arch the map points out. The east street is a different crossing.
        walk("__GO__([1360,250], 'back')")
        route = snapshot()
        reload()
        phase("carry")
        position = snapshot()
        assert position["area"] == "capital" and position["streetSide"] == "back"
        assert abs(route["x"] - position["x"]) < 40 and order() == accepted
        walk("__GO__([1210,300], 'back')")
        walk("__GO__([1269,406], 'front')")
        walk("__GO__([160,370])")
        if snapshot()["area"] == "capital":
            act()
        wait(800)
        hold("ArrowUp", "s.next.phase==='finn'")
        if not options.watch:
            skip()
        phase("forge")
        wait(900)
        tap("#btn-dock-map")
        shot("map")
        tap(".nb-city-map button")
        wait(550)
        act()
        tap("#sf-handle-" + options.handle)
        shot("choose")
        tap("#sf-start-forge")
        bench.ready()
        bench.smelt()
        token = order()["opId"]
        reload()
        assert token and order()["opId"] == token
        act()
        tap("#sf-resume-forge")
        bench.ready()
        assert bench.see()["mode"] == "hammer"
        bench.hammer()
        bench.grind()
        bench.hilt(options.handle)
        tap("#fb-done")
        wait(650)
        shot("ready")
        ready = order()
        assert ready["state"] == "ready" and ready["opId"] == token
        reload()
        act()
        before = read()
        assert order() == ready
        if options.fail:
            # Reject the actual write once. Don't manufacture a receipt or change the game state.
            page.evaluate("""() => {
              const key = __WORLD_TEST__.getStorageKey(), put = Storage.prototype.setItem;
              Storage.prototype.setItem = function(k, v) {
                if (k === key && JSON.parse(v).social.smallGuild.patrolSupply.state === 'delivered') {
                  Storage.prototype.setItem = put;
                  throw new DOMException('Simulated quota', 'QuotaExceededError');
                }
                return put.call(this, k, v);
              };
            }""")
        tap("#sf-submit-btn")
        phase("inspect", True)
        wait(2800)
        shot("inspect")
        if not options.watch:
            skip()
        if options.fail:
            page.wait_for_selector(".nb-last")
            wait(1200)
            shot("blocked")
            assert order() == ready and len(snapshot()["receipts"]) == 1
            assert read()["ledger"] == before["ledger"] and read()["gold"] == before["gold"]
            tap('[data-do="again"]')
        phase("sign", True)
        if not options.watch:
            skip()
        phase("signed")
        wait(600)
        shot("signed")
        hold("ArrowDown", "s.area==='capital'")
        if snapshot()["next"]["phase"] == "signed":
            hold("ArrowRight", "s.next.phase==='patrol'")
        phase("patrol", True)
        wait(3600)
        shot("patrol")
        if not options.watch:
            skip()
        phase("ending", True)
        if not options.watch:
            skip()
        page.wait_for_selector(".nb-last", timeout=90000)
        wait(1200)
        shot("end")
        done, paid = read(), order()
        blade = ready["itemId"]
        assert paid["state"] == "delivered" and paid["itemId"] == blade
        assert done["cityLife"]["eileenSwordSeenItemId"] == blade
        assert done["items"][blade]["owner"] == "sold:hark"
        assert done["items"][blade]["handle"] == options.handle
        receipts = {r["buyerId"]: r for r in snapshot()["receipts"]}
        assert receipts["bran"]["grip"] == "two" and receipts["hark"]["grip"] == "one"
        assert receipts["bran"]["makerMark"] == receipts["hark"]["makerMark"]
        assert receipts["hark"]["itemId"] == blade and receipts["hark"]["receiptNo"] == paid["receiptNo"]
        assert len(done["ledger"]) == len(before["ledger"]) + 1
        last = done["ledger"][-1]
        assert last["delta"] == receipts["hark"]["paidGold"]
        assert last["id"] == paid["ledgerId"] and done["gold"] == before["gold"] + last["delta"]
        reload()
        page.wait_for_selector(".nb-last")
        wait(1200)
        tap('[data-do="again"]')
        for step in ("patrol", "ending"):
            phase(step, True)
            skip()
        page.wait_for_selector(".nb-last")
        wait(1200)
        tap('[data-do="stay"]')
        wait(600)
        page.wait_for_function("()=>document.querySelector('#nb-tag small')?.textContent.includes('北门')")
        shot("city")
        assert order() == paid and read()["ledger"] == done["ledger"]
        assert read()["gold"] == done["gold"] and len(snapshot()["receipts"]) == 2
        assert snapshot()["next"]["phase"] == "done"
        print("PASS", options.size, options.handle, last["delta"], done["gold"])
        if options.north:
            from north import play_north
            play_north(page, out)
            assert not errors, errors
    except Exception:
        page.screenshot(path=out / "failure.png", scale="css")
        print(errors)
        raise


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("url")
    args.add_argument("--size", default="320x568")
    args.add_argument("--out", type=Path, default=Path("dist/verification"))
    args.add_argument("--handle", choices=["wood", "leather"], default="wood")
    args.add_argument("--fail", action="store_true", help="Fail one write at signing and retry")
    args.add_argument("--north", action="store_true", help="Keep walking to the mine, rescue, bell and epilogue")
    args.add_argument("--watch", action="store_true", help="Watch scenes before testing replay skips")
    options = args.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--disable-dev-shm-usage"])
        play(browser.new_page(has_touch=True), options)
        browser.close()
