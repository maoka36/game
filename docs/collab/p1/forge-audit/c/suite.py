#!/usr/bin/env python3
"""Group C browser suite. Dist standalone page, isolated Chromium contexts."""
from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]
DIST = REPO / "dist" / "index.html"
CHROME = shutil.which("google-chrome") or shutil.which("chromium")
HEAVY_MS = 220
CX, BY = 90, 196

READ = """() => {
  const el = [...document.querySelectorAll('.fb')].find(e => e.bench);
  if (!el) return null;
  const b = el.bench, st = b.stage, c = b.craft, cv = el.querySelector('.fb-cv');
  const r = cv.getBoundingClientRect();
  return {
    mode: b.mode, origin: b.origin, W: st.W, H: st.H, dpr: devicePixelRatio,
    cv: { x: r.x, y: r.y, w: r.width, h: r.height },
    ptr: st.ptr && { id: st.ptr.id, x: st.ptr.x, y: st.ptr.y, x0: st.ptr.x0, y0: st.ptr.y0, at: st.ptr.at, far: st.ptr.far },
    disp: b.disp && { w: [...b.disp.w], len: b.disp.len, heat: b.disp.heat },
    blobs: (b.blobs || []).map(o => [o.x, o.y, o.r, o.gray]),
    fit: b.K && b.K.st, part: c.part, off: c.off && [...c.off],
    edgeL: b.G && b.G.o && b.G.o.L,
    craft: JSON.parse(JSON.stringify(c)),
    now: performance.now(),
  };
}"""

CASES = [
    {"id": "touch-light-390", "viewport": "390x844", "input": "touch", "kind": "hold", "hold": 50},
    {"id": "touch-heavy-390", "viewport": "390x844", "input": "touch", "kind": "hold", "hold": 360},
    {"id": "touch-light-320", "viewport": "320x568", "input": "touch", "kind": "hold", "hold": 50},
    {"id": "touch-light-land", "viewport": "844x390", "input": "touch", "kind": "hold", "hold": 50},
    {"id": "mouse-light-390", "viewport": "390x844", "input": "mouse", "kind": "hold", "hold": 50},
    {"id": "direct-strike-390", "viewport": "390x844", "input": "direct", "kind": "direct"},
    {"id": "drag-cancel-390", "viewport": "390x844", "input": "touch", "kind": "cancel"},
    {"id": "rotate-hold-390", "viewport": "390x844", "input": "touch", "kind": "rotate"},
    {"id": "edge-release-390", "viewport": "390x844", "input": "touch", "kind": "edge"},
    {"id": "rapid-taps-390", "viewport": "390x844", "input": "touch", "kind": "rapid"},
    {"id": "reheat-twice-390", "viewport": "390x844", "input": "touch", "kind": "reheat"},
    {"id": "play-390", "viewport": "390x844", "input": "touch", "kind": "play"},
    {"id": "play-320", "viewport": "320x568", "input": "touch", "kind": "play"},
    {"id": "play-land", "viewport": "844x390", "input": "touch", "kind": "play"},
    {"id": "mouse-heavy-320", "viewport": "320x568", "input": "mouse", "kind": "hold", "hold": 360},
    {"id": "direct-reheat-390", "viewport": "390x844", "input": "direct", "kind": "direct-reheat"},
    {"id": "threshold-light-390", "viewport": "390x844", "input": "touch", "kind": "hold", "hold": 140},
    {"id": "threshold-heavy-390", "viewport": "390x844", "input": "touch", "kind": "hold", "hold": 240},
    {"id": "background-hold-390", "viewport": "390x844", "input": "touch", "kind": "background"},
    {"id": "quench-hot-390", "viewport": "390x844", "input": "touch", "kind": "quench-hot"},
]


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument("--quick", action="store_true")
    p.add_argument("--full", action="store_true")
    p.add_argument("--seed", type=int, default=104729)
    p.add_argument("--samples", type=int, default=None)
    p.add_argument("--jobs", type=int, default=1)
    p.add_argument("--chunk", type=int, default=0)
    p.add_argument("--chunks", type=int, default=1)
    p.add_argument("--strategy-version", default="four-process-v1")
    p.add_argument("--strategy-params", default="{}")
    p.add_argument("--url", default=None)
    opt = p.parse_args()
    opt.mode = "full" if opt.full else "quick"
    if opt.samples is None:
        opt.samples = 64 if opt.mode == "full" else 8
    opt.strategy_params = json.loads(opt.strategy_params)
    return opt


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def start_server():
    port = free_port()
    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(REPO)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    url = f"http://127.0.0.1:{port}/dist/index.html"
    for _ in range(50):
        try:
            socket.create_connection(("127.0.0.1", port), 0.2).close()
            return proc, url
        except OSError:
            time.sleep(0.05)
    proc.kill()
    raise RuntimeError("static server failed")


