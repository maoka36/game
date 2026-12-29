# Grok round2 进度

分支：`grok/p01-economy`  
只写 `docs/collab/grok/round2/`。  
基线：已发布源码 `0fd0a2a`，运行时 `9ab0700`。对照提交 `bc02009` 的差异另见 `results/BASELINE_DIFF.md`。

## 起步

- Node：v22.24.0
- 命令：`node docs/collab/grok/round2/check-baseline.mjs`
- 退出码：0
- `node capital/tests/order-economy.mjs` 与 `docs/collab/p01/reference/order-economy.json` 逐字段一致
- 九材料、43758、轻铁 18、精钢 4、巡防 98/108、订金 35、续单 144/109、四钢凡品寄售 124

## 任务状态

| 项 | 状态 | 复验命令 | SHA |
|---|---|---|---|
| 基线 | 通过 | `node docs/collab/grok/round2/check-baseline.mjs` | 待提交 |
| A1 | 通过 | `node docs/collab/grok/round2/groups/A/run.mjs --quick` | 待提交 |
| A2 | 通过 | 同上 | 待提交 |
| A3 | 通过 | 同上 | 待提交 |
| A4 | 通过 | 同上 | 待提交 |
| B1 | 通过 | `node docs/collab/grok/round2/groups/B/run.mjs --quick` | 待提交 |
| B2 | 通过 | 同上 | 待提交 |
| B3 | 通过 | 同上 | 待提交 |
| B4 | 通过 | 同上 | 待提交 |
| C1 | 通过 | `node docs/collab/grok/round2/groups/C/run.mjs --quick` | 待提交 |
| C2 | 通过 | 同上 | 待提交 |
| C3 | 通过 | 同上 | 待提交 |
| C4 | 通过 | 同上 | 待提交 |
| D1–D4 | 未开始 | | |
| E1–E4 | 未开始 | | |
| F1–F4 | 未开始 | | |
| G1–G4 | 未开始 | | |
| H1–H4 | 未开始 | | |
| I1–I4 | 未开始 | | |

下一断点：提交 A/B/C 后做 F，再做 D/E/G/H，最后 I。
