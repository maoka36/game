"""Playwright E2E verification script for `capital/second-forge/` standalone build (`dist/second-forge/index.html`).
Covers:
  - 320x568 portrait (leather handle +14g, rack-first -> eileen, write-fail recovery, equip-swap block)
  - 390x844 portrait (wood handle +24g, eileen-first -> rack, simulator wrong-grip/zero-steel/overweight/unformed,
      mid-forge reload & abandon, equip-swap block, write-fail recovery, double-submit guard)
  - 844x390 landscape (full wood route)
  - offline: use /second-play/index.html built with --play, without the test harness.
    Checks first-screen targets, resumed hammering, grip change, single receipt, restart and save isolation.

Usage (after `node capital/second-forge/build.mjs` and serving `dist/` over HTTP):
  python3 docs/collab/p1/second/gemini/verify_second_forge.py http://127.0.0.1:4173/second-forge/ --route wood-eileen-first --size 390x844
  python3 docs/collab/p1/second/gemini/verify_second_forge.py http://127.0.0.1:4173/second-forge/ --route leather-rack-first --size 320x568
  python3 docs/collab/p1/second/gemini/verify_second_forge.py http://127.0.0.1:4173/second-forge/ --route landscape-check --size 844x390
"""
from pathlib import Path
import argparse, json, math, shutil, sys

ROOT = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(ROOT / "capital" / "tests"))

from playwright.sync_api import sync_playwright
from bench import Bench

def default_chrome():
    for candidate in (
        shutil.which("chromium"),
        shutil.which("google-chrome"),
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ):
        if candidate and Path(candidate).exists():
            return candidate
    return None

args = argparse.ArgumentParser()
args.add_argument("url")
args.add_argument("--size", default="390x844")
args.add_argument("--route", choices=["wood-eileen-first", "leather-rack-first", "landscape-check", "offline"], default="wood-eileen-first")
args.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "playwright-runs")
args.add_argument("--chrome", default=default_chrome())
opt = args.parse_args()

width, height = map(int, opt.size.split("x"))
out = opt.out / f"{opt.route}-{opt.size}"
out.mkdir(parents=True, exist_ok=True)

pw = sync_playwright().start()
launch_kwargs = {"args": ["--disable-dev-shm-usage"]}
if opt.chrome:
    launch_kwargs["executable_path"] = opt.chrome
browser = pw.chromium.launch(**launch_kwargs)
page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=2, has_touch=True)
page.set_default_timeout(10000)
errors = []
page.on("pageerror", lambda e: errors.append(e.stack[:400]))
page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
page.on("response", lambda r: errors.append(f"{r.status} {r.url[:110]}") if r.status >= 400 else None)
wait = page.wait_for_timeout
bench = Bench(page, lambda selector: tap(selector))

def snap():
    return page.evaluate("() => __SECOND_FORGE_TEST__.getSnapshot()")

def tap(selector):
    page.locator(selector).first.tap()
    wait(130)

def ready():
    page.wait_for_function("()=>!!window.__SECOND_FORGE_TEST__ && !document.getElementById('load')")
    wait(250)
    assert page.evaluate("()=>__SECOND_FORGE_TEST__.getStorageKey()") == "forge_second_demo_v1"

def check_no_overflow(label):
    ok = page.evaluate("()=>document.documentElement.scrollWidth <= window.innerWidth + 1")
    assert ok, f"Horizontal overflow detected at {label} ({width}x{height})"

def record(name):
    s = snap()
    assert s["cashCheck"]["ok"] and not errors, (name, s["cashCheck"], errors)
    page.screenshot(path=out / f"{name}.png", scale="css")
    print(json.dumps([name, {"gold": s["gold"], "stage": s["trial"]["stage"], "itemId": s["trial"]["itemId"], "materials": {"iron": s["materials"]["iron"], "steel": s["materials"]["steel"]}}], ensure_ascii=False), flush=True)
    return s

