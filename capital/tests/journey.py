"""Package acceptance via real keys and Chromium touch events. No save writes or teleports."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse, json, shutil, time
from bench import Bench

src = Path(__file__).resolve().parent.parent
args = argparse.ArgumentParser()
args.add_argument("url")
args.add_argument("--size", default="390x844")
args.add_argument("--out", type=Path, default=src.parent/"dist"/"verification")
args.add_argument("--route", choices=["neighbors","first","interrupt","plans","story","portrait","touch","market","field","trade","escort","wander","tip","consign","equip","saves"], default="story")
args.add_argument("--chrome", default=shutil.which("chromium"))
args.add_argument("--followup", action="store_true", help="Refund and renew the deposit, forge a second blade, verify the invitation")
args.add_argument("--standalone", action="store_true", help="Require the served document to contain all runtime assets")
args.add_argument("--steel", type=int, choices=range(1,5), help="Steel units on the patrol tip route")
opt = args.parse_args()
if opt.steel is not None and opt.route!="tip":
    args.error("--steel is only used with --route tip")
if opt.followup and (opt.route!="tip" or (opt.steel or 2)>2):
    args.error("--followup requires --route tip and at most 2 steel on the first sword")
width,height = map(int,opt.size.split("x"))
out = opt.out/(opt.route+"-"+opt.size)
out.mkdir(parents=True,exist_ok=True)
pw = sync_playwright().start()
browser = pw.chromium.launch(executable_path=opt.chrome, args=["--disable-dev-shm-usage"])
page = browser.new_page(viewport={"width":width,"height":height}, device_scale_factor=2, has_touch=True)
cdp = page.context.new_cdp_session(page)
page.set_default_timeout(6000)
errors = []
requests = []
if opt.standalone:
    def check_request(request):
        if request.url.startswith(("data:", "blob:")): return
        if request.url!=opt.url or request.resource_type!="document":
            errors.append("unexpected request "+request.url[:160])
        else:
            requests.append(request.url)
    page.on("request",check_request)
    page.on("websocket",lambda ws: errors.append("unexpected socket "+ws.url[:160]))
page.on("pageerror", lambda e: errors.append(e.stack[:400]))
page.on("console", lambda m: errors.append(m.text[:200]) if m.type=="error" else None)
page.on("response", lambda r: errors.append(str(r.status)+r.url[:110]) if r.status>=400 else None)
wait = page.wait_for_timeout
bench = Bench(page, lambda selector: tap(selector))

def snap():
    return page.evaluate("() => __WORLD_TEST__.getSnapshot()")

def record(name):
    s = snap()
    log = {k:s[k] for k in ("area","x","y","nearby","decor","gold","door","closeup","speech","expressions","cashCheck")}
    print(json.dumps([name,log],ensure_ascii=False),flush=True)
    page.screenshot(path=out/(name+".png"),scale="css")
    assert log["cashCheck"]["ok"] and not errors, errors
    return s

def drives():
    def js(file): return (src/file).read_text().replace("export ","")
    page.evaluate("""() => {
      const market = ("""+js("market/market.json")+""");
      const rooms = {...("""+js("halls/rooms.json")+""").rooms,...market.rooms};
    """+js("royal/play/scene.js")+js("market/play/extend.js")+"""
    const extended = extend({FLOOR,BLOCK,SPOTS,FOLK,LIGHTS,EDGE,SMOKE,sideOf,camLimit,zone},market);
    { const sideOf = extended.sideOf;
      const onRoom = (room,x,y)=>room.floor.some(q=>inside(q,x,y))&&!room.block.some(q=>inside(q,x,y));
    """+js("tests/drive.js")+"\n}}")

def ready():
    page.wait_for_function("()=>!!window.__WORLD_TEST__ && !document.getElementById('load')")
    wait(350)
    assert page.evaluate("()=>__WORLD_TEST__.getStorageKey()")=="forge_world_v01"
    drives()

def reload():
    wait(240)
    before = snap()
    page.reload()
    ready()
    after = snap()
    for k in ["area","smithName","smithGender","licensed","gold","chapter1","decor"]:
        assert after[k]==before[k],(k,after[k],before[k])
    if after["area"]!="overworld":
        assert abs(before["x"]-after["x"])+abs(before["y"]-after["y"])<3

def tap(selector):
    page.locator(selector).first.tap()
    wait(125)

def act(action=None):
    if action: assert (snap()["nearby"] or {}).get("action")==action, snap()["nearby"]
    tap("#btn-ctx-primary")
    wait(620)

def walk(at,name):
    result = page.evaluate("a=>typeof a==='string' ? (a==='out'?__OUT__():__IN__(a)):__GO__(a)",at)
    wait(240)
    s=record(name)
    assert result in ("到","出去了"),result
    return s

def point(tx,ty,tol=12):
    # A single thumb held on the canvas, correcting course from read-only player feedback.
    px,py=int(width*.4),int(height*.52)
    def finger(kind,x=0,y=0):
        points=[] if kind=="touchEnd" else [{"x":px+x,"y":py+y,"id":0}]
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":points})
    end=time.monotonic()+7
    finger("touchStart")
    try:
        while time.monotonic()<end:
            s=snap()
            dx,dy=tx-s["x"],ty-s["y"]
            d=(dx*dx+dy*dy)**.5
            if d<tol: break
            length=min(55,1.7*d)
            finger("touchMove",round(dx/d*length),round(dy/d*length))
            wait(42)
        else: raise AssertionError(("stuck",s["area"],s["x"],s["y"],tx,ty))
    finally:
        finger("touchEnd")
    wait(225)

def drag_walk(target, name, leave=False):
    # Use the test map only to pick the direction for a real, held CDP touch.
    # Do not send key events, change the actor's position or call engine actions.
    area=snap()["area"]
    path=page.evaluate("to=>typeof to==='string'?__roomPath(to):__streetPath(to)",target) if not leave else []
    assert path or leave, target
    i=0
    cx,cy=int(width*0.36),int(height*0.55)
    def touch(kind,dx=0,dy=0):
        points=[] if kind=="touchEnd" else [{"x":cx+dx,"y":cy+dy,"id":0}]
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":points})
    end=time.monotonic()+75
    touch("touchStart")
    try:
        while time.monotonic()<end:
            state=snap()
            if state["area"]!=area:
                assert (leave or target=="exit") and state["area"]=="capital",state["area"]
                break
            if leave:
                touch("touchMove",0,50)
            else:
                if target=="exit" and state["door"]=="out": break
                x,y=state["x"],state["y"]
                def dist(j):
                    return ((path[j][0]-x)**2+(path[j][1]-y)**2)**.5
                while i+1<len(path) and dist(i)<18: i+=1
                if i+1==len(path) and dist(i)<10: break
                k=min(2.35,51/max(1,dist(i)))
                touch("touchMove",round(k*(path[i][0]-x)),round(k*(path[i][1]-y)/0.86))
            wait(30)
        else: raise AssertionError(("touch blocked",name,state["x"],state["y"],path[i:i+3]))
    finally:
        touch("touchEnd")
    wait(320)
    if target=="exit" or leave:
        page.wait_for_function("()=>!__WORLD_TEST__.getSnapshot().door")
        wait(350)
    state=record(name)
    assert not state["joyActive"]
    return state

def touch_story():
    page.evaluate("""()=>{ window.keyCount=0; addEventListener('keydown',()=>keyCount++); }""")
    drag_walk(None,"outside",True)
    drag_walk([955,337],"lion")
    act("hall-enter")
    drag_walk("greven","greven")
    act("interact-royal-steps")
    tap("#ch1-greven-firm")
    drag_walk("exit","lion-exit")
    if snap()["area"]!="capital": act("hall-exit")
    assert record("plaza")["area"]=="capital"
    drag_walk([1194,426],"nora")
    act("interact-royal-gutter-nora")
    tap("#ch1-nora-accept")
    drag_walk([1838,191],"bakery")
    act("hall-enter")
    drag_walk("maeve","maeve")
    act("interact-maeve-bakery")
    tap("#ch1-maeve-accept")
    drag_walk("exit","lamp-exit")
    if snap()["area"]!="capital": act("hall-exit")
    assert snap()["area"]=="capital"
    drag_walk([160,370],"home")
    act("enter-shop")
    assert snap()["area"]=="shop" and snap()["social"]["smallGuild"]["smallOrderAccepted"]
    assert page.evaluate("()=>keyCount")==0
    trade()

def exit_shop():
    page.keyboard.down("ArrowDown")
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().area==='capital'")
    page.keyboard.up("ArrowDown")
    wait(650)
    record("street")

def counter():
    point(256,446)
    act("open-counter")

def book():
    tap("#btn-dock-notebook")
    tap('[data-nb-tab="materials"]')
    record("book")
    ui=page.locator("#overlay-layer").inner_text()
    assert all(w in ui for w in ("轻铁","精钢","锋利度","韧性","料值")),ui
    assert "星鸣钢" not in ui and "秘银" not in ui,ui
    tap("#nb-close")

def market(delivered=False):
    gold=snap()["gold"]
    if not delivered:
        book()
        exit_shop()
    walk([2257,179],"bread-door")
    act("hall-enter")
    wait(310)
    assert snap()["area"]=="bakery-front"
    reload()
    point(191,257,4)
    assert record("baker")["nearby"]["id"]=="baker"
    act("hall-look")
    assert ("七号铺" if delivered else "梅芙") in record("welcome")["speech"]
    assert snap()["expressions"]["baker"]=="smile"
    page.keyboard.press("e")
    page.keyboard.press("e")
    point(218,251,5)
    assert record("bakery-counter")["nearby"]["id"]=="counter"
    act("hall-look")
    s=record("bread")
    assert "baker" not in s["expressions"]
    assert s["speech"] and ("小麦" if delivered else "甜") in s["speech"],s["speech"]
    page.keyboard.press("e")
    if delivered: assert "铁匠街七号" in record("reserved")["speech"]
    page.keyboard.press("e")
    walk("out","bakery-out")
    walk([2721,107],"tavern-door")
    act("hall-enter")
    wait(310)
    assert snap()["area"]=="kettle-tavern"
    reload()
    point(241,221,4)
    assert record("barkeep")["nearby"]["id"]=="barkeep"
    act("hall-look")
    assert ("艾琳" if delivered else "火边") in record("news")["speech"]
    assert snap()["expressions"]["barkeep"]=="smile"
    page.keyboard.press("e")
    page.keyboard.press("e")
    walk("hearth","hearth")
    act("hall-look")
    assert "苹果" in record("warm")["speech"]
    page.keyboard.press("e")
    walk("out","tavern-out")
    reload()
    walk([160,370],"market-home")
    act("enter-shop")
    assert record("market-return")["area"]=="shop" and snap()["gold"]==gold

def read_quote(expected):
    footer=page.locator(".fb-verdict")
    gap=footer.locator(".fb-gap")
    assert gap.inner_text()==expected,footer.inner_text()
    # The sheet can scroll on its detail page. Its action and cost stay in view.
    for selector in (".fb-verdict","#wf-start",".fb-stats"):
        box=page.locator(selector).bounding_box()
        assert box and box["x"]>=0 and box["y"]>=0 and box["x"]+box["width"]<=width and box["y"]+box["height"]<=height,box
    # Exclude the glowing pseudo-element (inset -2px). Measure actual controls and text.
    assert page.locator(".fb-foot").evaluate("""n=>{
        const foot=n.getBoundingClientRect();
        const hint=n.querySelector(".fb-verdict").getBoundingClientRect();
        const start=n.querySelector("#wf-start").getBoundingClientRect();
        return hint.right<=start.left && Array.from(n.querySelectorAll("span,.fb-verdict,.fb-gap,#wf-start")).every(el=>{
            const box=el.getBoundingClientRect();
            return box.left>=foot.left-0.5 && box.right<=foot.right+0.5 &&
                (el.id==="wf-start" || el.scrollWidth<=el.clientWidth+1);
        });
    }""")

def new_sword(s):
    return max((i for i in s["items"].values() if i["itemId"].startswith("sw-forged-")),key=lambda i:i.get("forgeSeq",0))

def forge_sword(prefix="",handle=None):
    tap("#wf-start")
    bench.ready()
    record(prefix+"smelt")
    bench.play(handle)
    s=record(prefix+"sword")
    return s,new_sword(s)

def opening():
    """Rain, Bran's order, the bench, his trial, the first mark and the slip under the door."""
    page.wait_for_selector(".fb-skip",timeout=20000)
    wait(500)
    record("rain")
    tap(".fb-skip")
    bench.ready()
    start=snap()
    record("first-smelt")
    bench.smelt()
    page.reload()
    ready()
    bench.ready()
    assert bench.see()["mode"]=="hammer","the opening forge must resume where it stopped"
    bench.hammer(); bench.grind(); bench.hilt()
    record("first-sword")
    assert snap()["gold"]==start["gold"]
    tap("#fb-done")
    page.wait_for_selector("#fb-mark",timeout=30000)
    wait(500)
    if opt.route!="wander":
        tap('.fb-id-pics [data-g="1"]')
        assert page.locator('.fb-id-pics [data-g="1"]').get_attribute("aria-pressed")=="true"
    record("mark")
    tap("#fb-mark")
    page.wait_for_selector("#fb-coin",timeout=15000)
    tap("#fb-coin")
    page.wait_for_selector("#fb-keep",timeout=30000)
    record("slip")
    tap("#fb-keep")
    page.wait_for_function("()=>!document.querySelector('.fb')")
    wait(490)
    s=snap()
    sword=new_sword(s)
    assert s["licensed"] and s["smithGender"]==int(opt.route!="wander")
    assert s["gold"]==start["gold"]+15 and s["materials"]==start["materials"]
    assert sword["owner"]=="sold:bran" and sword["grip"]=="two" and sword["creatorName"]==s["smithName"]

def interrupt():
    def drag(kind, *points):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [
            {"x": round(x), "y": round(y), "id": i} for i, (x, y) in enumerate(points)
        ]})

    def rotate(w, h):
        page.set_viewport_size({"width": w, "height": h})
        wait(300)
        assert page.locator("#game-cv").evaluate("""cv => {
          const r=cv.getBoundingClientRect();
          return Math.abs(cv.width-2*r.width)<=2 && Math.abs(cv.height-2*r.height)<=2;
        }""")

    cx, cy = width/2, height*.51
    drag("touchStart", (cx, cy))
    drag("touchMove", (cx+56, cy))
    page.wait_for_function("() => __WORLD_TEST__.getSnapshot().joyVec.x > 0.9")
    wait(150)
    rotate(height, width)
    paused = record("turned")
    assert not paused["joyActive"] and paused["joyVec"] == {"x":0, "y":0}
    wait(450)
    assert paused["x"] == snap()["x"] and paused["y"] == snap()["y"]
    drag("touchEnd")
    rotate(width, height)
    wait(200)
    assert snap()["area"]=="shop" and not snap()["joyActive"]
    point(228,451)
    point(212,416)
    point(206,369)
    act("open-forge")
    start=record("iron")
    tap("#wf-start")
    bench.ready()
    tap(".fb-exit"); tap("#fb-drop")
    assert snap()["forge"]["draftState"] is None and snap()["materials"]==start["materials"]
    if not page.locator("#wf-start").count(): act("open-forge")
    tap("#wf-start")
    bench.ready(); bench.smelt()
    # A turned phone lets go of the hammer without a blow.
    before=bench.see()
    bench.at(before,90,150); page.mouse.down(); wait(350)
    rotate(height,width)
    page.mouse.up()
    record("hammer-turned")
    rotate(width,height)
    assert bench.see()["w"]==before["w"]
    bench.press(90,150,300)
    struck=bench.see()["w"]
    assert struck!=before["w"]
    tap(".fb-exit"); tap("#fb-keep-hot")
    reload()
    act("open-forge")
    bench.ready()
    assert bench.see()["w"]==struck
    bench.hammer(); bench.grind(); bench.hilt(); tap("#fb-done"); wait(400)
    tap("#wf-keep-rack")
    assert snap()["forge"]["draftState"] is None
    # A discarded forge must not be able to write its old draft on blur.
    page.evaluate("() => window.dispatchEvent(new Event('blur'))")
    reload()
    after=record("one-sword")
    assert after["forge"]["draftState"] is None
    assert len(after["items"])==len(start["items"])+1
    assert sum(after["materials"].values())==sum(start["materials"].values())-10
    assert after["gold"]==start["gold"]

