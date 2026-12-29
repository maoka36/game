# g1 巡逻接触审计

只测固定提交，不改游戏源码。旧版与新版分开跑、分开记。

## 固定提交

- 旧版：`90b05bb3f46b8607a6ca1fd75600937810ff02f9`
- 新版：`815ede43137250de25d8a6c21568153b313ec3f4`

## 复现

```bash
git worktree add /tmp/street-audit/old 90b05bb3f46b8607a6ca1fd75600937810ff02f9
git worktree add /tmp/street-audit/new 815ede43137250de25d8a6c21568153b313ec3f4

node --import ./docs/collab/p1/street-audit/g1/register.mjs \
  ./docs/collab/p1/street-audit/g1/run.mjs \
  --root /tmp/street-audit/old --label old \
  --out ./docs/collab/p1/street-audit/g1/old --seed 20261230

node --import ./docs/collab/p1/street-audit/g1/register.mjs \
  ./docs/collab/p1/street-audit/g1/run.mjs \
  --root /tmp/street-audit/new --label new \
  --out ./docs/collab/p1/street-audit/g1/new --seed 20261230
```

种子 `20261230`。每版 57 个相位 × 7 个动作 × 2 个步长 = 798 次。动作：迎面顶、背后顶、北侧挤、南侧挤、反复穿插、堵路、对话再恢复。

脚本按生产顺序：先走玩家，再推进巡逻。旧版另算绘制偏移，同时比较世界脚点、屏幕脚点、互动点和单步位移。椭圆距用 `hypot(dx, 2*dy)`。

- 旧版穿人：世界椭圆距 < 18，或屏幕椭圆距 < 18
- 新版穿人：起步在 42 之外，随后世界椭圆距 < 41.6
- 卡死：按住方向且位移接近 0 持续 ≥ 2.4 秒，并且八向都走不出 1.2
- 正常驻足：艾琳 `dwelling`，玩家仍能走开
- 等待让行：艾琳 `waiting`，约 1 秒后折返

结果：

- 旧版：[old/REPORT.md](old/REPORT.md)
- 新版：[new/REPORT.md](new/REPORT.md)