def predict(job):
    raw = subprocess.check_output(["node", str(HERE / "predict.mjs")], input=json.dumps(job).encode(), cwd=str(REPO))
    return json.loads(raw)


def see(page):
    return page.evaluate(READ)


def bench_to_client(s, x, y):
    ox, oy = s["origin"]
    cv = s["cv"]
    return cv["x"] + (x + ox) * cv["w"] / s["W"], cv["y"] + (y + oy) * cv["h"] / s["H"]


def arm_ptr(page):
    page.evaluate("""() => {
      window.__C_PTR = [];
      const cv = document.querySelector('.fb-cv');
      if (!cv) return;
      for (const type of ['pointerdown','pointerup','pointercancel','pointermove']) {
        cv.addEventListener(type, e => {
          window.__C_PTR.push({type, t: performance.now(), x: e.clientX, y: e.clientY, id: e.pointerId, pointerType: e.pointerType});
        });
      }
    }""")


def ptr_events(page):
    return page.evaluate("() => window.__C_PTR || []")


def touch(cdp, kind, x=None, y=None):
    points = [] if kind in ("touchEnd", "touchCancel") else [{"x": round(x), "y": round(y), "id": 0}]
    cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})


def tap_sel(page, cdp, selector, input_kind):
    box = page.locator(selector).first.bounding_box()
    if not box:
        raise AssertionError("missing " + selector)
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    if input_kind == "mouse":
        page.mouse.click(x, y)
    else:
        touch(cdp, "touchStart", x, y)
        page.wait_for_timeout(30)
        touch(cdp, "touchEnd")
    page.wait_for_timeout(140)
    return [round(x, 1), round(y, 1)]


def wait_bench(page):
    page.wait_for_function("() => [...document.querySelectorAll('.fb')].some(e => e.bench)", timeout=30000)
    page.wait_for_timeout(250)


def wait_mode(page, mode, timeout=15000):
    page.wait_for_function(
        "(m) => { const el=[...document.querySelectorAll('.fb')].find(e=>e.bench); return el && el.bench.mode===m; }",
        arg=mode, timeout=timeout,
    )


def open_first_hammer(page, cdp, input_kind):
    page.wait_for_function("() => !!window.__WORLD_TEST__ && !document.getElementById('load')", timeout=30000)
    page.wait_for_selector(".fb-skip", timeout=20000)
    tap_sel(page, cdp, ".fb-skip", "touch" if input_kind != "mouse" else "mouse")
    wait_bench(page)
    tap_sel(page, cdp, "#fb-pour", "touch" if input_kind != "mouse" else "mouse")
    wait_mode(page, "hammer")
    page.wait_for_timeout(200)