def plans():
    def draft():
        return snap()["forge"]["draftState"]

    def open_plans():
        tap('[data-page="presets"]')
        assert page.locator(".fb-area").evaluate("n=>n.scrollWidth<=n.clientWidth+1")

    counter()
    tap("#cnt-take-slip")
    page.wait_for_selector(".pc button")
    wait(910)
    tap(".pc button")
    tap("#cnt-close")
    before=record("ticket")
    tap("#btn-dock-notebook")
    pin='[data-bookmark="basic_iron_sword"]'
    tap(pin)
    assert page.locator(pin).get_attribute("aria-pressed")=="true"
    record("pinned")
    reload()
    assert snap()["notebook"]["pinnedRecipeId"]=="basic_iron_sword"
    point(212,416)
    point(206,369)
    act("open-forge")
    tap('[data-page="craft"]')
    tap('[data-wh="wood"]')
    tap('#wf-keep-ridge')
    tap('[data-page="mix"]')
    tap('.fb-tools button:nth-child(2)')
    tap('[data-slot-lock="9"]')
    initial=draft()
    assert initial["lockedSlotIndices"]==[9] and initial["slots"].count("steel")==2
    open_plans()
    record("plans")
    ids=page.locator("[data-plan]").evaluate_all("buttons=>buttons.map(b=>b.dataset.plan)")
    assert ids[:2]==["basic_iron_sword","standard_steel_sword"],ids
    iron='[data-plan="basic_iron_sword"]'
    steel='[data-plan="standard_steel_sword"]'
    assert "书签" in page.locator(iron).inner_text() and "配比不符" in page.locator(iron).inner_text()
    assert "本单推荐" in page.locator(steel).inner_text() and "配比符合订单" in page.locator(steel).inner_text()
    assert page.locator(steel+' .plan-slots i').count()==10
    assert page.locator(steel+' .plan-action').inner_text()=='已配'
    assert page.locator(iron+' .plan-action').inner_text()=='试配'
    tap(iron)
    assert page.locator('#wf-start').is_disabled()
    record("conflict")
    tap('#wf-lock-cancel')
    assert draft()==initial
    open_plans()
    tap(iron)
    tap('#wf-lock-keep')
    assert draft()["slots"].count("steel")==1 and draft()["lockedSlotIndices"]==[9]
    tap('#wf-undo-slot')
    assert draft()==initial
    open_plans()
    tap(iron)
    tap('#wf-lock-override')
    assert draft()["slots"]==["iron"]*10 and not draft()["lockedSlotIndices"]
    for key in ("profileId","handleChoice","guardFold","keepRidge"):
        assert draft()[key]==initial[key]
    tap('#wf-undo-slot')
    assert draft()==initial
    open_plans()
    tap('[data-wb="heavy"]')
    if page.locator('#wf-lock-override').count():
        tap('#wf-lock-override')
    tap('[data-page="mix"]')
    assert draft()["profileId"]=="armorPiercer"
    tap('#wf-undo-slot')
    assert draft()==initial
    tap('[data-page="craft"]')
    tap('[data-wh="leather"]')
    tap('[data-page="mix"]')
    assert draft()["handleChoice"]=="leather"
    tap('#wf-undo-slot')
    assert draft()==initial
    open_plans()
    tap(steel)
    assert page.locator('.fb-mix').is_visible()
    after=record("applied")
    for key in ("ledger","items","materials","gold","receipts"):
        assert after[key]==before[key],key
    assert draft()==initial
    tap("#wf-close")
    tap("#btn-dock-notebook")
    tap(pin)
    tap("#nb-close")
    reload()
    assert snap()["notebook"]["pinnedRecipeId"] is None
    assert draft()==initial