def play_hilt(handle):
    switched = False
    for _ in range(22):
        s = bench.see()
        if s["fit"] == "ask":
            wait(250)
            tap("#fb-" + handle)
            switched = True
            wait(300)
        elif s["fit"] == "rivet":
            break
        elif s["fit"] == "crook":
            bench.press(90 + math.copysign(20, s["off"][s["part"]]), 120)
        elif s["fit"] != "swing":
            wait(200)
        else:
            if not switched and s["part"] == 1:
                btn = page.locator("#fb-" + handle)
                if btn.count() and btn.is_visible():
                    tap("#fb-" + handle)
                    switched = True
                    wait(150)
            page.evaluate("()=>new Promise(r=>{const b=[...document.querySelectorAll('.fb')].find(e=>e.bench).bench,f=()=>Math.abs(b.K.x)<4&&b.K.age>14?r():requestAnimationFrame(f);f()})")
            bench.press(90, 120)
            wait(420)
    bench.press(90, 60)
    page.wait_for_selector("#fb-done", timeout=10000)
    assert page.locator("#fb-done").count() == 1, page.locator("#fb-done").count()
    tap("#fb-done")

def play_bench(handle):
    bench.ready()
    bench.smelt()
    bench.hammer()
    bench.grind()
    play_hilt(handle)

def open_harness():
    det = page.locator("#sf-harness-details")
    if det.get_attribute("open") is None:
        tap("#sf-harness-details summary")

