# Group H · 交叉复跑

第一轮复跑时 HEAD `63a016b2cfecc017be705d5d9d2fdfbe632137d9`，当时 D 还没有 `run.mjs`。随后分支到了 `b9c41f1`，D 运行器落地，本组补跑。下列退出码是本组实际跑出来的观察，不是把其他组的通过结论搬过来。原始短日志在 `crosscheck/`。

| 检查 | 命令 | 本组观察 |
|---|---|---|
| A quick-check | `node docs/collab/p1/forge-audit/a/quick-check.mjs` | 退出 0。未知组 Z 失败且未 skip；A 种子 104729 通过；196613 续跑未复用 104729 |
| A prove | `node docs/collab/p1/forge-audit/a/prove.mjs` | 退出 0。resume / holdout / 分块合并 / jobs=2 / 损坏缓存 / 过期缓存 / 异常退出均打印 PASS |
| B run | `node docs/collab/p1/forge-audit/b/run.mjs --quick --seed 104729` | 退出 0。摘要 `passed: true`，`stuckTotal: 0`，熟练交货 `80 → 95`，工钱 15 |
| E boundary | `node docs/collab/p1/forge-audit/e/boundary.mjs` | 退出 0。`mixChecked: 43758`，打印 `findings: 7` |
| F quick | `node docs/collab/p1/forge-audit/f/run.mjs --quick --seed 104729` | 退出 0。摘要 `passed: true`，留出种子 271828，`failedClaims: []` |
| G jam-recovery | `node docs/collab/p1/forge-audit/g/jam-recovery.mjs` | 退出 0。打印 jam 后金币 95、铁 2、钢 0；恢复后金币 203 |
| G wage-compare | `node docs/collab/p1/forge-audit/g/wage-compare.mjs` | 退出 0。实装报价皮 98 / 木 108。14/24 是脚本里的假设净工钱，不是已写入存档的规则 |
| C run | `node docs/collab/p1/forge-audit/c/run.mjs --quick --seed 104729 --samples 8` | 先 `npm run build`。退出 0。8 条触控/鼠标/直接函数/取消/转屏 `mismatchCount: 0` |
| D run | `node docs/collab/p1/forge-audit/d/run.mjs --quick --seed 104729 --samples 8` | 退出 0。摘要 `passed: true`，定向 `failed: 2` 且 `unexpected: 0`。两条 knownFailures：寄售部分写入后金币已加、剑仍在仓库；首单部分写入后金币 95、剑仍 reserved、无收据 |

B/F/C 的 quick 通过，不能覆盖本组事务层四条反例。那些反例用真实 `commitForgedSword` / `applyItemDestination` 另跑，见 `crosscheck/tx-repro.json`。

E 复跑打印的 7 条里，本组又用真实规则入口核对了最低重量损耗：`6` 铁 `4` 钢坯重 14，预览可交，`trimmedScrap: 0.4` 后重量 13.6，交货 `tooLight`。手记 `bookPlans` 预览把 `grip` 写成订单握法，见 `recipe-book.js` 约 38–40 行。

寄售部分写入由本组独立复现，不用 D 的 harness：`node docs/collab/p1/forge-audit/h/consign-partial-write.mjs`。盘上金币 163、剑仍 `warehouse`，重试 `duplicate_op`。