def first():
    point(212,416)
    point(206,369)
    act("open-forge")
    before=record("starter")
    assert page.locator(".fb-tabs").is_visible()
    tap('[data-page="presets"]')
    tap('[data-wb="iron"]')
    tap('[data-page="mix"]')
    result,sword=forge_sword()
    assert sword["formed"] and 8<sword["weight"]<=10
    assert result["materials"]["iron"]==before["materials"]["iron"]-10
    assert result["gold"]==before["gold"] and len(result["items"])==len(before["items"])+1
    assert not page.locator("[data-reel-g]").first.is_visible()
    tap("#wf-compare summary")
    tap('[data-reel-g="3"]')
    assert "外观预览" in page.locator("#wf-reel-caption").inner_text()
    tap("#wf-compare summary")
    assert "制造品级" in page.locator("#wf-reel-caption").inner_text()
    assert snap()["items"][sword["itemId"]]==sword
    tap("#wf-keep-rack")
    reload()
    assert snap()["items"][sword["itemId"]]==sword
    assert not page.locator(".opening-guide").count()

def trade():
    counter()
    tab='[data-slip-tab="smallGuildBatch"]'
    if opt.route=="story":
        assert page.locator("#cnt-take-slip").get_attribute("data-take-slip")=="smallGuildBatch"
    if opt.route in ("consign","equip"):
        assert page.locator("#cnt-take-slip").get_attribute("data-take-slip")=="whiteFeather"
    else:
        tap(tab)
    record("slip")
    tap("#cnt-take-slip")
    if opt.route in ("consign","equip"):
        page.wait_for_selector(".pc button")
        wait(910)
        record("lea")
        tap(".pc button")
    tap("#cnt-close")
    point(212,416)
    point(206,369)
    act("open-forge")
    before=record("materials")
    assert not page.locator(".opening-guide").count()
    assert page.locator(".fb-area").evaluate("el=>el.scrollHeight<=el.clientHeight+1")
    assert "铁砧" in page.locator("#hud-sub").inner_text()
    assert not page.locator(".pc-note:visible").count()
    mismatch=opt.route in ("equip","consign")
    steel=0 if mismatch else (opt.steel or 2)
    if mismatch:
        assert "+12 金" in page.locator('[data-wh="leather"]').text_content()
        assert "小费" not in page.locator('[data-wh="wood"]').text_content()
    else:
        assert "+10 金" in page.locator('[data-wh="wood"]').text_content()
        assert "小费" not in page.locator('[data-wh="leather"]').text_content()
        read_quote("高出料值 14 金")
    if opt.route=="tip":
        for _ in range(abs(steel-2)):
            tap('[data-mat-sub="steel"]' if steel<2 else '[data-mat-add="steel"]')
        if opt.steel is not None:
            assert int(page.locator("[data-prev-cost]").get_attribute("data-prev-cost"))==60+12*steel
            read_quote("低于料值 10 金" if steel==4 else f"高出料值 {38-12*steel} 金")
            record("custom-billet")
        tap('[data-page="craft"]')
        tap('[data-wh="wood"]')
        record("wood")
        assert "108" in page.locator(".fb-verdict").inner_text()
        read_quote("刚好抵料值" if steel==4 else f"高出料值 {48-12*steel} 金")
        tap('[data-page="info"]')
        assert "选用木柄（小费 +10 金）" in page.locator("[data-pref-verdict]").inner_text()
        record("order-detail")
        tap('[data-page="craft"]')
    if opt.route in ("equip","consign"):
        tap('[data-page="presets"]')
        tap('[data-wb="iron"]')
        tap('[data-page="mix"]')
        record("misfit")
        assert "钢当量不足 · 需 ≥ 2" in page.locator(".fb-verdict.fb-bad").inner_text()
        assert page.locator("[data-order-gap],.fb-gap").count()==0
    assert snap()["materials"]==before["materials"]
    s,sw=forge_sword()
    sid=sw["itemId"]
    if mismatch:
        assert page.locator("[data-finished-gap]").count()==0
    else:
        assert int(page.locator("[data-finished-gap]").get_attribute("data-finished-gap"))==(108 if opt.route=="tip" else 98)-sw["materialCost"]
    assert s["materials"]["iron"]==before["materials"]["iron"]-(10-steel)
    assert s["materials"]["steel"]==before["materials"]["steel"]-steel
    if opt.steel is not None:
        assert sw["pureSteel"]==steel and 8+steel<sw["weight"]<=10+steel and sw["materialCost"]==60+12*steel
        assert sw["handle"]=="wood" and sw["formed"]
        print("production",json.dumps({k:sw[k] for k in ("materialCounts","materialCost","handle","weight","grade","sharpness","toughness")}),flush=True)
    if mismatch:
        assert sw["formed"] and 8<sw["weight"]<=10
        if opt.route=="equip":
            tap("#wf-equip-self")
            owner="equipped:smith"
            income=0
        else:
            tap("#wf-consign-guild")
            record("second-thoughts")
            tap("#wf-cancel-consign")
            assert snap()["gold"]==s["gold"] and snap()["items"][sid]["owner"]=="warehouse"
            tap("#wf-consign-guild")
            import re
            income=int(re.search(r"\d+",page.locator("#wf-confirm-consign").inner_text()).group())
            tap("#wf-confirm-consign")
            owner="consigned:guild"
        reload()
        paid=record("kept")
        assert paid["items"][sid]["owner"]==owner and paid["gold"]==s["gold"]+income
        assert len(paid["ledger"])==len(s["ledger"])+int(income>0)
        assert paid["materials"]==s["materials"] and paid["decor"]["rack"]=="empty"
        assert paid["forge"]["orderStates"]==before["forge"]["orderStates"]
        assert paid["forge"]["activeOrderSlip"]==before["forge"]["activeOrderSlip"]
        if opt.route=="equip": assert paid["equippedWeaponId"]==sid
        print("destination",sid,owner,"income",income,"stock",paid["materials"]["iron"],paid["materials"]["steel"])
        return
    tap("#wf-keep-rack")
    assert "剑已合格" in page.locator("#hud-sub").inner_text()
    point(218,420)
    counter()
    assert page.locator("[data-pick-item].on").get_attribute("data-pick-item")==sid
    tap(tab)
    assert page.locator("[data-pick-item].on").get_attribute("data-pick-item")==sid
    tap("#cnt-open-confirm")
    record("confirm")
    tap("#cnt-do-deliver")
    wait(500)
    assert record("receipt")["expressions"]["smith"]=="smile"
    tap("#cnt-close")
    reload()
    paid=record("paid")
    assert not paid["expressions"]
    rack=paid["roomDisplays"]["byKey"]["lamp-backroom/rack"]
    assert rack["itemId"]==sid and rack["ledgerId"] and rack["receiptNo"]
    assert paid["decor"]["rack"]=="delivered" and paid["gold"]>s["gold"]
    assert paid["gold"]==s["gold"]+(108 if opt.route=="tip" else 98)
    assert paid["materials"]==s["materials"]
    if opt.steel is not None:
        assert len(paid["ledger"])==len(s["ledger"])+1
        print("settlement",json.dumps(dict(stockBefore=before["materials"],stockAfter=paid["materials"],
            cashBefore=s["gold"],cashAfter=paid["gold"],entry=paid["ledger"][-1]),ensure_ascii=False),flush=True)
    print("receipt",sid,rack["receiptNo"],rack["ledgerId"],flush=True)
    tap("#btn-dock-notebook")
    record("recipes")
    assert page.locator('#overlay-layer [style*="repeat(10"] > i').count()>=10
    tap("#nb-close")
    if opt.followup: followup(paid)
    return sid,paid["gold"]

