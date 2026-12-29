"""S04 real-button mobile-viewport E2E verification for Maeve single-sword city supply.
Modeled directly on capital/tests/journey.py: preserves original cash/reload/Eileen/rack assertions,
reuses capital/tests/bench.py and capital/tests/drive.js, and adds real-button routes for:
  - regular: regular self-supplied patrol sword (98/108g unchanged)
  - supply-eileen-first: organic in-city steel exhaustion + wrong-grip check + Maeve supply
      (cancel/abandon + mid-forge reload + double-click + net labor 24g) + Eileen before rack
  - supply-rack-first: same organic Maeve supply (leather handle net labor 14g) + rack before Eileen

Usage (after `npm run build` and serving `dist/` over HTTP, e.g. `python3 -m http.server 4173 -d dist`):
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route supply-eileen-first --size 390x844
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route supply-rack-first --size 320x568
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route regular --size 390x844
"""
from pathlib import Path
import argparse, json, shutil, sys, time

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / "capital" / "tests"))

from playwright.sync_api import sync_playwright
from bench import Bench

src = ROOT / "capital"
args = argparse.ArgumentParser()
args.add_argument("url")
args.add_argument("--size", default="390x844")
args.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "playwright-runs")
args.add_argument("--route", choices=["regular", "supply-eileen-first", "supply-rack-first"], default="supply-eileen-first")
args.add_argument("--chrome", default=shutil.which("chromium"))
opt = args.parse_args()

width, height = map(int, opt.size.split("x"))
out = opt.out / f"{opt.route}-{opt.size}"
out.mkdir(parents=True, exist_ok=True)

pw = sync_playwright().start()
browser = pw.chromium.launch(executable_path=opt.chrome, args=["--disable-dev-shm-usage"])
page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=2, has_touch=True)
cdp = page.context.new_cdp_session(page)
page.set_default_timeout(8000)
errors = []
page.on("pageerror", lambda e: errors.append(e.stack[:400]))
page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
page.on("response", lambda r: errors.append(f"{r.status} {r.url[:110]}") if r.status >= 400 else None)
wait = page.wait_for_timeout
bench = Bench(page, lambda selector: tap(selector))

def snap():
    return page.evaluate("() => __WORLD_TEST__.getSnapshot()")

def record(name):
    s = snap()
    log = {k: s[k] for k in ("area", "x", "y", "gold", "materials", "warehouseMaterials", "decor", "cashCheck")}
    print(json.dumps([name, log], ensure_ascii=False), flush=True)
    page.screenshot(path=out / f"{name}.png", scale="css")
    assert log["cashCheck"]["ok"] and not errors, (log["cashCheck"], errors)
    return s

def drives():
    def js(file): return (src / file).read_text().replace("export ", "")
    page.evaluate("""() => {
      const market = (""" + js("market/market.json") + """);
      const rooms = {...(""" + js("halls/rooms.json") + """).rooms,...market.rooms};
    """ + js("royal/play/scene.js") + js("market/play/extend.js") + """
    const extended = extend({FLOOR,BLOCK,SPOTS,FOLK,LIGHTS,EDGE,SMOKE,sideOf,camLimit,zone},market);
    { const sideOf = extended.sideOf;
      const onRoom = (room,x,y)=>room.floor.some(q=>inside(q,x,y))&&!room.block.some(q=>inside(q,x,y));
    """ + js("tests/drive.js") + "\n}}")

def ready():
    page.wait_for_function("()=>!!window.__WORLD_TEST__ && !document.getElementById('load')")
    wait(350)
    assert page.evaluate("()=>__WORLD_TEST__.getStorageKey()") == "forge_world_v01"
    drives()

def reload():
    wait(240)
    before = snap()
    page.reload()
    ready()
    after = snap()
    for k in ["area", "smithName", "smithGender", "licensed", "gold", "chapter1", "decor", "materials", "warehouseMaterials"]:
        assert after[k] == before[k], (k, after[k], before[k])
    return after

def tap(selector):
    page.locator(selector).first.tap()
    wait(130)

def act(action=None):
    if action:
        assert (snap()["nearby"] or {}).get("action") == action, snap()["nearby"]
    tap("#btn-ctx-primary")
    wait(600)

def walk(at, name):
    result = page.evaluate("a=>typeof a==='string' ? (a==='out'?__OUT__():__IN__(a)):__GO__(a)", at)
    wait(240)
    s = record(name)
    assert result in ("到", "出去了"), result
    return s

