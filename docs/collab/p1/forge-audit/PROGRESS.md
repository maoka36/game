# P1 锻造审计进度

干净检出后先修运行器，再复跑。起点分支 `grok/p1-forge-audit`，修复前 HEAD `4f96df7f09f6a71d0d7b84bc5259afa23e00c2b5`。祖先 `1e7dce17cdefd44d386be7da1016b1768c396344` 仍在。未改正式玩法或数值。

本轮改动只在本目录：共享运行器把组 stdout 收到文件再解析；代码哈希忽略生成结果；组 B/E 在写完摘要后再退出。

共享命令耗时：

| 命令 | 退出码 | 耗时 | 说明 |
|---|---:|---:|---|
| `node docs/collab/p1/forge-audit/a/quick-check.mjs` | 0 | 约 0.6 s | 未知组失败且未 skip；196613 续跑未复用 104729 |
| `node docs/collab/p1/forge-audit/run.mjs --quick --seed 104729` | 1 | 27.34 s | A/B/C/E/F/G 通过；D/H 为已知发现 |
| `node docs/collab/p1/forge-audit/run.mjs --full --seed 104729 --resume` | 1 | 271.115 s | A/B/C/E/F/G 通过；E `census.checked` 43758；D/H 已知发现。首次 full 缓存未命中，`--resume` 只表示允许复用 |
| 同上命令立刻再跑一次 | 1 | 0.559 s | A/B/C/E/F/G `resumed: true`；D/H 重跑并失败。C 的 `suite-*.json` 仍留在树上，代码哈希未变 |

准备：`npm ci`、`npm run build`、安装 Playwright。组 C 使用本机 Chrome。

## 各组

| 组 | 最新提交 | 样本量 | 耗时 | 实际结果 | 缺口 |
|---|---|---|---|---|---|
| A | 本轮未改组脚本；运行器与哈希在总控提交 | quick-check；共享 quick 8 / full 64 | quick-check 约 0.6 s | 通过。退出 0 | 本轮未重跑 `a/prove.mjs` 全套证明 |
| B | 本轮只改摘要写出后的 flush | 共享 quick 8×12 策略；共享 full 64×12。组内记录 full 10000 与留出 271828 | 含在共享命令内 | 通过。共享 full 收到完整摘要，`stuckTotal` 0 | 总控未重跑每策略 10000 与留出 271828 的 10000。未用真手指重放 12 策略 |
| C | `5b8ed1775552ec1a6bf223fc727c1fab37e54510` | quick 8；full 64 | 含在共享 quick 27.3 s / full 271 s 内；full 大部分时间在 C | 通过。`mismatches` 空，64 条 | 真机、系统真正切后台、恰好 220 ms、首单后自由锻造第二把剑未做 |
| D | `0878b1b71b9cee3af4433eeed73fc5909d118371` | 定向 16 例；共享 quick 随机 8；共享 full 随机 64。组内记录随机 100000 | 含在共享命令内 | 失败。`group_failed`。已知半写入仍在 | 总控本轮未重跑 `d/targeted.mjs` 与 `d/random.mjs --n 100000` |
| E | 本轮只改摘要写出后的 flush | 共享 quick 8；共享 full 64 + census 43758 | 含在共享命令内 | 通过。共享 full 读到完整摘要，`passed: true`，`census.checked` 43758 | `preview-grip.py` 未重跑。未把 43758 把剑都走 `commitForgedSword`。界面反例见 `e/PREVIEW-UI.md` |
| F | `3fbf184bd5f09da7aef68e68b62948ca0d1e9055` | 共享 quick 8 / full 64 | 含在共享命令内 | 通过 | 未重跑组内全部留出种子明细。真人留存、`easy: false`、`luck > 0`、第二把剑未做 |
| G | `e74c8d2b32d16b129b0eba6000427bfc1168b8a1` | 共享 quick 8 / full 64 | 含在共享命令内 | 通过。梅芙净工钱仍是假设 | 北门补料路程未在浏览器里走 |
| H | `640b870e8bc6bab8277b76c4f892778e2e9e2385` | 协议反例 + quick 8 / full 64 | 含在共享命令内 | 失败。`group_failed`。事务反例仍在 | 本轮未重跑 H 浏览器脚本。柜台点击路径是否走到伪造 `evalRes`：代码上交货前会重算，不合格直接返回 |

上一轮点名复现（`d/targeted.mjs`、`h/consign-partial-write.mjs`、`e/boundary.mjs`、B quick、`g/jam-recovery.mjs`）仍记录在上一版进度里。本轮以修好后的共享 quick / full 为准。