def followup(first):
    # Use the same shop and real inventory. No store edits or stock injection.
    tab='[data-slip-tab="smallGuildDeposit"]'
    invite='[data-slip-tab="bigGuildCoop"]'
    assert first["social"]["smallGuild"]["depositUnlocked"]
    counter()
    assert not page.locator(invite).count()
    tap(tab)
    for action,delta in [("take",35),("refund",0),("take",35)]:
        tap("#cnt-sg-"+action+"-deposit")
        assert snap()["gold"]==first["gold"]+delta
    held=record("renewed")
    dep=held["social"]["smallGuild"]["depositActive"]
    assert dep["status"]=="held" and dep["amount"]==35
    tap("#cnt-close")
    reload()
    point(212,416)
    point(206,369)
    act("open-forge")
    tap('[data-page="presets"]')
    tap('[data-wb="light"]')
    tap('[data-page="craft"]')
    tap('[data-wh="leather"]')
    assert "+14 金" in page.locator('[data-wh="leather"]').inner_text()
    read_quote("高出料值 60 金")
    tap('[data-page="info"]')
    record("balance")
    assert "交件收余款 109 金" in page.locator('[data-deposit-balance="109"]').inner_text()
    assert snap()["materials"]==first["materials"]
    s,sw=forge_sword("second-")
    sid=sw["itemId"]
    assert sw["materialCost"]==84 and sw["handle"]=="leather"
    assert s["materials"]["iron"]==first["materials"]["iron"]-8
    assert s["materials"]["steel"]==first["materials"]["steel"]-2
    assert "余款 109 金" in page.locator("[data-finished-gap]").inner_text()
    tap("#wf-keep-rack")
    assert "剑已合格" in page.locator("#hud-sub").inner_text()
    point(218,420)
    counter()
    assert page.locator("[data-pick-item].on").get_attribute("data-pick-item")==sid
    tap(tab)
    assert page.locator("[data-pick-item].on").get_attribute("data-pick-item")==sid
    tap("#cnt-open-confirm")
    assert "+109 金" in page.locator("#cnt-do-deliver").inner_text()
    tap("#cnt-do-deliver")
    record("remainder")
    tap("#cnt-close")
    reload()
    paid=record("second-paid")
    assert paid["gold"]==first["gold"]+144 and paid["materials"]==s["materials"]
    assert [x["delta"] for x in paid["ledger"][len(first["ledger"]):]]==[35,-35,35,109]
    receipt=next(r for r in paid["receipts"] if r["itemId"]==sid)
    assert receipt["depositLedgerId"]==dep["ledgerId"] and receipt["grossTotal"]==144 and receipt["paidGold"]==109
    assert paid["social"]["smallGuild"]["bigGuildInvited"]
    assert paid["roomDisplays"]["byKey"]["lamp-backroom/rack"]["itemId"]==first["roomDisplays"]["byKey"]["lamp-backroom/rack"]["itemId"]
    print("followup",json.dumps(receipt,ensure_ascii=False),flush=True)
    counter()
    tap(invite)
    record("invitation")
    assert page.locator("#cnt-bg-decline").is_visible()
    tap("#cnt-bg-decline")
    assert snap()["social"]["smallGuild"]["bigGuildCoopDeclined"] and snap()["gold"]==paid["gold"]

