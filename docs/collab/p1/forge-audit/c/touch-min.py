#!/usr/bin/env python3
"""Minimal real-touch check for the dist standalone forge page.

Serves nothing itself. Point it at a local static URL of dist/index.html.
Uses an isolated Chromium context, CDP touch events, and read-only bench state.
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

READ = """() => {
  const el = [...document.querySelectorAll('.fb')].find(e => e.bench);
  if (!el) return null;
  const b = el.bench, st = b.stage, c = b.craft, cv = el.querySelector('.fb-cv');
  const r = cv.getBoundingClientRect();
  const [ox, oy] = b.origin;
  return {
    mode: b.mode, origin: [ox, oy], k: st.k, W: st.W, H: st.H, dpr: devicePixelRatio,
    cv: { x: r.x, y: r.y, w: r.width, h: r.height },
    ptr: st.ptr && { id: st.ptr.id, x: st.ptr.x, y: st.ptr.y, x0: st.ptr.x0, y0: st.ptr.y0, at: st.ptr.at, far: st.ptr.far },
    craft: {
      stage: c.stage, w: [...c.w], heat: c.heat, light: c.light, heavy: c.heavy,
      took: c.took, easy: c.easy, form: c.form, reheats: c.reheats,
    },
    now: performance.now(),
  };
}"""


def bench_to_client(see, x, y):
    ox, oy = see["origin"]
    cv = see["cv"]
    return (
        cv["x"] + (x + ox) * cv["w"] / see["W"],
        cv["y"] + (y + oy) * cv["h"] / see["H"],
    )


def touch(cdp, kind, x=None, y=None):
    points = [] if kind == "touchEnd" else [{"x": round(x), "y": round(y), "id": 0}]
    cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})


def tap_touch(page, cdp, selector):
    box = page.locator(selector).first.bounding_box()
    if not box:
        raise AssertionError(f"missing {selector}")
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    touch(cdp, "touchStart", x, y)
    page.wait_for_timeout(40)
    touch(cdp, "touchEnd")
    page.wait_for_timeout(160)
    return {"selector": selector, "client": [round(x, 1), round(y, 1)]}


def main():
    args = argparse.ArgumentParser()
    args.add_argument("url")
    args.add_argument("--size", default="390x844")
    args.add_argument("--out", type=Path, default=Path(__file__).resolve().parent / "out-min")
    args.add_argument("--chrome", default=shutil.which("google-chrome") or shutil.which("chromium"))
    opt = args.parse_args()
    width, height = map(int, opt.size.split("x"))
    opt.out.mkdir(parents=True, exist_ok=True)
    log = {"url": opt.url, "size": opt.size, "input": "touch", "steps": []}

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=opt.chrome, args=["--disable-dev-shm-usage"])
        ctx = browser.new_context(
            viewport={"width": width, "height": height},
            device_scale_factor=2,
            has_touch=True,
            is_mobile=True,
        )
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        page.goto(opt.url, wait_until="domcontentloaded")
        page.wait_for_function("() => !!window.__WORLD_TEST__ && !document.getElementById('load')", timeout=30000)
        page.wait_for_selector(".fb-skip", timeout=20000)
        page.screenshot(path=str(opt.out / "01-opening.png"), scale="css")
        log["steps"].append({"name": "skip", **tap_touch(page, cdp, ".fb-skip")})
        page.wait_for_function("() => [...document.querySelectorAll('.fb')].some(e => e.bench)", timeout=30000)
        page.wait_for_timeout(400)
        before_pour = page.evaluate(READ)
        page.screenshot(path=str(opt.out / "02-smelt.png"), scale="css")
        log["steps"].append({"name": "pour", "before": before_pour, **tap_touch(page, cdp, "#fb-pour")})
        page.wait_for_function(
            "() => { const el=[...document.querySelectorAll('.fb')].find(e=>e.bench); return el && el.bench.mode==='hammer'; }",
            timeout=15000,
        )
        page.wait_for_timeout(300)
        before = page.evaluate(READ)
        page.screenshot(path=str(opt.out / "03-hammer-before.png"), scale="css")
        cx, cy = bench_to_client(before, 90, 150)
        page.evaluate("""() => {
          window.__C_PTR = [];
          const cv = document.querySelector('.fb-cv');
          for (const type of ['pointerdown', 'pointerup', 'pointercancel']) {
            cv.addEventListener(type, e => {
              window.__C_PTR.push({ type, t: performance.now(), x: e.clientX, y: e.clientY, id: e.pointerId, pointerType: e.pointerType });
            }, { once: true });
          }
        }""")
        touch(cdp, "touchStart", cx, cy)
        page.wait_for_timeout(40)
        held = page.evaluate(READ)
        touch(cdp, "touchEnd")
        page.wait_for_timeout(180)
        after = page.evaluate(READ)
        events = page.evaluate("() => window.__C_PTR || []")
        down = next((e for e in events if e["type"] == "pointerdown"), None)
        up = next((e for e in events if e["type"] in ("pointerup", "pointercancel")), None)
        held_ms = None if not down or not up else round(up["t"] - down["t"], 1)
        page.screenshot(path=str(opt.out / "04-hammer-after.png"), scale="css")
        log["steps"].append({
            "name": "light-tap",
            "bench": [90, 150],
            "client": [round(cx, 1), round(cy, 1)],
            "clock": {"events": events, "held_ms": held_ms, "heavy_ms": 220},
            "held_ptr": held.get("ptr") if held else None,
            "before": before,
            "after": after,
        })
        ctx.close()
        browser.close()

    mismatches = []
    if after["craft"]["light"] != before["craft"]["light"] + 1:
        mismatches.append({"kind": "light-count", "before": before["craft"], "after": after["craft"]})
    if after["craft"]["heavy"] != before["craft"]["heavy"]:
        mismatches.append({"kind": "unexpected-heavy", "before": before["craft"], "after": after["craft"]})
    if after["craft"]["w"] == before["craft"]["w"]:
        mismatches.append({"kind": "width-unchanged", "before": before["craft"]["w"], "after": after["craft"]["w"]})
    if held_ms is None or held_ms >= 220:
        mismatches.append({"kind": "light-hold-clock", "held_ms": held_ms, "events": events})
    if down and (abs(down["x"] - cx) > 2 or abs(down["y"] - cy) > 2):
        mismatches.append({"kind": "touch-point", "wanted": [cx, cy], "got": [down["x"], down["y"]]})
    if down and down.get("pointerType") != "touch":
        mismatches.append({"kind": "pointer-type", "got": down.get("pointerType")})
    log["mismatches"] = mismatches
    log["ok"] = not mismatches
    (opt.out / "touch-min.json").write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"ok": log["ok"], "mismatches": mismatches, "light": after["craft"]["light"], "w": after["craft"]["w"]}, ensure_ascii=False))
    return 0 if log["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