def hold_at(page, cdp, input_kind, x, y, hold_ms, cancel=False):
    arm_ptr(page)
    if input_kind == "mouse":
        page.mouse.move(x, y)
        page.mouse.down()
    else:
        touch(cdp, "touchStart", x, y)
    page.evaluate(
        """(ms) => new Promise((resolve) => {
          const start = () => {
            const d = (window.__C_PTR || []).find(e => e.type === 'pointerdown');
            if (!d) return requestAnimationFrame(start);
            const tick = () => (performance.now() - d.t >= ms) ? resolve() : requestAnimationFrame(tick);
            tick();
          };
          start();
        })""",
        hold_ms,
    )
    if cancel and input_kind != "mouse":
        touch(cdp, "touchCancel")
    elif input_kind == "mouse":
        page.mouse.up()
    else:
        touch(cdp, "touchEnd")
    page.wait_for_timeout(160)
    events = ptr_events(page)
    down = next((e for e in events if e["type"] == "pointerdown"), None)
    up = next((e for e in events if e["type"] in ("pointerup", "pointercancel")), None)
    held = None if not down or not up else round(up["t"] - down["t"], 1)
    return {"events": events, "held_ms": held, "down": down, "up": up}


def strike_pred(before, local_x, local_y, heavy):
    length = before["disp"]["len"]
    y = min(BY, max(BY - length, local_y))
    return predict({
        "op": "strike",
        "craft": before["craft"],
        "x": local_x - CX,
        "y": BY - y,
        "heavy": heavy,
    })


def compare_strike(before, after, pred, mismatches, tag):
    keys = ("w", "heat", "light", "heavy", "spots", "cracks")
    for k in keys:
        if after["craft"].get(k) != pred["craft"].get(k):
            mismatches.append({
                "case": tag, "field": k,
                "expected": pred["craft"].get(k),
                "actual": after["craft"].get(k),
                "before": before["craft"].get(k),
            })


def play_smelt(page, cdp, input_kind):
    for _ in range(18):
        s = see(page)
        if not s["blobs"]:
            if 0 not in (s["craft"].get("deep") or []):
                break
            x, y = bench_to_client(s, 90, 232)
            hold_at(page, cdp, input_kind, x, y, 420)
            continue
        bx, by = s["blobs"][0][0], s["blobs"][0][1]
        a = math.atan2(by - 102, bx - 90)
        c, n = math.cos(a), math.sin(a)
        x0, y0 = bench_to_client(s, bx - c * 8, by - n * 8)
        x1, y1 = bench_to_client(s, 90 + c * 84, 102 + n * 84)
        if input_kind == "mouse":
            page.mouse.move(x0, y0); page.mouse.down()
            page.mouse.move(x1, y1, steps=8); page.mouse.up()
        else:
            touch(cdp, "touchStart", x0, y0)
            for k in range(1, 9):
                touch(cdp, "touchMove", x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8)
                page.wait_for_timeout(16)
            touch(cdp, "touchEnd")
        page.wait_for_timeout(80)
    tap_sel(page, cdp, "#fb-pour", input_kind)
    wait_mode(page, "hammer")
    page.wait_for_timeout(200)


def dunk_drag(page, cdp, input_kind):
    s = see(page)
    x0, y0 = bench_to_client(s, 90, 130)
    x1, y1 = bench_to_client(s, 90, 186)
    if input_kind == "mouse":
        page.mouse.move(x0, y0); page.mouse.down(); page.mouse.move(x1, y1, steps=8); page.mouse.up()
    else:
        touch(cdp, "touchStart", x0, y0)
        for k in range(1, 9):
            touch(cdp, "touchMove", x0, y0 + (y1 - y0) * k / 8)
            page.wait_for_timeout(16)
        touch(cdp, "touchEnd")
    page.wait_for_timeout(180)


def play_hammer_to_fit(page, cdp, input_kind):
    for _ in range(46):
        s = see(page)
        goal = (15, 14, 9) if s["craft"]["form"] == "broad" else (10, 12.5, 6)
        d = [v - g for v, g in zip(s["craft"]["w"], goal)]
        if 100 - 2.9 * sum(abs(v) for v in d) >= 88:
            return
        if s["craft"]["heat"] < 0.24 and page.locator("#fb-reheat").is_enabled():
            tap_sel(page, cdp, "#fb-reheat", input_kind)
            continue
        if s["craft"]["spots"]:
            sp = s["craft"]["spots"][0]
            x, y = bench_to_client(s, 90, BY - sp["t"] * s["disp"]["len"])
            hold_at(page, cdp, input_kind, x, y, 40)
            continue
        if max(d) <= 0.2:
            return
        i = d.index(max(d))
        x, y = bench_to_client(s, 90, BY - (0.14, 0.5, 0.86)[i] * s["disp"]["len"])
        hold_at(page, cdp, input_kind, x, y, 300 if max(d) > 4 else 40)


