"""Build an isolated chapter sampler from local test saves, never from a player's profile.

Inputs: directory containing watch_light.save, mill.json, lamplit.json and finished.json
from the corresponding test runs. The last two entries are synthetic late-game fixtures.
Run from the repository root after 'npm run build:story'.
"""
import argparse
import json
from copy import deepcopy
from pathlib import Path


def scenes(folder):
    def get(name):
        s = json.loads((folder / name).read_text())
        if s["nextBlade"] != "roam":
            raise ValueError("Expected an active campaign in " + name)
        s["social"]["smallGuild"]["name"] = "街灯公会"
        return s

    sword = get("watch_light.save")
    sword["workshop"].pop("draft", None)
    door = get("mill.json")
    door["location"].update(area="shop", x=240, y=428)
    door["road"].update(seen=[2, 3])
    cart = get("mill.json")
    cart["location"].update(x=541, y=2321, overworldPos={"x": 541, "y": 2321})
    cart["road"].update(delay=True, seen=[2, 4])
    mine = get("lamplit.json")
    mine["location"].update(area="mine", x=122, y=123, overworldPos={"x": 1690, "y": 1960})
    mine["road"]["seen"].append(6)
    camp = get("mill.json")
    camp["location"].update(x=1495, y=2685, overworldPos={"x": 1495, "y": 2685})
    kit = get("finished.json")
    kit["location"].update(area="shop", x=204, y=352)
    kit["road"]["fires"] = {key: {"seen": True} for key in ("mill", "ford", "pit", "keep")}
    kit["forge"]["armorUnlocked"] = True
    kit["social"]["guardBracer"]["done"] = True
    kit["social"]["armorItems"].append({"name": "活动护臂", "def": 4, "makerMark": kit["smith"]["makerMark"]})
    desk = get("finished.json")
    desk["location"].update(area="shop", x=292, y=424)
    desk["road"]["newcomer"] = "teach"
    desk["neighbors"].update(engaged=True, shared=True, partner="potter",
                             home=dict(who="potter", shift="evening"), guild="lamp", chair="lamp",
                             lion=True, finn=True, lit=True, potter=True, nora=True, lea=True)
    escort = sword["lea"]["deliveredItemId"]
    desk["lea"] = sword["lea"]
    desk["items"][escort] = sword["items"][escort]
    desk["social"]["smallGuild"].update(bigGuildCoopDone=True, bigGuildInvited=True)
    # Provide clearly labelled stock solely for testing the three real hand-ins.
    templates = {b.get("owner"): b for b in sword["items"].values() if b.get("grip")}
    for seq, (id_, label, model, steel) in enumerate((
        ("patrol", "巡防剑", "sold:hark", 2), ("keep", "前哨重剑", "sold:bran", 6),
        ("ford", "护车剑", "sold:hark", 4),
    ), start=4):
        item = "sw-forged-sample-" + id_
        blade = deepcopy(templates[model])
        for field in ("commissionOrderId", "suppliedBy", "suppliedCounts", "suppliedMaterialCost"):
            blade.pop(field, None)
        blade.update(itemId=item, owner="warehouse", firstWielder=None, forgeSeq=seq,
                     label="试用 · " + label, customName="试用 · " + label)
        if steel != blade["pureSteel"]:
            blade.update(steel=steel, pureSteel=steel, steelEquiv=steel,
                         materialCost=60 + 12 * steel, materialCounts={"iron": 10 - steel, "steel": steel},
                         weight=blade["weight"] + steel - blade["pureSteel"])
            blade["technique"]["finalWeight"] = blade["weight"]
        desk["items"][item] = blade
        desk["forge"]["forgeCount"] = seq
    return dict(door=door, anvil=sword, cart=cart, pit=mine, camp=camp, kit=kit, desk=desk)


def build(samples, target):
    module = '<script type="module">'
    key = 'storageKey:`forge_next_play_v1`'
    src = Path("dist/next-play/index.html").read_text()
    if src.count(key) != 1 or src.count(module) != 1:
        raise ValueError("Expected exactly one unvoiced campaign entry and storage key")
    menu = Path(__file__).with_name("chapters.html").read_text()
    code = Path("capital/next-blade/road/firelight.js").read_text().replace("export function firelight", "function firelight")
    data = json.dumps(samples, ensure_ascii=True, separators=(",", ":")).replace("<", r"\u003c")
    src = src.replace(key, "storageKey:globalThis.__hearthSlot")
    src = src.replace(module, menu.replace("/*FIRE*/", code).replace("/*SAVES*/", data))
    if "forge_next_play_v1" in src or "forge_voice_trial_v3" in src:
        raise ValueError("Unsafe storage key in review build")
    target.write_text(src)


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("folder", type=Path)
    args.add_argument("target", type=Path)
    options = args.parse_args()
    build(scenes(options.folder), options.target)