def story():
    exit_shop()
    walk([955,337],"lion")
    act("hall-enter")
    walk("greven","greven")
    act("interact-royal-steps")
    assert page.locator(".slip-face").is_visible()
    record("choice")
    tap("#ch1-greven-firm")
    reload()
    assert walk("register","register")["decor"]["register"]=="pencilled"
    act("hall-look")
    assert record("record")["closeup"]=="register"
    page.keyboard.press("e")
    walk("out","plaza")
    walk([1194,426],"nora")
    act("interact-royal-gutter-nora")
    wait(550)
    record("nora-sketch")
    tap("#ch1-nora-accept")
    walk([1838,191],"bakery")
    act("hall-enter")
    walk("maeve","maeve")
    act("interact-maeve-bakery")
    record("trial")
    tap("#ch1-maeve-accept")
    wait(430)
    record("pledge")
    reload()
    act("interact-maeve-bakery")
    assert page.locator(".slip-pledge").is_visible()
    assert not page.locator("#ch1-maeve-defer,#ch1-maeve-accept").count()
    tap("#ov-dismiss")
    assert walk("rack","rack")["decor"]["rack"]=="empty"
    act("hall-look")
    assert record("empty")["closeup"]=="rack"
    page.keyboard.press("e")
    walk("out","canal")
    walk([160,370],"home")
    act("enter-shop")
    sid,gold=trade()
    point(216,474)
    exit_shop()
    visit_both(sid,gold,first="rack")
    tap("#btn-dock-notebook")
    tap('[data-nb-tab="journal"]')
    note=page.locator("#nb-returned-slip")
    assert "艾琳" in note.inner_text() and note.locator(".slip-map,.slip-pledge,.slip-face").count()==3
    record("paper")
    tap("#nb-done")
    walk([955,337],"back-to-lion")
    act("hall-enter")
    walk("greven","greven-return")
    act("talk-greven")
    assert "艾琳" in page.locator("#greven-work-memory").inner_text()
    assert "一个月用多少钢" in page.locator("#overlay-layer").inner_text()
    assert record("chair")["gold"]==gold
    tap("#ov-dismiss")
    walk("out","outside-again")
    walk([160,370],"return-with-receipt")
    act("enter-shop")
    tap("#btn-dock-notebook")
    tap('[data-nb-tab="neighbors"]')
    def choose(key):
        tap('[data-visit="'+key+'"]')
        assert not page.locator(".visit-warning").count()
    choose("open")
    wanted="evt-eileen-patrol-check"
    # Clear other messages as they come up. No forged receipts or test save.
    for _ in range(4):
        if page.locator('[data-visit="'+wanted+'"]').count(): break
        for key in page.locator(".visit-entry").evaluate_all("bs=>bs.map(b=>b.dataset.visit)"):
            choose(key)
            accept=page.locator("#shop-notes .btn-teal")
            if accept.count():
                accept.last.tap()
                choose("settle")
            choose("back")
        choose("close")
        choose("confirm")
        choose("open")
    choose(wanted)
    choose("verify_and_log_feel")
    choose("settle")
    final=record("patrol-note")
    assert final["notebook"]["shopJournal"]["events"][wanted]["status"]=="settled"
    assert final["gold"]==gold and final["cityLife"]["eileenSwordSeenItemId"]==sid
    tap("#nb-close")
    reload()
    assert snap()["notebook"]["shopJournal"]["events"][wanted]["status"]=="settled"

