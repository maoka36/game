"""S04 / Fix 4 real-button mobile-viewport E2E verification for Maeve single-sword city supply.
Aligned directly with capital/tests/journey.py & capital/tests/bench.py:
  - Uses real opening controls (#fb-mark -> #fb-coin -> #fb-keep)
  - Uses real shop movement (point(256, 446) counter, point(216, 474) + ArrowDown exit_shop)
  - Handles hilt switching in BOTH first=True ('ask') and first=False (part==1 & fit=='swing')
  - Covers Fix 1 (exactly one #fb-done), Fix 2 (atomic cash/receipt/reload),
    and Fix 3 (equip-swap freeing sw-starter-01 -> maeve_supply_bound block -> #cnt-pick-bound-maeve)
  - Verifies both portrait viewports (390x844, 320x568), both cross-verification orders
    (supply-eileen-first, supply-rack-first), and regular self-supplied patrol delivery (108g).

Usage (after `npm run build` and serving `dist/` over HTTP, e.g. `python3 -m http.server 4173 -d dist`):
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route supply-eileen-first --size 390x844
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route supply-rack-first --size 320x568
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route regular --size 390x844
  python3 docs/collab/p1/city-supply/verify_city_supply.py http://127.0.0.1:4173/capital/ --route regular --size 320x568
"""
from pathlib import Path
import argparse, json, math, shutil, sys, time

ROOT = Path(__file__).resolve().parents[4]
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

src = ROOT / "capital"
args = argparse.ArgumentParser()
args.add_argument("url")
args.add_argument("--size", default="390x844")
args.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "playwright-runs")
args.add_argument("--route", choices=["regular", "supply-eileen-first", "supply-rack-first"], default="supply-eileen-first")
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
    wait(620)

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

def play_hilt(handle=None):
    switched = False
    for _ in range(20):
        s = bench.see()
        if s["fit"] == "ask":
            wait(300)
            tap("#fb-" + (handle or "leather"))
            switched = True
            wait(400)
        elif s["fit"] == "rivet":
            break
        elif s["fit"] == "crook":
            bench.press(90 + math.copysign(20, s["off"][s["part"]]), 120)
        elif s["fit"] != "swing":
            wait(200)
        else:
            if handle and not switched and s["part"] == 1:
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

def play_bench(handle=None):
    bench.ready()
    bench.smelt()
    bench.hammer()
    bench.grind()
    play_hilt(handle)

def new_sword(s):
    return max((i for i in s["items"].values() if i["itemId"].startswith("sw-forged-")), key=lambda i: i.get("forgeSeq", 0))

def opening():
    page.wait_for_selector(".fb-skip", timeout=20000)
    wait(450)
    tap(".fb-skip")
    bench.ready()
    start = snap()
    play_bench("leather")
    page.wait_for_selector("#fb-mark", timeout=30000)
    wait(450)
    tap("#fb-mark")
    page.wait_for_selector("#fb-coin", timeout=15000)
    tap("#fb-coin")
    page.wait_for_selector("#fb-keep", timeout=30000)
    tap("#fb-keep")
    page.wait_for_function("()=>!document.querySelector('.fb')")
    wait(490)
    s = snap()
    assert s["gold"] == start["gold"] + 15 and s["licensed"] and s["materials"] == start["materials"]

def counter():
    point(256, 446)
    act("open-counter")

def exit_shop():
    point(216, 474)
    page.keyboard.down("ArrowDown")
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().area==='capital'")
    page.keyboard.up("ArrowDown")
    wait(650)
    record("street")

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

def check_action_visible(page, selector):
    # Playwright tap auto-scrolls, so check the touch targets before tapping.
    assert page.locator(selector).evaluate("""el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 &&
        [r.top + 4, r.bottom - 4].every(y => el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
    }"""), selector


def check_settled_panel(page, net):
    panel = page.locator('[data-order-status="settled"]')
    assert panel.is_visible() and f"{net} 金" in panel.inner_text()
    assert page.locator("#cnt-open-confirm").is_disabled()
    assert not page.locator("[data-cnt-total]").count(), "Settled receipt still shows a second quote"