def play_hammer(page, cdp, input_kind):
    for _ in range(46):
        s = see(page)
        goal = (15, 14, 9) if s["craft"]["form"] == "broad" else (10, 12.5, 6)
        d = [v - g for v, g in zip(s["craft"]["w"], goal)]
        if 100 - 2.9 * sum(abs(v) for v in d) >= 88:
            break
        if s["craft"]["heat"] < 0.24 and page.locator("#fb-reheat").is_enabled():
            tap_sel(page, cdp, "#fb-reheat", input_kind)
            continue
        if s["craft"]["spots"]:
            sp = s["craft"]["spots"][0]
            # spots drawn via bench.at; tap near mid if unknown
            x, y = bench_to_client(s, 90, BY - sp["t"] * s["disp"]["len"])
            hold_at(page, cdp, input_kind, x, y, 40)
            continue
        if max(d) <= 0.2:
            break
        i = d.index(max(d))
        x, y = bench_to_client(s, 90, BY - (0.14, 0.5, 0.86)[i] * s["disp"]["len"])
        hold_at(page, cdp, input_kind, x, y, 300 if max(d) > 4 else 40)
    for _ in range(8):
        s = see(page)
        if s["craft"]["heat"] <= 0.86:
            break
        x, y = bench_to_client(s, 90, BY - 0.86 * s["disp"]["len"])
        hold_at(page, cdp, input_kind, x, y, 40)
    s = see(page)
    x0, y0 = bench_to_client(s, 90, 130)
    x1, y1 = bench_to_client(s, 90, 186)
    if input_kind == "mouse":
        page.mouse.move(x0, y0); page.mouse.down(); page.mouse.move(x1, y1, steps=8); page.mouse.up()
    else:
        touch(cdp, "touchStart", x0, y0)
        for k in range(1, 9):
            touch(cdp, "touchMove", x0, y0 + (y1 - y0) * k / 8)
            page.wait_for_timeout(16)
        touch(cdp, "touchEnd")
    page.wait_for_timeout(200)
    # first dunk while too hot only warns
    s = see(page)
    if s["mode"] == "hammer":
        x0, y0 = bench_to_client(s, 90, 130)
        x1, y1 = bench_to_client(s, 90, 186)
        if input_kind == "mouse":
            page.mouse.move(x0, y0); page.mouse.down(); page.mouse.move(x1, y1, steps=8); page.mouse.up()
        else:
            touch(cdp, "touchStart", x0, y0)
            for k in range(1, 9):
                touch(cdp, "touchMove", x0, y0 + (y1 - y0) * k / 8)
            touch(cdp, "touchEnd")
    wait_mode(page, "grind", timeout=20000)


def play_grind(page, cdp, input_kind):
    s = see(page)
    L = s["edgeL"] or 160
    x0, y0 = bench_to_client(s, 108, 194)
    x1, y1 = bench_to_client(s, 108, 197 - L)
    if input_kind == "mouse":
        page.mouse.move(x0, y0); page.mouse.down(); page.mouse.move(x1, y1, steps=40); page.mouse.up()
    else:
        touch(cdp, "touchStart", x0, y0)
        for k in range(1, 41):
            touch(cdp, "touchMove", x0, y0 + (y1 - y0) * k / 40)
            page.wait_for_timeout(12)
        touch(cdp, "touchEnd")
    page.wait_for_timeout(200)
    tap_sel(page, cdp, "#fb-ground", input_kind)
    wait_mode(page, "fit")