def meet_eileen(delivered, expression):
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().nearby?.action==='talk-eileen'", timeout=45000)
    page.keyboard.press("e")
    page.wait_for_selector("#eileen-sword-name" if delivered else "#eileen-ordinary-speech")
    face=page.locator('.dialogue-portrait[data-actor="eileen"]')
    assert face.get_attribute("data-expression")==expression
    assert face.evaluate("""async img => {
        await img.decode();
        const r = img.getBoundingClientRect();
        const title = img.nextElementSibling.getBoundingClientRect();
        return img.naturalWidth === 128 && img.naturalHeight === 128 &&
            r.left >= 0 && r.top >= 0 && r.right <= title.left && r.bottom <= innerHeight;
    }""")

def neighbors():
    def book():
        tap("#btn-dock-notebook")
        tap('[data-nb-tab="neighbors"]')
        assert page.locator("#shop-notes").is_visible()
        assert page.evaluate("()=>document.documentElement.scrollWidth<=innerWidth")
    def visit(action):
        tap('[data-visit="'+action+'"]')
        assert not page.locator(".visit-warning").count()
    def journal():
        return snap()["notebook"]["shopJournal"]
    start=snap()
    hook="evt-barkeep-kettle-hook"
    bread="evt-baker-quiet-bread"
    book()
    visit("open")
    record("today")
    assert not page.locator('[data-visit="evt-eileen-patrol-check"]').count()
    assert not page.locator('[data-visit="evt-maeve-tag-ledger"]').count()
    visit(hook)
    record("choice")
    visit("repair_with_iron")
    assert start["materials"]==snap()["materials"]
    visit("settle")
    record("reply")
    assert journal()["events"][hook]["status"]=="settled"
    remaining=start["materials"]["iron"]-1
    assert snap()["materials"]["iron"]==remaining
    visit("back")
    visit(bread)
    visit("accept_custody")
    visit("back")
    visit("close")
    record("closing")
    visit("back")
    tap("#nb-close")
    reload()
    assert journal()["dayNumber"]==1 and journal()["phase"]=="open"
    book()
    visit("close")
    visit("confirm")
    assert journal()["dayNumber"]==2 and journal()["phase"]=="closed"
    tap("#nb-close")
    reload()
    book()
    visit("open")
    record("tomorrow")
    assert journal()["dayNumber"]==2 and journal()["events"][bread]["status"]=="accepted"
    visit(bread)
    visit("settle")
    visit("back")
    visit(hook)
    assert not page.locator('[data-visit="settle"]').count()
    tap("#nb-close")
    reload()
    assert snap()["gold"]==start["gold"] and snap()["materials"]["iron"]==remaining
    assert len(journal()["settlements"])==2
    record("carried")

