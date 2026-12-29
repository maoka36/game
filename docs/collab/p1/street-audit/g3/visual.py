#!/usr/bin/env python3
"""独立对照画面：把可走格叠到底图上，并抽查基座 / 屋檐脚点。不读取 onFloor 以外的生产改动。"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
from PIL import Image, ImageDraw

# 画面坐标：origin = (0, -352)，像素 y = 世界 y + 352
OY = 352

# 人工对照底图选定的脚点。foundation = 落地基座，应挡住；eave = 屋檐/拱腹下的地面，应可走。
PROBES = [
    {"id": "west-house-wall", "kind": "foundation", "x": 640, "y": 456, "side": "front", "note": "西屋灰泥墙"},
    {"id": "west-house-base", "kind": "foundation", "x": 680, "y": 500, "side": "front", "note": "西屋石基"},
    {"id": "west-house-front", "kind": "eave", "x": 680, "y": 590, "side": "front", "note": "西屋基座前的街砖，屋檐只遮挡"},
    {"id": "east-house-brick", "kind": "foundation", "x": 1350, "y": 320, "side": "front", "note": "东屋砖墙"},
    {"id": "east-house-front", "kind": "eave", "x": 1350, "y": 360, "side": "front", "note": "东屋墙根前街砖"},
    {"id": "shop-corner", "kind": "foundation", "x": 290, "y": 345, "side": "front", "note": "七号铺墙角"},
    {"id": "shop-barrel-l", "kind": "foundation", "x": 30, "y": 356, "side": "front", "note": "铺门左桶"},
    {"id": "shop-barrel-r", "kind": "foundation", "x": 250, "y": 325, "side": "front", "note": "铺门右桶"},
    {"id": "shop-eave-step", "kind": "eave", "x": 160, "y": 362, "side": "front", "note": "铺门台阶，屋檐下可站"},
    {"id": "stair-lion-e", "kind": "foundation", "x": 1130, "y": 467, "side": "front", "note": "东侧石狮底座"},
    {"id": "stair-center", "kind": "eave", "x": 968, "y": 427, "side": "front", "note": "台阶中间通行"},
    {"id": "arch-under", "kind": "eave", "x": 1217, "y": 320, "side": "front", "note": "拱腹下通道"},
    {"id": "arch-under-back", "kind": "eave", "x": 1217, "y": 300, "side": "back", "note": "拱后河岸地面"},
    {"id": "fountain-water", "kind": "foundation", "x": 1202, "y": 590, "side": "front", "note": "喷泉池心"},
    {"id": "fountain-rim-south", "kind": "eave", "x": 1202, "y": 640, "side": "front", "note": "喷泉南沿外街砖"},
    {"id": "lamp-house-wall", "kind": "foundation", "x": 1760, "y": 176, "side": "back", "note": "绿灯后屋石墙"},
    {"id": "lamp-door-step", "kind": "eave", "x": 1833, "y": 184, "side": "back", "note": "后屋门阶"},
    {"id": "yard-barrel", "kind": "foundation", "x": 1930, "y": 140, "side": "back", "note": "后巷木桶堆"},
    {"id": "river-quay", "kind": "eave", "x": 1300, "y": 250, "side": "back", "note": "河岸步道"},
    {"id": "river-water", "kind": "foundation", "x": 1300, "y": 180, "side": "back", "note": "河面"},
    {"id": "bakery-awning", "kind": "eave", "x": 2257, "y": 200, "side": "front", "note": "面包房雨棚下街砖"},
    {"id": "bakery-wall", "kind": "foundation", "x": 2200, "y": 160, "side": "front", "note": "面包房墙身"},
    {"id": "north-gate-path", "kind": "eave", "x": 430, "y": 329, "side": "front", "note": "北门通道"},
    {"id": "north-gate-wall", "kind": "foundation", "x": 360, "y": 300, "side": "front", "note": "北门西侧屋墙"},
    {"id": "guild-stairs-top", "kind": "eave", "x": 949, "y": 328, "side": "front", "note": "金狮台阶上门口"},
]


def compose_front(root: str) -> Image.Image:
    art = os.path.join(root, "capital/royal/play/art")
    tiles = [Image.open(os.path.join(art, f"front{i}.png")).convert("RGBA") for i in range(6)]
    w = sum(t.width for t in tiles)
    front = Image.new("RGBA", (w, tiles[0].height))
    x = 0
    for t in tiles:
        front.paste(t, (x, 0))
        x += t.width
    canvas = Image.new("RGBA", (3040, 1152), (20, 16, 28, 255))
    canvas.paste(front, (0, 0))
    market = Image.open(os.path.join(root, "capital/market/play/art/street.png")).convert("RGBA")
    canvas.paste(market, (2016, 0), market)
    return canvas


def load_mask(root: str):
    script = r"""
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const scene = await import(pathToFileURL(root + '/capital/market/play/scene.js'));
const cells = [];
for (let x = 0; x <= 3040; x += 3) for (let y = -80; y <= 700; y += 3) {
  const f = scene.onFloor('front', x, y), b = scene.onFloor('back', x, y);
  if (f || b) cells.push([x, y, f ? 1 : 0, b ? 1 : 0]);
}
const probes = JSON.parse(process.argv[3]);
const judged = probes.map((p) => ({
  ...p,
  onFront: scene.onFloor('front', p.x, p.y),
  onBack: scene.onFloor('back', p.x, p.y),
}));
process.stdout.write(JSON.stringify({ cells, judged }));
"""
    path = "/tmp/g3-mask-export.mjs"
    with open(path, "w", encoding="utf8") as f:
        f.write(script)
    raw = subprocess.check_output(["node", path, root, json.dumps(PROBES)])
    return json.loads(raw)


def pixel(im: Image.Image, x: float, y: float):
    px, py = int(round(x)), int(round(y + OY))
    if 0 <= px < im.width and 0 <= py < im.height:
        return list(im.getpixel((px, py))[:3])
    return None


def overlay(base: Image.Image, cells, back_img: Image.Image | None = None) -> Image.Image:
    ov = base.copy()
    if back_img is not None:
        ov.paste(back_img, (960, 0), back_img)
    dr = ImageDraw.Draw(ov, "RGBA")
    for x, y, f, b in cells:
        px, py = int(x), int(y + OY)
        if not (0 <= px < ov.width and 0 <= py < ov.height):
            continue
        if b and not f:
            col = (70, 90, 255, 110)
        elif b and f:
            col = (0, 230, 230, 110)
        else:
            col = (0, 220, 70, 100)
        dr.point((px, py), fill=col)
    return ov


def save_crop(im: Image.Image, box, path):
    im.crop(box).save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--label", required=True)
    args = ap.parse_args()
    os.makedirs(os.path.join(args.out, "overlays"), exist_ok=True)

    front = compose_front(args.root)
    back = Image.open(os.path.join(args.root, "capital/royal/play/art/back.png")).convert("RGBA")
    data = load_mask(args.root)
    ov = overlay(front, data["cells"])
    ov_back = overlay(front, data["cells"], back)

    crops = {
        "shop": (0, 600, 360, 820),
        "north": (300, 560, 560, 760),
        "square": (540, 560, 1280, 980),
        "west-house": (540, 720, 720, 940),
        "east-house": (1220, 560, 1500, 740),
        "stairs": (800, 620, 1180, 900),
        "arch": (1140, 620, 1320, 760),
        "fountain": (1140, 900, 1280, 1020),
        "lamp": (1600, 430, 2100, 700),
        "market": (2100, 400, 3040, 720),
        "river": (960, 480, 1600, 820),
    }
    for name, box in crops.items():
        src = ov_back if name == "river" else ov
        save_crop(src, box, os.path.join(args.out, "overlays", f"{name}.png"))

    judged = []
    mismatches = []
    for p in data["judged"]:
        rgb = pixel(front if p["side"] == "front" else ov_back, p["x"], p["y"])
        on = p["onBack"] if p["side"] == "back" else p["onFront"]
        expect_walk = p["kind"] == "eave"
        ok = bool(on) == expect_walk
        rec = {**p, "rgb": rgb, "onFloor": on, "expectWalk": expect_walk, "match": ok}
        judged.append(rec)
        if not ok:
            mismatches.append(rec)

    # 室内：只叠图，不把颜色当判定
    interiors = {}
    shop_png = os.path.join(args.root, "capital/pixel/art/shop.png")
    interiors["shop"] = shop_png

    report = {
        "label": args.label,
        "root": args.root,
        "probeCount": len(judged),
        "mismatchCount": len(mismatches),
        "mismatches": mismatches,
        "probes": judged,
        "note": "屋檐点要求脚下落在可见地面且可走；基座点要求画面上是墙/水/桶且不可走。颜色只作记录，结论以叠图目视为准。",
    }
    with open(os.path.join(args.out, "visual.json"), "w", encoding="utf8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps({"label": args.label, "probes": len(judged), "mismatches": len(mismatches),
                      "ids": [m["id"] for m in mismatches]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
