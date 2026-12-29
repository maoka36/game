#!/usr/bin/env python3
"""Browser anvil preview vs finished delivery for 6 iron + 4 steel heavyBreaker.

Uses the real forge overlay and capital bench. Does not change formal game code.
  python3 docs/collab/p1/forge-audit/e/preview-ui.py http://127.0.0.1:5180
"""
from __future__ import annotations

import json
import math
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
CHROME = shutil.which("google-chrome") or shutil.which("chromium")
CX, BY = 90, 196
READ = """() => {
  const el = [...document.querySelectorAll('.fb')].find(e => e.bench);
  if (!el) return null;
  const b = el.bench, st = b.stage, c = b.craft, cv = el.querySelector('.fb-cv');
  const r = cv.getBoundingClientRect();
  return {
    mode: b.mode, origin: b.origin, W: st.W, H: st.H,
    cv: { x: r.x, y: r.y, w: r.width, h: r.height },
    disp: b.disp && { w: [...b.disp.w], len: b.disp.len, heat: b.disp.heat },
    blobs: (b.blobs || []).map(o => [o.x, o.y, o.r, o.gray]),
    fit: b.K && b.K.st, part: c.part, off: c.off && [...c.off],
    edgeL: b.G && b.G.o && b.G.o.L,
    craft: JSON.parse(JSON.stringify(c)),
  };
}"""


def see(page):
    return page.evaluate(READ)


def bench_to_client(s, x, y):
    ox, oy = s["origin"]
    cv = s["cv"]
    return cv["x"] + (x + ox) * cv["w"] / s["W"], cv["y"] + (y + oy) * cv["h"] / s["H"]


def preview_state(page):
    return page.evaluate(
        """() => {
          const v = document.querySelector('[data-hard-verdict]');
          const w = document.querySelector('[data-prev-weight]');
          const gap = document.querySelector('[data-order-gap]');
          return {
            verdict: v && v.getAttribute('data-hard-verdict'),
            verdictText: v && v.innerText,
            weight: w && Number(w.getAttribute('data-prev-weight')),
            weightText: w && w.textContent,
            quoteGap: gap && gap.getAttribute('data-order-gap'),
            steel4: !!document.querySelector('[data-wb="steel4"]'),
            profile: document.querySelector('[data-prof].btn-teal')?.getAttribute('data-prof') || null,
            handle: document.querySelector('[data-wh].btn-teal')?.getAttribute('data-wh') || null,
          };
        }"""
    )


def result_state(page):
    return page.evaluate(
        """() => {
          const box = document.querySelector('.wf-result');
          if (!box) return null;
          const text = box.innerText;
          const item = window.__E_ITEM || null;
          return { text, item };
        }"""
    )


def skim_one_gray(page):
    for _ in range(24):
        s = see(page)
        if not s:
            raise RuntimeError("bench missing during smelt")
        gray = next((b for b in s["blobs"] if b[3]), None)
        if gray:
            bx, by = gray[0], gray[1]
            a = math.atan2(by - 102, bx - 90)
            c, n = math.cos(a), math.sin(a)
            x0, y0 = bench_to_client(s, bx - c * 8, by - n * 8)
            x1, y1 = bench_to_client(s, 90 + c * 84, 102 + n * 84)
            page.mouse.move(x0, y0)
            page.mouse.down()
            page.mouse.move(x1, y1, steps=8)
            page.mouse.up()
            page.wait_for_timeout(120)
            after = see(page)
            return {"loss": after["craft"]["loss"], "gray": after["craft"]["gray"], "took": after["craft"]["took"]}
        if 0 in (s["craft"].get("deep") or []) or any(b[3] for b in s["blobs"]):
            x, y = bench_to_client(s, 90, 232)
            page.mouse.move(x, y)
            page.mouse.down()
            page.wait_for_timeout(420)
            page.mouse.up()
            page.wait_for_timeout(80)
            continue
        # blow once to bring deep slag up
        x, y = bench_to_client(s, 90, 232)
        page.mouse.move(x, y)
        page.mouse.down()
        page.wait_for_timeout(420)
        page.mouse.up()
        page.wait_for_timeout(80)
    raise RuntimeError("no gray slag reached the surface")