def play_hilt(page, cdp, input_kind):
    for _ in range(18):
        s = see(page)
        if s["fit"] == "ask":
            tap_sel(page, cdp, "#fb-leather", input_kind)
            continue
        if s["fit"] == "rivet":
            break
        if s["fit"] == "crook":
            side = 1 if (s["off"][s["part"]] or 1) > 0 else -1
            x, y = bench_to_client(s, 90 + side * 20, 120)
            hold_at(page, cdp, input_kind, x, y, 40)
            continue
        if s["fit"] != "swing":
            page.wait_for_timeout(180)
            continue
        page.evaluate("""() => new Promise(r => {
          const b = [...document.querySelectorAll('.fb')].find(e => e.bench).bench;
          const f = () => Math.abs(b.K.x) < 4 && b.K.age > 14 ? r() : requestAnimationFrame(f);
          f();
        })""")
        s = see(page)
        x, y = bench_to_client(s, 90, 120)
        hold_at(page, cdp, input_kind, x, y, 40)
        page.wait_for_timeout(360)
    s = see(page)
    x, y = bench_to_client(s, 90, 60)
    hold_at(page, cdp, input_kind, x, y, 40)
    page.wait_for_selector("#fb-done", timeout=20000)


def run_case(browser, url, case, shot_dir):
    w, h = map(int, case["viewport"].split("x"))
    touch_on = case["input"] != "mouse"
    ctx = browser.new_context(
        viewport={"width": w, "height": h},
        device_scale_factor=2,
        has_touch=touch_on,
        is_mobile=touch_on,
    )
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    mismatches = []
    detail = {"id": case["id"], "viewport": case["viewport"], "input": case["input"]}
    try:
        page.goto(url, wait_until="domcontentloaded")
        kind = "mouse" if case["input"] == "mouse" else "touch"
        if case["kind"] == "play":
            page.wait_for_function("() => !!window.__WORLD_TEST__ && !document.getElementById('load')", timeout=30000)
            page.wait_for_selector(".fb-skip", timeout=20000)
            tap_sel(page, cdp, ".fb-skip", kind)
            wait_bench(page)
            play_smelt(page, cdp, kind)
            # second heat: two reheats after cooling
            for n in range(2):
                for _ in range(10):
                    s = see(page)
                    if s["craft"]["heat"] <= 0.9:
                        break
                    x, y = bench_to_client(s, 90, 150)
                    hold_at(page, cdp, kind, x, y, 40)
                before_r = see(page)
                tap_sel(page, cdp, "#fb-reheat", kind)
                after_r = see(page)
                pred = predict({"op": "reheat", "craft": before_r["craft"]})
                if after_r["craft"]["reheats"] != pred["craft"]["reheats"] or after_r["craft"]["heat"] != pred["craft"]["heat"]:
                    mismatches.append({"case": case["id"], "field": "reheat", "n": n + 1, "expected": pred["craft"]["reheats"], "actual": after_r["craft"]["reheats"]})
            play_hammer(page, cdp, kind)
            play_grind(page, cdp, kind)
            play_hilt(page, cdp, kind)
            page.screenshot(path=str(shot_dir / f"{case['id']}-done.png"), scale="css")
            tap_sel(page, cdp, "#fb-done", kind)
            page.wait_for_selector(".fb-skip", timeout=30000)
            tap_sel(page, cdp, ".fb-skip", kind)
            page.wait_for_selector("#fb-mark", timeout=30000)
            tap_sel(page, cdp, "#fb-mark", kind)
            page.wait_for_timeout(80)
            if page.locator("#fb-mark").count():
                tap_sel(page, cdp, "#fb-mark", kind)
            page.wait_for_selector("#fb-coin", timeout=20000)
            page.screenshot(path=str(shot_dir / f"{case['id']}-stamp.png"), scale="css")
            snap = page.evaluate("() => __WORLD_TEST__.getSnapshot()")
            detail["gold"] = snap["gold"]
            detail["licensed"] = snap["licensed"]
            if not snap["licensed"]:
                mismatches.append({"case": case["id"], "field": "stamp", "expected": True, "actual": snap["licensed"]})
        else:
            open_first_hammer(page, cdp, kind if case["input"] != "direct" else "touch")
            before = see(page)
            if case["kind"] == "hold":
                x, y = bench_to_client(before, 90, 150)
                clock = hold_at(page, cdp, kind, x, y, case["hold"])
                after = see(page)
                heavy = (clock["held_ms"] or 0) >= HEAVY_MS
                pred = strike_pred(before, 90, 150, heavy)
                compare_strike(before, after, pred, mismatches, case["id"])
                if clock["down"] and abs(clock["down"]["x"] - x) > 3:
                    mismatches.append({"case": case["id"], "field": "touch-x", "expected": x, "actual": clock["down"]["x"]})
                if case["input"] == "touch" and clock["down"] and clock["down"].get("pointerType") != "touch":
                    mismatches.append({"case": case["id"], "field": "pointerType", "expected": "touch", "actual": clock["down"].get("pointerType")})
                if case["input"] == "mouse" and clock["down"] and clock["down"].get("pointerType") not in ("mouse", "pen"):
                    mismatches.append({"case": case["id"], "field": "pointerType", "expected": "mouse", "actual": clock["down"].get("pointerType")})
                detail.update({"client": [round(x, 1), round(y, 1)], "held_ms": clock["held_ms"], "heavy": heavy,
                               "before": {"w": before["craft"]["w"], "light": before["craft"]["light"], "heavy": before["craft"]["heavy"]},
                               "after": {"w": after["craft"]["w"], "light": after["craft"]["light"], "heavy": after["craft"]["heavy"]}})
            elif case["kind"] == "direct":
                page.evaluate("""async () => {
                  const C = await import('/docs/collab/gemini/world/src/craft-rules.js');
                  const b = [...document.querySelectorAll('.fb')].find(e => e.bench).bench;
                  C.strike(b.craft, 0, 46, false);
                }""")
                after = see(page)
                pred = predict({"op": "strike", "craft": before["craft"], "x": 0, "y": 46, "heavy": False})
                compare_strike(before, after, pred, mismatches, case["id"])
                detail["after"] = {"w": after["craft"]["w"], "light": after["craft"]["light"]}
            elif case["kind"] == "direct-reheat":
                for _ in range(10):
                    s = see(page)
                    if s["craft"]["heat"] <= 0.9:
                        break
                    x, y = bench_to_client(s, 90, 150)
                    hold_at(page, cdp, "touch", x, y, 40)
                before = see(page)
                page.evaluate("""async () => {
                  const C = await import('/docs/collab/gemini/world/src/craft-rules.js');
                  const b = [...document.querySelectorAll('.fb')].find(e => e.bench).bench;
                  C.reheat(b.craft);
                }""")
                after = see(page)
                pred = predict({"op": "reheat", "craft": before["craft"]})
                if after["craft"]["heat"] != pred["craft"]["heat"] or after["craft"]["reheats"] != pred["craft"]["reheats"]:
                    mismatches.append({"case": case["id"], "field": "direct-reheat", "expected": pred["craft"], "actual": after["craft"]})
            elif case["kind"] == "cancel":
                x, y = bench_to_client(before, 90, 150)
                clock = hold_at(page, cdp, "touch", x, y, 80, cancel=True)
                after = see(page)
                if after["craft"]["w"] != before["craft"]["w"] or after["craft"]["light"] != before["craft"]["light"]:
                    mismatches.append({"case": case["id"], "field": "cancel-struck", "before": before["craft"]["w"], "after": after["craft"]["w"], "held_ms": clock["held_ms"]})
                detail["held_ms"] = clock["held_ms"]
            elif case["kind"] == "rotate":
                x, y = bench_to_client(before, 90, 150)
                arm_ptr(page)
                touch(cdp, "touchStart", x, y)
                page.wait_for_timeout(80)
                page.set_viewport_size({"width": h, "height": w})
                page.wait_for_timeout(200)
                touch(cdp, "touchEnd")
                page.wait_for_timeout(160)
                after = see(page)
                if after and after["craft"]["w"] != before["craft"]["w"]:
                    mismatches.append({"case": case["id"], "field": "rotate-struck", "before": before["craft"]["w"], "after": after["craft"]["w"]})
                page.set_viewport_size({"width": w, "height": h})
            elif case["kind"] == "edge":
                x, y = bench_to_client(before, 90, 150)
                arm_ptr(page)
                touch(cdp, "touchStart", x, y)
                page.wait_for_timeout(40)
                touch(cdp, "touchMove", 2, 2)
                page.wait_for_timeout(40)
                touch(cdp, "touchEnd")
                page.wait_for_timeout(160)
                after = see(page)
                # far drag should not count as a hammer blow
                if after["craft"]["light"] != before["craft"]["light"] or after["craft"]["heavy"] != before["craft"]["heavy"]:
                    mismatches.append({"case": case["id"], "field": "edge-struck", "before": before["craft"], "after": after["craft"]})
            elif case["kind"] == "rapid":
                x, y = bench_to_client(before, 90, 150)
                lights = before["craft"]["light"]
                for _ in range(6):
                    hold_at(page, cdp, "touch", x, y, 35)
                after = see(page)
                gained = after["craft"]["light"] - lights
                if gained < 1:
                    mismatches.append({"case": case["id"], "field": "rapid-none", "gained": gained})
                detail["gained"] = gained
            elif case["kind"] == "background":
                x, y = bench_to_client(before, 90, 150)
                arm_ptr(page)
                touch(cdp, "touchStart", x, y)
                page.wait_for_timeout(80)
                page.evaluate("""() => {
                  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
                  document.dispatchEvent(new Event('visibilitychange'));
                  window.dispatchEvent(new Event('blur'));
                }""")
                page.wait_for_timeout(200)
                mid = see(page)
                page.evaluate("""() => {
                  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
                  document.dispatchEvent(new Event('visibilitychange'));
                  window.dispatchEvent(new Event('focus'));
                }""")
                touch(cdp, "touchEnd")
                page.wait_for_timeout(160)
                after = see(page)
                if mid["craft"]["w"] != before["craft"]["w"]:
                    mismatches.append({"case": case["id"], "field": "background-struck-while-hidden", "before": before["craft"]["w"], "mid": mid["craft"]["w"]})
                detail["after_hidden"] = mid["craft"]["light"]
                detail["after_resume"] = after["craft"]["light"]
                detail["ptr_after"] = after.get("ptr")
            elif case["kind"] == "quench-hot":
                play_hammer_to_fit(page, cdp, "touch")
                s = see(page)
                if s["craft"]["heat"] <= 0.86 and page.locator("#fb-reheat").is_enabled():
                    tap_sel(page, cdp, "#fb-reheat", "touch")
                    s = see(page)
                if s["craft"]["heat"] <= 0.86:
                    mismatches.append({"case": case["id"], "field": "heat-before-dunk", "heat": s["craft"]["heat"]})
                dunk_drag(page, cdp, "touch")
                warned = see(page)
                if warned["mode"] != "hammer" or warned["craft"].get("quench"):
                    mismatches.append({"case": case["id"], "field": "hot-quench-first", "expected": "hammer warning", "actual": warned["mode"], "quench": warned["craft"].get("quench"), "heat": warned["craft"]["heat"]})
                dunk_drag(page, cdp, "touch")
                page.wait_for_timeout(200)
                after = see(page)
                if after["mode"] not in ("quench", "grind") or not after["craft"].get("quench"):
                    mismatches.append({"case": case["id"], "field": "hot-quench-second", "actual": after["mode"], "quench": after["craft"].get("quench")})
                elif not after["craft"]["quench"].get("boil"):
                    mismatches.append({"case": case["id"], "field": "hot-quench-boil", "expected": True, "actual": after["craft"]["quench"]})
                detail["mode"] = after["mode"]
                detail["heat"] = warned["craft"]["heat"]
                detail["quench"] = after["craft"].get("quench")
            elif case["kind"] == "reheat":
                for n in range(2):
                    for _ in range(12):
                        s = see(page)
                        if s["craft"]["heat"] <= 0.9:
                            break
                        x, y = bench_to_client(s, 90, 150)
                        hold_at(page, cdp, "touch", x, y, 40)
                    before_r = see(page)
                    enabled = page.locator("#fb-reheat").is_enabled()
                    tap_sel(page, cdp, "#fb-reheat", "touch")
                    after_r = see(page)
                    pred = predict({"op": "reheat", "craft": before_r["craft"]})
                    if not enabled:
                        mismatches.append({"case": case["id"], "field": "reheat-disabled", "n": n + 1, "heat": before_r["craft"]["heat"]})
                    elif after_r["craft"]["reheats"] != pred["craft"]["reheats"]:
                        mismatches.append({"case": case["id"], "field": "reheat", "n": n + 1, "expected": pred["craft"]["reheats"], "actual": after_r["craft"]["reheats"]})
                detail["reheats"] = see(page)["craft"]["reheats"]
            page.screenshot(path=str(shot_dir / f"{case['id']}.png"), scale="css")
    except Exception as err:
        mismatches.append({"case": case["id"], "field": "exception", "error": str(err)[:400]})
        try:
            page.screenshot(path=str(shot_dir / f"{case['id']}-error.png"), scale="css")
        except Exception:
            pass
    finally:
        ctx.close()
    detail["passed"] = not mismatches
    detail["mismatches"] = mismatches
    return detail


