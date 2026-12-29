# 复验日志

## 起步

- 日期：2026-12-28
- Node：v22.24.0
- 分支起点：`grok/p01-economy` @ `582805a`
- `git fetch --all`：本分支远端无新提交；`origin/main` 到 `bc02009`；DeepSeek 仅有任务单，无计算结果目录

### 基线

```
node capital/tests/order-economy.mjs
node docs/collab/grok/round2/check-baseline.mjs
```

退出码 0。checked 43758。与 reference 一致。

### 分批

| 批次 | 命令 | 退出码 | SHA |
|---|---|---|---|
| A/B/C | `groups/{A,B,C}/run.mjs --quick` | 0 | `9710514` |
| D–H full | `groups/{D,E,F,G,H}/run.mjs --full --seed 104729` | 0 | `75586dc` |
| I | `groups/I/run.mjs --quick --seed 104729` | 0 | `a62a3c7` |
| 统一 quick | `node docs/collab/grok/round2/run.mjs --quick --seed 104729` | 0 | `a62a3c7` |
| 统一 full | `node docs/collab/grok/round2/run.mjs --full --seed 104729` | 0 | `a62a3c7` |

full 规模：D 100000，E 100000，H 100000，F 每策略每情景每日程 10000。

### 对照 bc02009

另开工作树跑 `node capital/tests/order-economy.mjs`，与 reference 一致。详见 `BASELINE_DIFF.md`。