def play_hammer(page):
    for _ in range(50):
        s = see(page)
        goal = (15, 14, 9) if s["craft"]["form"] == "broad" else (10, 12.5, 6)
        d = [v - g for v, g in zip(s["craft"]["w"], goal)]
        if 100 - 2.9 * sum(abs(v) for v in d) >= 88:
            break
        if s["craft"]["heat"] < 0.24 and page.locator("#fb-reheat").is_enabled():
            page.locator("#fb-reheat").click()
            page.wait_for_timeout(120)
            continue
        if s["craft"]["spots"]:
            sp = s["craft"]["spots"][0]
            x, y = bench_to_client(s, 90, BY - sp["t"] * s["disp"]["len"])
            page.mouse.click(x, y)
            page.wait_for_timeout(80)
            continue
        if max(d) <= 0.2:
            break
        i = d.index(max(d))
        x, y = bench_to_client(s, 90, BY - (0.14, 0.5, 0.86)[i] * s["disp"]["len"])
        page.mouse.move(x, y)
        page.mouse.down()
        page.wait_for_timeout(300 if max(d) > 4 else 40)
        page.mouse.up()
        page.wait_for_timeout(80)
    for _ in range(8):
        s = see(page)
        if s["craft"]["heat"] <= 0.86:
            break
        x, y = bench_to_client(s, 90, BY - 0.86 * s["disp"]["len"])
        page.mouse.click(x, y)
        page.wait_for_timeout(80)
    s = see(page)
    x0, y0 = bench_to_client(s, 90, 130)
    x1, y1 = bench_to_client(s, 90, 186)
    page.mouse.move(x0, y0)
    page.mouse.down()
    page.mouse.move(x1, y1, steps=8)
    page.mouse.up()
    page.wait_for_timeout(200)
    s = see(page)
    if s and s["mode"] == "hammer":
        x0, y0 = bench_to_client(s, 90, 130)
        x1, y1 = bench_to_client(s, 90, 186)
        page.mouse.move(x0, y0)
        page.mouse.down()
        page.mouse.move(x1, y1, steps=8)
        page.mouse.up()
    page.wait_for_function(
        "() => { const el=[...document.querySelectorAll('.fb')].find(e=>e.bench); return el && el.bench.mode==='grind'; }",
        timeout=20000,
    )


def play_grind(page):
    s = see(page)
    L = s["edgeL"] or 160
    x0, y0 = bench_to_client(s, 108, 194)
    x1, y1 = bench_to_client(s, 108, 197 - L)
    page.mouse.move(x0, y0)
    page.mouse.down()
    page.mouse.move(x1, y1, steps=40)
    page.mouse.up()
    page.wait_for_timeout(200)
    page.locator("#fb-ground").click()
    page.wait_for_function(
        "() => { const el=[...document.querySelectorAll('.fb')].find(e=>e.bench); return el && el.bench.mode==='fit'; }",
        timeout=15000,
    )


def play_hilt(page):
    for _ in range(20):
        s = see(page)
        if s["fit"] == "ask":
            page.locator("#fb-leather").click()
            page.wait_for_timeout(120)
            continue
        if s["fit"] == "rivet":
            break
        if s["fit"] == "crook":
            side = 1 if (s["off"][s["part"]] or 1) > 0 else -1
            x, y = bench_to_client(s, 90 + side * 20, 120)
            page.mouse.click(x, y)
            page.wait_for_timeout(80)
            continue
        if s["fit"] != "swing":
            page.wait_for_timeout(180)
            continue
        page.evaluate(
            """() => new Promise(r => {
              const b = [...document.querySelectorAll('.fb')].find(e => e.bench).bench;
              const f = () => Math.abs(b.K.x) < 4 && b.K.age > 14 ? r() : requestAnimationFrame(f);
              f();
            })"""
        )
        s = see(page)
        x, y = bench_to_client(s, 90, 120)
        page.mouse.click(x, y)
        page.wait_for_timeout(360)
    s = see(page)
    x, y = bench_to_client(s, 90, 60)
    page.mouse.click(x, y)
    page.wait_for_selector("#fb-done", timeout=20000)