def case_list(opt):
    if opt.mode == "quick":
        return CASES[:8]
    return CASES


def main():
    opt = parse_args()
    if not DIST.exists():
        print(json.dumps({"error": "missing dist/index.html; run npm run build"}, ensure_ascii=False))
        return 2
    cases = case_list(opt)
    shot_dir = HERE / "screens" / "suite"
    shot_dir.mkdir(parents=True, exist_ok=True)
    server = None
    url = opt.url
    if not url:
        server, url = start_server()
    traces = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=CHROME, args=["--disable-dev-shm-usage"])
            for i in range(opt.samples):
                if i % opt.chunks != opt.chunk:
                    continue
                if opt.mode == "full" and i >= len(cases):
                    case = CASES[i % 8]
                else:
                    case = cases[i % len(cases)]
                # seed only labels the sample; gestures stay deterministic
                detail = run_case(browser, url, case, shot_dir)
                traces.append({
                    "i": i,
                    "id": case["id"],
                    "viewport": case["viewport"],
                    "input": case["input"],
                    "kind": case["kind"],
                    "passed": detail["passed"],
                    "mismatchCount": len(detail["mismatches"]),
                    "mismatches": detail["mismatches"],
                    "held_ms": detail.get("held_ms"),
                    "heavy": detail.get("heavy"),
                })
            browser.close()
    finally:
        if server:
            server.terminate()
            try:
                server.wait(timeout=3)
            except Exception:
                server.kill()
    passed = all(t["passed"] for t in traces) and len(traces) == len([i for i in range(opt.samples) if i % opt.chunks == opt.chunk])
    out = {
        "group": "C",
        "mode": opt.mode,
        "seed": opt.seed,
        "samples": opt.samples,
        "strategyVersion": opt.strategy_version,
        "strategyParams": opt.strategy_params,
        "chunk": opt.chunk,
        "chunks": opt.chunks,
        "passed": passed,
        "summary": {
            "url": url,
            "cases": [c["id"] for c in cases],
            "traces": [{k: t[k] for k in ("i", "id", "viewport", "input", "kind", "passed", "mismatchCount")} for t in traces],
            "mismatches": [m for t in traces for m in t["mismatches"]],
            "n": len(traces),
        },
    }
    result_path = HERE / "results" / f"suite-{opt.mode}-{opt.seed}-{opt.chunk}-{opt.chunks}.json"
    result_path.parent.mkdir(parents=True, exist_ok=True)
    result_path.write_text(json.dumps({"out": out, "traces": traces}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False))
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