def run_flow(handle, order_first):
    base = snap()
    assert base["gold"] == 95 and base["materials"]["iron"] == 18 and base["materials"]["steel"] == 4
    assert base["trial"]["active"] and base["trial"]["stage"] == "accepted"
    check_no_overflow("prep")
    record("prep")

    # 1) Collapsible kraft slip + Finn cue check
    assert "单手" in page.locator("#sf-finn-cue").inner_text()
    tap("#sf-slip-toggle")
    assert page.locator("#sf-kraft-slip").get_attribute("data-collapsed") == "1"
    tap("#sf-slip-toggle")
    assert page.locator("#sf-kraft-slip").get_attribute("data-collapsed") == "0"

    # 2) Pre-forge simulator: wrong grip, zero steel, overweight, unformed -> blocked BEFORE hammering!
    tap("#sf-sim-toggle")
    tap('[data-sf-sim-grip="two"]')
    assert page.locator("#sf-diagnostics").get_attribute("data-sf-reason") == "needOneHand"
    assert page.locator("#sf-diagnostics").get_attribute("data-sf-back-step") == "craft"
    assert page.locator("#sf-start-forge").is_disabled()
    record("wrong-grip")

    tap('[data-sf-sim-grip="one"]')
    tap('[data-sf-sim-formed="false"]')
    assert page.locator("#sf-diagnostics").get_attribute("data-sf-reason") == "unformed"
    assert page.locator("#sf-start-forge").is_disabled()
    tap('[data-sf-sim-formed="true"]')
    tap('[data-sf-sim-recipe="zeroSteel"]')
    assert page.locator("#sf-diagnostics").get_attribute("data-sf-reason") == "needSteel"
    assert page.locator("#sf-start-forge").is_disabled()

    tap('[data-sf-sim-recipe="heavy"]')
    assert page.locator("#sf-diagnostics").get_attribute("data-sf-reason") == "tooHeavy"

    tap("#sf-sim-reset")
    assert page.locator("#sf-diagnostics").get_attribute("data-sf-verdict") == "ok"
    assert not page.locator("#sf-start-forge").is_disabled()
    tap("#sf-sim-toggle")

    # 3) Pre-forge old/shelf sword substitution check
    tap("#sf-presubmit-guard summary")
    tap('[data-sf-pick-item="sw-shelf-plain"]')
    assert page.locator("#sf-presubmit-verdict").get_attribute("data-sf-item-reason") == "trial_requires_hand_forged"
    assert page.locator("#sf-try-presubmit").is_visible()
    tap("#sf-try-presubmit")
    assert snap()["gold"] == 95 and snap()["trial"]["stage"] == "accepted"

    # 4) Choose handle, start forge -> pause -> reload -> abandon -> zero drift -> restart & finish!
    tap(f"#sf-handle-{handle}")
    tap("#sf-start-forge")
    bench.ready()
    tap(".fb-exit")
    tap("#fb-keep-hot")
    page.reload()
    ready()
    assert snap()["trial"]["stage"] == "forging"
    assert snap()["materials"]["iron"] == 18 and snap()["materials"]["steel"] == 4
    tap("#sf-abandon-forge")
    assert snap()["trial"]["stage"] == "accepted" and snap()["trial"]["attempts"] == 1
    assert snap()["materials"]["iron"] == 18 and snap()["materials"]["steel"] == 4 and snap()["gold"] == 95

    tap(f"#sf-handle-{handle}")
    tap("#sf-start-forge")
    play_bench(handle)
    ready_snap = record("ready")
    sid = ready_snap["trial"]["itemId"]
    assert sid and ready_snap["items"][sid]["owner"] == "reserved"
    assert ready_snap["items"][sid]["handle"] == handle
    assert ready_snap["materials"]["iron"] == 18 and ready_snap["materials"]["steel"] == 4

    # 5) Reload while ready -> equip-swap frees sw-starter-01 -> substitution MUST be blocked!
    page.reload()
    ready()
    open_harness()
    tap("#h-equip-swap")
    assert snap()["items"]["sw-starter-01"]["owner"] == "warehouse"
    tap("#sf-harness-details summary")

    tap('[data-sf-pick-item="sw-starter-01"]')
    assert page.locator("#sf-submit-verdict").get_attribute("data-sf-reason") == "maeve_supply_bound"
    assert page.locator("#sf-submit-btn").is_disabled()
    record("bound-block")
    tap("#sf-pick-bound")

    expected_net = 24 if handle == "wood" else 14
    assert int(page.locator("#sf-submit-verdict").get_attribute("data-sf-net")) == expected_net

    # 6) Inject 1-shot QuotaExceededError -> rollback & retry succeeds -> double-submit blocked!
    open_harness()
    tap("#h-arm-fail")
    tap("#sf-harness-details summary")
    tap("#sf-submit-btn")
    assert snap()["gold"] == 95 and snap()["trial"]["stage"] == "ready" and snap()["settledCallbacks"] == 0
    assert page.locator("#sf-retry-submit").is_visible()
    record("write-fail-rollback")

    tap("#sf-retry-submit")
    # Also test duplicate submit click
    tap("#sf-submit-again-test")
    paid = record("delivered")
    assert paid["gold"] == 95 + expected_net
    assert paid["settledCallbacks"] == 1
    assert paid["trial"]["settled"] and paid["trial"]["paidGold"] == expected_net
    assert paid["materials"]["iron"] == 18 and paid["materials"]["steel"] == 4

    # 7) Cross-verify in chosen order + reload
    if order_first == "eileen":
        tap("#sf-check-eileen")
        assert not snap()["trial"]["crossCheck"]["crossVerified"]
        tap("#sf-check-rack")
    else:
        tap("#sf-check-rack")
        assert not snap()["trial"]["crossCheck"]["crossVerified"]
        tap("#sf-check-eileen")
    assert snap()["trial"]["crossCheck"]["crossVerified"]
    record("cross-verified")
    page.reload()
    ready()
    final = snap()
    assert final["gold"] == 95 + expected_net
    assert final["trial"]["crossCheck"]["crossVerified"]
    assert final["materials"]["iron"] == 18 and final["materials"]["steel"] == 4
    assert final["warehouseMaterials"] == base["warehouseMaterials"] and final["bag"] == base["bag"]
    trial = final["trial"]
    order = trial["orderId"]
    receipts = [r for r in final["receipts"] if r["orderId"] == order]
    entries = [e for e in final["ledger"] if e["kind"] == "order_delivery" and e.get("refId") == order]
    assert len(receipts) == len(entries) == 1
    receipt, cash = receipts[0], entries[0]
    assert trial["itemId"] == receipt["itemId"] == sid and final["items"][sid]["owner"] == "sold:hark"
    assert receipt["buyerId"] == "hark" and receipt["wielderId"] == "eileen"
    assert trial["receiptNo"] == receipt["receiptNo"] == paid["trial"]["receiptNo"]
    assert trial["ledgerId"] == receipt["ledgerId"] == cash["id"]
    assert receipt["paidGold"] == cash["delta"] == expected_net
    assert receipt["grossTotal"] - receipt["suppliedMaterialCost"] == expected_net
    print("Verified", json.dumps(trial["facts"]), flush=True)
    check_no_overflow("final")