def point(tx, ty, tol=12):
    px, py = int(width * 0.4), int(height * 0.52)
    def finger(kind, x=0, y=0):
        points = [] if kind == "touchEnd" else [{"x": px + x, "y": py + y, "id": 0}]
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    end = time.monotonic() + 7
    finger("touchStart")
    try:
        while time.monotonic() < end:
            s = snap()
            dx, dy = tx - s["x"], ty - s["y"]
            d = (dx * dx + dy * dy) ** 0.5
            if d < tol:
                break
            length = min(55, 1.7 * d)
            finger("touchMove", round(dx / d * length), round(dy / d * length))
            wait(42)
        else:
            raise AssertionError(("stuck", s["area"], s["x"], s["y"], tx, ty))
    finally:
        finger("touchEnd")
    wait(225)

def opening():
    page.wait_for_selector(".fb-skip")
    tap(".fb-skip")
    bench.play("leather")
    page.wait_for_selector("#fb-next")
    tap("#fb-next")
    page.wait_for_selector(".fb-mark")
    tap("#fb-stamp")
    page.wait_for_selector("#fb-pay")
    tap("#fb-pay")
    page.wait_for_selector("#fb-done")
    tap("#fb-done")
    page.wait_for_function("()=>!document.querySelector('.fb')")
    assert snap()["gold"] == 95 and snap()["licensed"]

def counter():
    point(278, 420)
    act("open-counter")

def exit_shop():
    point(236, 488)
    act("exit-shop")

def visit_maeve_accept():
    exit_shop()
    walk([1838, 191], "bakery-outside")
    act("hall-enter")
    walk("maeve", "maeve")
    act("interact-maeve-bakery")
    tap("#ch1-maeve-accept")
    wait(450)
    walk("out", "maeve-out")
    walk([160, 370], "back-home")
    act("enter-shop")

def meet_eileen(delivered):
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().nearby?.action==='talk-eileen'", timeout=45000)
    page.keyboard.press("e")
    page.wait_for_selector("#eileen-sword-name" if delivered else "#eileen-ordinary-speech")

def visit_both(sid, gold, first):
    def inspect_rack():
        walk([1838, 191], "revisit-rack")
        act("hall-enter")
        walk("rack", "rack-full")
        act("hall-look")
        final = record("rack-verified")
        assert final["closeup"] == "rack" and final["gold"] == gold
        assert final["roomDisplays"]["byKey"]["lamp-backroom/rack"]["itemId"] == sid
        assert final["cityLife"]["rackCheckedItemId"] == sid
        page.keyboard.press("e")
        walk("out", "rack-out")

    def see_eileen():
        walk([828, 556], "south-eileen")
        meet_eileen(True)
        s = record("eileen-verified")
        assert s["cityLife"]["eileenSwordSeenItemId"] == sid and s["gold"] == gold
        assert any(v["actor"] == "eileen" and v["itemId"] == sid for v in s["renderedWeapons"])
        tap("#ov-close")

    if first == "rack":
        inspect_rack()
        see_eileen()
    else:
        see_eileen()
        inspect_rack()
    s = reload()
    assert s["cityLifeSummary"]["crossVerified"]
    assert s["cityLife"]["rackCheckedReceiptNo"] == s["cityLife"]["eileenSwordSeenReceiptNo"]
    assert s["gold"] == gold

def run_regular():
    visit_maeve_accept()
    counter()
    tap('[data-slip-tab="smallGuildBatch"]')
    # Own shelf sword exists -> Maeve loan hint must NOT appear!
    assert page.locator("#cnt-maeve-supply-box").count() == 0
    gold_before = snap()["gold"]
    tap('[data-pick-item="sw-shelf-plain"]')
    tap("#cnt-open-confirm")
    tap("#cnt-do-deliver")
    tap("#cnt-close")
    after = reload()
    assert after["gold"] == gold_before + 108
    rc = next(r for r in after["receipts"] if r["orderId"] == "order-small-guild-01")
    assert rc["paidGold"] == 108 and not rc.get("suppliedMaterialCost")