def portrait():
    gold=snap()["gold"]
    exit_shop()
    walk([828,556],"south")
    meet_eileen(False, "calm")
    s=record("ordinary")
    assert s["gold"]==gold and not s["cityLife"].get("eileenSwordSeenItemId")
    assert not page.locator("#eileen-sword-name").count()
    assert not any(m["id"]=="mem-eileen-patrol-visit" for m in s["notebook"]["memories"])
    tap("#ov-close")

def visit_both(sid,gold,first):
    def inspect_rack():
        walk([1838,191],"revisit")
        act("hall-enter")
        walk("rack","full")
        act("hall-look")
        final=record("delivered")
        assert final["closeup"]=="rack" and final["gold"]==gold
        assert final["roomDisplays"]["byKey"]["lamp-backroom/rack"]["itemId"]==sid
        assert final["cityLife"]["rackCheckedItemId"]==sid
        page.keyboard.press("e")
        walk("out","revisit-out")

    def see_eileen():
        walk([828,556],"south")
        meet_eileen(True, "smile")
        assert "又见面了" not in page.locator("#eileen-sword-speech").inner_text()
        s=record("eileen")
        assert s["cityLife"]["eileenSwordSeenItemId"]==sid
        assert any(v["actor"]=="eileen" and v["itemId"]==sid for v in s["renderedWeapons"])
        assert s["gold"]==gold
        tap("#ov-close")

        meet_eileen(True, "calm")
        assert "又见面了" in page.locator("#eileen-sword-speech").inner_text()
        again=record("eileen-return")
        assert again["gold"]==gold and again["cityLife"]["eileenSwordSeenItemId"]==sid
        tap("#ov-close")

    if first=="rack":
        inspect_rack()
        see_eileen()
    else:
        see_eileen()
        inspect_rack()
    reload()
    s=record("verified")
    assert s["cityLifeSummary"]["crossVerified"]
    assert s["cityLife"]["rackCheckedReceiptNo"]==s["cityLife"]["eileenSwordSeenReceiptNo"]
    assert len([m for m in s["notebook"]["memories"] if m["id"]=="mem-eileen-patrol-visit"])==1
    assert s["gold"]==gold