def run_offline():
    # Open the actual file, without the demo harness or a server. Pick wood at
    # the counter, change to leather during fitting, then verify the final fee.
    def loaded():
        page.wait_for_selector("#sf-stage-pill")
        assert page.evaluate("() => !window.__SECOND_FORGE_TEST__")
        assert page.locator("#sf-harness-details,#sf-presubmit-guard,#sf-submit-again-test,#sf-facts-json").count() == 0
        check_no_overflow("player")

    def shot(name):
        page.screenshot(path=out / f"{name}.png", scale="css")

    loaded()
    assert page.locator("#sf-gold-pill").inner_text() == "95 金"
    for selector in ("#sf-handle-wood", "#sf-handle-leather", "#sf-start-forge"):
        assert page.locator(selector).evaluate("""el => {
          const r = el.getBoundingClientRect();
          return [r.top + 3, r.bottom - 3].every(y =>
              el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
        }"""), selector
    shot("order")
    tap("#sf-handle-wood")
    tap("#sf-start-forge")
    bench.ready()
    bench.smelt()
    tap(".fb-exit")
    tap("#fb-keep-hot")
    page.reload()
    loaded()
    tap("#sf-resume-forge")
    bench.ready()
    assert bench.see()["mode"] == "hammer", bench.see()["mode"]
    shot("hammer")
    bench.hammer()
    bench.grind()
    play_hilt("leather")
    assert page.locator("#sf-submit-verdict").get_attribute("data-sf-net") == "14"
    assert "14 金" in page.locator("#sf-metrics").inner_text()
    tap("#sf-submit-btn")
    receipt = page.locator("#sf-settled-card").get_attribute("data-receipt")
    assert receipt
    page.reload()
    loaded()
    assert page.locator("#sf-settled-card").get_attribute("data-receipt") == receipt
    assert page.locator("#sf-gold-pill").inner_text() == "109 金"
    assert page.locator("#sf-submit-btn").count() == 0
    shot("paid")
    page.once("dialog", lambda dialog: dialog.accept())
    tap("#play-again")
    page.wait_for_selector("#sf-start-forge")
    assert page.locator("#sf-gold-pill").inner_text() == "95 金"
    assert page.evaluate("() => Object.keys(localStorage).filter(k=>k.startsWith('forge_'))") == ["forge_second_play_v1"]


try:
    page.goto(opt.url)
    if opt.route != "offline":
        ready()
    if opt.route == "offline":
        run_offline()
    elif opt.route == "wood-eileen-first":
        run_flow("wood", "eileen")
    elif opt.route == "leather-rack-first":
        run_flow("leather", "rack")
    else:
        run_flow("wood", "eileen")
    assert not errors, errors
    print("PASS", opt.route, opt.size, flush=True)
except Exception:
    page.screenshot(path=out / "failure.png", scale="css")
    print(errors, flush=True)
    raise
finally:
    browser.close()
    pw.stop()
