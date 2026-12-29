# 停步卡脚：原因和换法（正式版等 Codex 换）

- **原因一**：莱恩、艾拉、芬恩、莉雅、布兰“侧面站定”的那张图，腿停在脚跟刚落地的一步（当初拼图时漏了腿）。莱恩站一秒多会转回正面，其余人会一直劈着腿。
- **原因二**：掌柜慢走时，跟在后面的布兰、莉雅走一帧停一帧，脚来回收，看起来是卡着滑行。
- **正式版换两处**
  1. `docs/collab/claude/pixel/art/people.png` 覆盖 `capital/pixel/art/people.png`。只变了五格（`*_side`），`people.json` 不用动，格子和锚点照旧，表情贴片不受影响。
  2. `capital/royal/play/pixel-district.js` 的 `createFollower`：照 `docs/collab/claude/royal/play/pixel-district.js` 改两个数，跟随速度改成 `Math.min(d > 60 ? 230 : 172, Math.max(16, d * 14))`，停步距离 `d < 2` 改成 `d < 0.5`。
- **检查**：`node docs/collab/claude/pixel/test-stop.mjs [图集目录] [街区脚本]`。旧版 17 项不过，新版 23 项全过。在正式版 `bc02009` 的临时副本里按这两处改过，艾拉带布兰走停三轮，没有报错。
- 重做站姿：`python pixel/tools/stand.py pixel/tools/raw --write`。