def check_delivery(s, sid, net, supplied):
    """One physical sword, one receipt, one payment, even after a reload."""
    order = "order-small-guild-01"
    receipts = [r for r in s["receipts"] if r["orderId"] == order]
    entries = [e for e in s["ledger"] if e["kind"] == "order_delivery" and e.get("refId") == order]
    assert len(receipts) == len(entries) == 1, (receipts, entries)
    rc, cash = receipts[0], entries[0]
    assert rc["itemId"] == sid and rc["buyerId"] == "hark" and rc["wielderId"] == "eileen", rc
    assert rc["ledgerId"] == cash["id"] and rc["paidGold"] == cash["delta"] == net, (rc, cash)
    assert s["items"][sid]["owner"] == "sold:hark" and s["cashCheck"]["ok"]
    assert s["forge"]["orderStates"][order] == "settled"
    if supplied:
        status = s["social"]["smallGuild"]["patrolSupply"]
        assert status["state"] == "delivered" and status["itemId"] == sid, status
        assert status["receiptNo"] == rc["receiptNo"] and status["ledgerId"] == cash["id"]
        assert rc["suppliedBy"] == "maeve" and rc["suppliedMaterialCost"] == 84
        assert "梅芙借料8铁2钢" in cash["label"]
        assert rc["grossTotal"] - rc["suppliedMaterialCost"] == net
    else:
        assert not rc.get("suppliedMaterialCost")
    return rc["receiptNo"]

def visit_both(sid, gold, first, net, supplied):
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
    receipt = check_delivery(s, sid, net, supplied)
    assert s["cityLife"]["rackCheckedReceiptNo"] == s["cityLife"]["eileenSwordSeenReceiptNo"] == receipt
    assert s["gold"] == gold
    print("Verified", json.dumps(dict(itemId=sid, receiptNo=receipt, paidGold=net,
          first=first, goldAfterReload=gold)), flush=True)