def main():
    base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5180").rstrip("/")
    out = {"url": base, "case": "6iron+4steel heavyBreaker two-hand leather"}
    shots = HERE / "preview-ui"
    shots.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, headless=True)
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.goto(base + "/docs/collab/gemini/world/src/state.js", wait_until="domcontentloaded")
        page.set_content(
            """<!doctype html><html><head>
            <link rel="stylesheet" href="/docs/collab/gemini/world/world.css">
            <link rel="stylesheet" href="/capital/forge/forge.css">
            </head><body>
            <div id="world-app"><div id="overlay-layer" class="overlay-layer"></div></div>
            </body></html>"""
        )
        page.evaluate(
            """async () => {
              const load = name => import(new URL(name, location.origin + '/docs/collab/gemini/world/src/').href);
              const { loadWorldState, mutateWorld, getWorldState } = await load('state.js');
              const { ORDER_SLIPS } = await load('forge-data.js');
              const { mountWorldForgeOverlay } = await load('forge-overlay.js');
              const { openBench } = await import('/capital/forge/index.js');
              localStorage.clear();
              loadWorldState();
              mutateWorld(s => {
                s.forge.activeOrderSlip = ORDER_SLIPS.heavyBreaker;
                s.forge.firstIronDone = true;
                s.warehouseMaterials.steel = 40;
                s.warehouseMaterials.iron = 40;
                s.materials.steel = 40;
                s.materials.iron = 40;
              });
              mountWorldForgeOverlay(document.getElementById('overlay-layer'), { openBench });
              window.__E_STATE = getWorldState;
            }"""
        )
        page.wait_for_selector("[data-hard-verdict]", timeout=15000)
        page.locator('[data-wb="steel4"]').click()
        page.locator('[data-prof="armorPiercer"]').click()
        page.locator('[data-wh="leather"]').click()
        preview = preview_state(page)
        page.screenshot(path=str(shots / "preview-6iron-4steel.png"), full_page=True)
        out["preview"] = preview

        page.locator("#wf-start").click()
        page.wait_for_function("() => [...document.querySelectorAll('.fb')].some(e => e.bench)", timeout=20000)
        page.wait_for_timeout(300)
        skim = skim_one_gray(page)
        live_after_skim = see(page)
        out["skim"] = skim
        out["weightAfterSkim"] = round(live_after_skim["craft"]["base"] - live_after_skim["craft"]["loss"], 2)
        page.screenshot(path=str(shots / "after-gray-skim.png"), full_page=True)

        page.locator("#fb-pour").click()
        page.wait_for_function(
            "() => { const el=[...document.querySelectorAll('.fb')].find(e=>e.bench); return el && el.bench.mode==='hammer'; }",
            timeout=15000,
        )
        play_hammer(page)
        play_grind(page)
        play_hilt(page)
        page.locator("#fb-done").click()
        page.wait_for_selector(".wf-result", timeout=20000)
        page.evaluate(
            """() => {
              const s = window.__E_STATE();
              const id = Object.keys(s.items).find(k => k.startsWith('sw-forged-'));
              window.__E_ITEM = id ? s.items[id] : null;
            }"""
        )
        result = result_state(page)
        page.screenshot(path=str(shots / "finished-delivery.png"), full_page=True)
        item = result["item"] if result else None
        out["finished"] = {
            "textHasTooLight": bool(result and "太轻拒收" in result["text"]),
            "textHasOk": bool(result and "达标可交付" in result["text"]),
            "snippet": None if not result else result["text"][:800],
            "item": None if not item else {
                "weight": item.get("weight"),
                "grip": item.get("grip"),
                "handle": item.get("handle"),
                "pureSteel": item.get("pureSteel"),
                "counts": item.get("materialCounts"),
            },
        }
        preview_ok = preview.get("verdict") == "ok" and preview.get("weight") == 14
        finished_too_light = bool(item and item.get("weight") < 14 and out["finished"]["textHasTooLight"])
        out["previewMismatchEvidencedInUi"] = bool(preview_ok and finished_too_light)
        out["previewOkAt14"] = preview_ok
        browser.close()

    (HERE / "preview-ui-result.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
    print(json.dumps({
        "preview": out["preview"],
        "skim": out["skim"],
        "weightAfterSkim": out["weightAfterSkim"],
        "finishedItem": out["finished"]["item"],
        "textHasTooLight": out["finished"]["textHasTooLight"],
        "previewMismatchEvidencedInUi": out["previewMismatchEvidencedInUi"],
    }, ensure_ascii=False, indent=2))
    if not out["previewMismatchEvidencedInUi"]:
        sys.exit(2)


if __name__ == "__main__":
    main()