def run_supply(order_first, handle):
    # 1) Organically exhaust warehouse swords & steel in-city using real UI buttons!
    #    a) Deliver sw-shelf-pref to Lea (+138g)
    counter()
    tap('[data-pick-item="sw-shelf-pref"]')
    tap("#cnt-open-confirm")
    tap("#cnt-do-deliver")
    tap("#cnt-close")
    #    b) Sell sw-shelf-plain via Bag Weapons tab (+72g)
    tap("#btn-dock-bag")
    tap("#bag-tab-weapons")
    tap('[data-sell-surplus="sw-shelf-plain"]')
    tap("#bag-done")
    #    c) Forge one TWO-HANDED 6 iron + 4 steel sword at Anvil (spends all 4 steel + creates wrong-grip sword!)
    point(212, 416)
    point(206, 369)
    act("open-forge")
    tap('[data-mat-add="steel"]')
    tap('[data-mat-add="steel"]')
    tap('[data-page="craft"]')
    tap('[data-prof="armorPiercer"]')
    tap("#wf-start")
    bench.play("leather")
    tap("#wf-keep-rack")
    two_hand_id = snap()["forge"]["lastForgeSnapshot"]["itemId"]
    assert snap()["materials"]["steel"] == 0 and snap()["items"][two_hand_id]["grip"] == "two"

    # 2) Visit Maeve & accept 1-sword guarantee
    visit_maeve_accept()

    # 3) Counter -> verify wrong-grip rejection + Maeve hint + cancel + terms + start + reload + abandon + complete!
    counter()
    assert page.locator('#cnt-maeve-supply-box[data-supply-state="hint"]').is_visible()
    # Wrong-grip sword check
    tap(f'[data-pick-item="{two_hand_id}"]')
    assert page.locator('[data-cnt-reason="needOneHand"]').is_visible()
    assert page.locator("#cnt-open-confirm").is_disabled()
    # Cancel / dismiss once
    tap("#cnt-maeve-supply-own")
    assert page.locator("#cnt-maeve-supply-reopen").is_visible()
    tap("#cnt-maeve-supply-reopen")
    tap("#cnt-maeve-supply-terms")
    record("supply-terms")
    before_supply = snap()
    # Start bench -> skim once -> pause -> reload -> abandon once (zero arbitrage!)
    tap("#cnt-maeve-supply-start")
    bench.ready()
    tap(".fb-exit")
    tap("#fb-keep-hot")
    tap("#cnt-close")
    mid_reload = reload()
    assert mid_reload["social"]["smallGuild"]["patrolSupply"]["state"] == "forging"
    assert mid_reload["materials"] == before_supply["materials"] and mid_reload["gold"] == before_supply["gold"]
    counter()
    tap("#cnt-maeve-supply-abandon")
    assert snap()["social"]["smallGuild"]["patrolSupply"]["state"] == "none"
    assert snap()["materials"] == before_supply["materials"] and snap()["gold"] == before_supply["gold"]
    # Restart & forge full 4-stage Maeve supplied sword
    tap("#cnt-maeve-supply-terms")
    tap("#cnt-maeve-supply-start")
    bench.play(handle)
    ready_snap = record("supply-ready")
    sid = ready_snap["social"]["smallGuild"]["patrolSupply"]["itemId"]
    assert sid and sid.startswith("sw-forged-")
    assert ready_snap["items"][sid]["owner"] == "reserved"
    assert ready_snap["materials"] == before_supply["materials"]
    assert ready_snap["warehouseMaterials"] == before_supply["warehouseMaterials"]
    assert ready_snap["bag"] == before_supply["bag"]
    assert ready_snap["gold"] == before_supply["gold"]
    # Reload while ready -> sword still recovered & selected!
    tap("#cnt-close")
    reload()
    counter()
    # Verify blocked on other order tab (heavyBreaker)
    tap('[data-slip-tab="heavyBreaker"]')
    tap(f'[data-pick-item="{sid}"]')
    assert page.locator('[data-cnt-reason="reserved"]').is_visible()
    tap('[data-slip-tab="smallGuildBatch"]')
    tap(f'[data-pick-item="{sid}"]')
    expected_net = 24 if handle == "wood" else 14
    assert int(page.locator("[data-cnt-total]").get_attribute("data-cnt-total")) == expected_net
    tap("#cnt-open-confirm")
    # Rapid double-click delivery
    btn = page.locator("#cnt-do-deliver")
    btn.tap()
    if btn.count():
        try: btn.tap(timeout=300)
        except Exception: pass
    wait(450)
    paid = record("supply-delivered")
    assert paid["gold"] == before_supply["gold"] + expected_net
    assert paid["materials"] == before_supply["materials"]
    assert paid["warehouseMaterials"] == before_supply["warehouseMaterials"]
    assert paid["bag"] == before_supply["bag"]
    rc = next(r for r in paid["receipts"] if r["orderId"] == "order-small-guild-01")
    assert rc["itemId"] == sid and rc["paidGold"] == expected_net and rc["suppliedMaterialCost"] == 84
    led = next(e for e in paid["ledger"] if e["id"] == rc["ledgerId"])
    assert led["delta"] == expected_net and "梅芙借料8铁2钢" in led["label"]
    tap("#cnt-close")
    reload()
    # 4) Cross-verify Eileen & Maeve rack in chosen order!
    point(216, 474)
    exit_shop()
    visit_both(sid, paid["gold"], first=order_first)

try:
    page.goto(opt.url)
    ready()
    opening()
    if opt.route == "regular":
        run_regular()
    elif opt.route == "supply-eileen-first":
        run_supply("guard", "wood")
    else:
        run_supply("rack", "leather")
    assert not errors, errors
    print("PASS", opt.route, opt.size, flush=True)
finally:
    browser.close()
    pw.stop()