def run_regular():
    visit_maeve_accept()
    counter()
    tap('[data-slip-tab="smallGuildBatch"]')
    # Own shelf sword exists -> Maeve loan hint must NOT appear!
    assert page.locator("#cnt-maeve-supply-box").count() == 0
    gold_before = snap()["gold"]
    tap('[data-pick-item="sw-shelf-plain"]')
    assert int(page.locator("[data-cnt-total]").get_attribute("data-cnt-total")) == 108
    tap("#cnt-open-confirm")
    tap("#cnt-do-deliver")
    wait(450)
    record("regular-delivered")
    check_settled_panel(page, 108)
    tap("#cnt-close")
    after = reload()
    assert after["gold"] == gold_before + 108
    check_delivery(after, "sw-shelf-plain", 108, False)
    exit_shop()
    visit_both("sw-shelf-plain", after["gold"], first="guard", net=108, supplied=False)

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
    tap('[data-page="presets"]')
    tap('[data-wb="steel4"]')
    tap('[data-page="craft"]')
    tap('[data-prof="armorPiercer"]')
    draft = snap()["forge"]["draftState"]
    assert draft["slots"].count("steel") == 4 and draft["slots"].count("iron") == 6 and draft["profileId"] == "armorPiercer", draft
    tap("#wf-start")
    play_bench("leather")
    tap("#wf-keep-rack")
    two_hand = new_sword(snap())
    two_hand_id = two_hand["itemId"]
    assert snap()["materials"]["steel"] == 0 and two_hand["grip"] == "two"

    # 2) Visit Maeve & accept 1-sword guarantee
    visit_maeve_accept()

    # 3) Counter -> verify wrong-grip rejection + Maeve hint + cancel + terms + start + reload + abandon + complete!
    counter()
    tap('[data-slip-tab="smallGuildBatch"]')
    assert page.locator('#cnt-maeve-supply-box[data-supply-state="hint"]').is_visible()
    assert page.locator(".parchment").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    # Wrong-grip sword check
    tap(f'[data-pick-item="{two_hand_id}"]')
    assert page.locator('[data-cnt-reason="needOneHand"]').is_visible()
    assert page.locator("#cnt-open-confirm").is_disabled()
    # Cancel / dismiss once
    tap("#cnt-maeve-supply-own")
    assert page.locator("#cnt-maeve-supply-reopen").is_visible()
    tap("#cnt-maeve-supply-reopen")
    tap("#cnt-maeve-supply-terms")
    terms = page.locator('#cnt-maeve-supply-box[data-supply-state="terms"]')
    assert terms.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    for button in ("#cnt-maeve-supply-start", "#cnt-maeve-supply-own"):
        check_action_visible(page, button)
    conditions = terms.inner_text()
    assert all(t in conditions for t in ("坯重 12", "成品重量", "24 金", "14 金", "84 金"))
    record("supply-terms")
    before_supply = snap()
    # Start bench -> pause -> reload -> abandon once (zero arbitrage!)
    tap("#cnt-maeve-supply-start")
    bench.ready()
    tap(".fb-exit")
    tap("#fb-keep-hot")
    tap("#cnt-close")
    mid_reload = reload()
    assert mid_reload["social"]["smallGuild"]["patrolSupply"]["state"] == "forging"
    assert mid_reload["materials"] == before_supply["materials"] and mid_reload["gold"] == before_supply["gold"]
    counter()
    tap('[data-slip-tab="smallGuildBatch"]')
    tap("#cnt-maeve-supply-abandon")
    assert snap()["social"]["smallGuild"]["patrolSupply"]["state"] == "none"
    assert snap()["materials"] == before_supply["materials"] and snap()["gold"] == before_supply["gold"]
    # Restart & forge full 4-stage Maeve supplied sword with chosen handle ('wood' -> 24g / 'leather' -> 14g)
    tap("#cnt-maeve-supply-terms")
    tap("#cnt-maeve-supply-start")
    play_bench(handle)
    ready_snap = record("supply-ready")
    sid = ready_snap["social"]["smallGuild"]["patrolSupply"]["itemId"]
    assert sid and sid.startswith("sw-forged-")
    assert ready_snap["items"][sid]["owner"] == "reserved"
    assert ready_snap["items"][sid]["handle"] == handle
    assert ready_snap["materials"] == before_supply["materials"]
    assert ready_snap["warehouseMaterials"] == before_supply["warehouseMaterials"]
    assert ready_snap["bag"] == before_supply["bag"]
    assert ready_snap["gold"] == before_supply["gold"]

    # 4) Reload while ready -> Fix 3 Equip-Swap Orphan Guard!
    tap("#cnt-close")
    reload()
    tap("#btn-dock-bag")
    tap("#bag-tab-weapons")
    assert "梅芙客供·专交巡防" in page.locator(f'[data-weapon-card="{sid}"]').inner_text()
    assert page.locator(f'[data-equip-id="{sid}"],[data-sell-surplus="{sid}"]').count() == 0
    tap(f'[data-equip-id="{two_hand_id}"]')
    assert snap()["items"]["sw-starter-01"]["owner"] == "warehouse"
    assert snap()["items"][two_hand_id]["owner"] == "equipped:smith"
    tap("#bag-done")

    counter()
    tap('[data-slip-tab="smallGuildBatch"]')
    # Try bypassing bound Maeve sword with freed sw-starter-01 -> MUST be blocked with maeve_supply_bound!
    tap('[data-pick-item="sw-starter-01"]')
    assert page.locator('[data-cnt-reason="maeve_supply_bound"]').is_visible()
    assert int(page.locator("[data-cnt-total]").get_attribute("data-cnt-total")) == 0
    assert page.locator("#cnt-open-confirm").is_disabled()
    assert page.locator("#cnt-pick-bound-maeve").is_visible()
    record("supply-bound-block")
    tap("#cnt-pick-bound-maeve")
    assert page.locator("[data-pick-item].on").get_attribute("data-pick-item") == sid

    # Verify blocked on other order tab (heavyBreaker)
    tap('[data-slip-tab="heavyBreaker"]')
    tap(f'[data-pick-item="{sid}"]')
    assert page.locator('[data-cnt-reason="reserved"]').is_visible()
    tap('[data-slip-tab="smallGuildBatch"]')
    assert page.locator("[data-pick-item].on").get_attribute("data-pick-item") == sid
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
    check_settled_panel(page, expected_net)
    assert paid["gold"] == before_supply["gold"] + expected_net
    assert paid["materials"] == before_supply["materials"]
    assert paid["warehouseMaterials"] == before_supply["warehouseMaterials"]
    assert paid["bag"] == before_supply["bag"]
    receipt = check_delivery(paid, sid, expected_net, True)
    tap("#cnt-close")
    reloaded = reload()
    assert check_delivery(reloaded, sid, expected_net, True) == receipt

    # 5) Cross-verify Eileen & Maeve rack in chosen order!
    exit_shop()
    visit_both(sid, paid["gold"], first=order_first, net=expected_net, supplied=True)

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
except Exception:
    print(errors, flush=True)
    try:
        page.screenshot(path=out / "failure.png", scale="css")
        print(page.locator("#overlay-layer button:visible").evaluate_all("els=>els.map(e=>e.id)"), flush=True)
        if page.evaluate("()=>!!window.__WORLD_TEST__"):
            print(snap()["nearby"], flush=True)
    except Exception as diagnostic:
        print("Unable to capture failure", diagnostic, flush=True)
    raise
finally:
    browser.close()
    pw.stop()
