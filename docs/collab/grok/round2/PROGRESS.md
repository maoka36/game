# Grok round2 进度

分支：`grok/p01-economy`  
只写 `docs/collab/grok/round2/`。  
基线：已发布源码 `0fd0a2a`，运行时 `9ab0700`。对照 `bc02009` 见 `results/BASELINE_DIFF.md`。

## 起步

- Node：v22.24.0
- `node docs/collab/grok/round2/check-baseline.mjs` 退出码 0
- `node capital/tests/order-economy.mjs` 与 reference 一致

## 任务状态

| 项 | 状态 | 复验命令 | SHA |
|---|---|---|---|
| 基线 | 通过 | `node docs/collab/grok/round2/check-baseline.mjs` | `9710514` |
| A1 | 通过 | `node docs/collab/grok/round2/groups/A/run.mjs --quick` | `9710514` |
| A2 | 通过 | 同上 | `9710514` |
| A3 | 通过 | 同上 | `9710514` |
| A4 | 通过 | 同上 | `9710514` |
| B1 | 通过 | `node docs/collab/grok/round2/groups/B/run.mjs --quick` | `9710514` |
| B2 | 通过 | 同上 | `9710514` |
| B3 | 通过 | 同上 | `9710514` |
| B4 | 通过 | 同上 | `9710514` |
| C1 | 通过 | `node docs/collab/grok/round2/groups/C/run.mjs --quick` | `9710514` |
| C2 | 通过 | 同上 | `9710514` |
| C3 | 通过 | 同上 | `9710514` |
| C4 | 通过 | 同上 | `9710514` |
| D1 | 通过 | `node docs/collab/grok/round2/groups/D/run.mjs --full --seed 104729` | `75586dc` |
| D2 | 通过 | 同上 | `75586dc` |
| D3 | 通过 | 同上 | `75586dc` |
| D4 | 通过 | 同上 | `75586dc` |
| E1 | 通过 | `node docs/collab/grok/round2/groups/E/run.mjs --full --seed 104729` | `75586dc` |
| E2 | 通过 | 同上 | `75586dc` |
| E3 | 通过 | 同上 | `75586dc` |
| E4 | 通过 | 同上 | `75586dc` |
| F1 | 通过 | `node docs/collab/grok/round2/groups/F/run.mjs --full --seed 104729` | `75586dc` |
| F2 | 通过 | 同上 | `75586dc` |
| F3 | 通过 | 同上 | `75586dc` |
| F4 | 通过 | 同上 | `75586dc` |
| G1 | 通过 | `node docs/collab/grok/round2/groups/G/run.mjs --full --seed 104729` | `75586dc` |
| G2 | 通过 | 同上 | `75586dc` |
| G3 | 通过 | 同上 | `75586dc` |
| G4 | 通过 | 同上 | `75586dc` |
| H1 | 通过 | `node docs/collab/grok/round2/groups/H/run.mjs --full --seed 104729` | `75586dc` |
| H2 | 通过 | 同上 | `75586dc` |
| H3 | 通过 | 同上 | `75586dc` |
| H4 | 通过 | 同上 | `75586dc` |
| I1 | 通过 | `node docs/collab/grok/round2/groups/I/run.mjs --full --seed 104729` | `a62a3c7` |
| I2 | 通过 | 同上 | `a62a3c7` |
| I3 | 通过 | 同上 | `a62a3c7` |
| I4 | 通过 | 同上 | `a62a3c7` |

统一入口：

```sh
node docs/collab/grok/round2/run.mjs --quick --seed 104729
node docs/collab/grok/round2/run.mjs --full --seed 104729
```

两次退出码均为 0。36 项均通过。