def wander():
    exit_shop()
    walk([1838,191],"discovered")
    act("hall-enter")
    s=walk("maeve","maeve")
    assert not s["chapter1"]["grevenAsked"] and not s["chapter1"]["noraDrawnMap"]
    act("interact-maeve-bakery")
    tap("#ch1-maeve-defer")
    reload()
    s=record("deferred")
    assert s["chapter1"]["maeveDecision"]=="deferred" and not s["social"]["smallGuild"]["smallOrderDone"]
    assert s["decor"]=={"register":"plain","rack":"empty"}
    act("interact-maeve-bakery")
    tap("#ch1-maeve-accept")
    walk("out","back-lane")
    walk([160,370],"home")
    act("enter-shop")
    sid,gold=trade()
    point(216,474)
    exit_shop()
    visit_both(sid,gold,first="guard")
    # An unlisted shop with a real first delivery must not be treated as a veteran.
    walk([955,337],"late-lion")
    act("hall-enter")
    walk("greven","late-greven")
    act("interact-royal-steps")
    late=record("earned-introduction")
    assert not late["chapter1"].get("skippedForVeteran") and not late["chapter1"]["grevenAsked"]
    assert page.locator("#ch1-greven-work-memory").is_visible()
    assert not page.locator("#ch1-greven-firm,#ch1-veteran-speech").count()
    assert "艾琳" in page.locator("#ch1-greven-work-memory").inner_text()
    assert late["gold"]==gold and late["decor"]["register"]=="plain"
    tap("#ov-dismiss")
    walk("out","late-outside")
    tap("#btn-dock-notebook")
    tap('[data-nb-tab="journal"]')
    record("journal")
    assert page.locator("#nb-done").bounding_box()["y"]<height
    tap("#nb-done")
    market(True)

def savedata():
    # Only in an ephemeral, isolated browser context. Never import another user's data.
    keys=["gemini_world_v1","forge-squad-v1","forge_world_v01"]
    old=["keep world", "keep squad"]
    for i,raw in enumerate(["{broken",json.dumps({"version":999,"schemaVersion":999})]):
        page.evaluate("values=>values.forEach(([k,v])=>localStorage.setItem(k,v))",list(zip(keys,old+[raw])))
        page.reload()
        ready()
        assert not snap()["canSave"]
        page.wait_for_selector(".fb-skip")
        assert page.evaluate("keys=>keys.map(k=>localStorage.getItem(k))",keys)==old+[raw]
        record("temp-"+str(i))
    page.evaluate("()=>localStorage.removeItem('forge_world_v01')")
    page.reload()
    ready()
    opening()
    reload()
    assert page.evaluate("keys=>keys.map(k=>localStorage.getItem(k))",keys[:2])==old
    assert snap()["canSave"] and snap()["licensed"]

def field(escort=False):
    exit_shop()
    if escort:
        walk([206,382],"invite")
        act("talk-bran")
        tap("#btn-bran-follow")
        if snap()["modalOpen"]: tap("#ov-close")
        assert snap()["bran"]["following"]
    walk([430,313],"gate")
    act("go-north")
    assert record("field")["area"]=="overworld"
    reload()
    if escort:
        s=record("companions")
        b=s["bran"]
        assert b["following"] and (s["x"]-b["x"])**2+(s["y"]-b["y"])**2<95**2, b
    point(1100,2900,22)
    point(1100,3010,17)
    page.keyboard.down("ArrowDown")
    page.wait_for_function("()=>__WORLD_TEST__.getSnapshot().area==='capital'")
    page.keyboard.up("ArrowDown")
    wait(600)
    reload()
    walk([160,370],"home")
    act("enter-shop")
    assert record("returned")["area"]=="shop"

try:
    page.goto(opt.url)
    ready()
    opening()
    record("shop")
    cue=page.locator(".opening-guide")
    assert cue.is_visible() and "按住地面" in cue.inner_text()
    assert "金狮公会" in page.locator("#hud-sub").inner_text()
    assert cue.evaluate("el=>getComputedStyle(el).pointerEvents==='none' && el.getBoundingClientRect().bottom<=document.querySelector('.bottom-dock').getBoundingClientRect().top")
    if opt.route in ("trade","escort","tip"):
        if opt.route=="escort":
            point(212,474)
            field(True)
        else: trade()
    elif opt.route in ("consign","equip"): trade()
    elif opt.route=="first": first()
    elif opt.route=="interrupt": interrupt()
    elif opt.route=="plans": plans()
    elif opt.route=="touch": touch_story()
    elif opt.route=="neighbors": neighbors()
    elif opt.route=="portrait": portrait()
    elif opt.route=="story": story()
    elif opt.route=="market": market()
    elif opt.route=="field": field()
    elif opt.route=="wander": wander()
    elif opt.route=="saves": savedata()
    else: raise ValueError(opt.route)
    assert not errors,errors
    if opt.standalone:
        assert requests
        print("standalone document loads",len(requests))
    print("PASS",opt.route,opt.size)
except Exception:
    print(errors,flush=True)
    try:
        page.screenshot(path=out/"failure.png",scale="css")
        print(page.locator("#overlay-layer button:visible").evaluate_all("els=>els.map(e=>e.id)"))
        if page.evaluate("()=>!!window.__WORLD_TEST__"): print(snap()["nearby"])
    except Exception as diagnostic:
        print("Unable to capture failure",diagnostic)
    raise
finally:
    browser.close()
    pw.stop()
