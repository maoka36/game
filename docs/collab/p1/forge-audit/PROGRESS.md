# P1 锻造审计进度

干净检出总控复跑。起点分支 `grok/p1-forge-audit`，HEAD `5b8ed1775552ec1a6bf223fc727c1fab37e54510`。祖先 `1e7dce17cdefd44d386be7da1016b1768c396344` 已确认。未改正式玩法或数值。

共享命令耗时：

| 命令 | 退出码 | 耗时 | 说明 |
|---|---:|---:|---|
| `node docs/collab/p1/forge-audit/a/quick-check.mjs` | 0 | 0.555 s | 未知组失败且未 skip；196613 续跑未复用 104729 |
| `node docs/collab/p1/forge-audit/run.mjs --quick --seed 104729` | 1 | 28.835 s | A/B/C/E/F/G 通过；D/H 为已知发现 |
| `node docs/collab/p1/forge-audit/run.mjs --full --seed 104729` | 1 | 276.383 s | A/B/C/F/G 通过；D/H 已知发现；E 为 `missing_json` |
| 同上 `--full --resume`（C 产物仍在树上） | 1 | 276.927 s | 代码哈希已变，八组都未 `resumed` |
| `--quick --resume`（删掉本轮 `c/results/suite-*.json` 后） | 1 | 0.328 s | A/B/C/E/F/G `resumed: true`；D/H 仍重跑并失败 |

准备：`npm ci`、`npm run build`、安装 Playwright。组 C 使用本机 Chrome。

## 各组

| 组 | 最新提交 | 样本量 | 耗时 | 实际结果 | 缺口 |
|---|---|---|---|---|---|
| A | `f92bb6876a7f8be2e52e7d307e1366de3e6077ad` | quick-check；共享 quick 8 / full 64 | quick-check 0.555 s；共享 full 中 A 缓存约 1 s 内落地 | 通过。退出 0 | 未再跑 `a/prove.mjs` 全套证明 |
| B | `15cb5c2ca6830e431ed1a43b7ba3302098be3188` | 共享 quick 8×12 策略；共享 full 64×12。组内记录 full 10000 与留出 271828 | 本组 quick 0.161 s；共享 full 中 B 约 1 s | 通过。退出 0。quick 上 12 策略均交货，卡死 0。白亮入水 8/8 炸刃仍合格 | 总控未重跑每策略 10000 与留出 271828 的 10000。未用真手指重放 12 策略 |
| C | `5b8ed1775552ec1a6bf223fc727c1fab37e54510` | quick 8；full 64（含 20 条点名用例） | 含在共享 quick 28.8 s / full 276 s 内；full 大部分时间在 C | 通过。`mismatchCount` 空，64 条 `passed` | 真机、系统真正切后台、恰好 220 ms、首单后自由锻造第二把剑未做。后台蓄锤用例按“与预测一致”记通过，发现仍见 `c/FINDINGS.md` |
| D | `0878b1b71b9cee3af4433eeed73fc5909d118371` | 定向 16 例；共享 quick 随机 8；共享 full 随机 64。组内记录随机 100000 | 定向 0.137 s，退出 1。`d/run.mjs --quick` 0.168 s，退出 0 但 `passed: false` | 失败。定向 14 过 2 败：寄售半写入、首单半写入。随机 8/64 未见新坏轨迹 | 总控未重跑 `d/random.mjs --n 100000`。换种子 196613/271828 的定向未在本轮重跑 |
| E | `fa66db241ecde3b317cebbdab7d3994e890157a2` | boundary 43758；共享 quick 8；组 E full 64 + census 43758；`mix.mjs` 43758 | boundary 0.073 s 退出 0。`mix.mjs` 7.762 s 退出 0。组 E full 重定向 0.289 s 退出 0。共享 `--full --group E` 0.325 s 退出 1 | 直接跑通过。共享 quick 通过。共享 full 失败，原因是摘要被管道截成 65536 字节，`missing_json` | 共享 full 不能收齐 E 的大摘要。`preview-grip.py` 未重跑。未把 43758 把剑都走 `commitForgedSword` |
| F | `3fbf184bd5f09da7aef68e68b62948ca0d1e9055` | 共享 quick 8 / full 64；组内留出 271828 与三套试算 | 含在共享命令内 | 通过。退出 0 | 未重跑组内全部留出种子明细。真人留存、`easy: false`、`luck > 0`、第二把剑未做 |
| G | `e74c8d2b32d16b129b0eba6000427bfc1168b8a1` | jam-recovery 一条最短断料/恢复；wage-compare 一条报价对照；共享 quick 8 / full 64 | jam 0.087 s 退出 0。wage 0.049 s 退出 0 | 通过。jam 后金币 95、铁 2、钢 0；出城补料后可再锻 8 铁 2 钢。实装报价皮 98 / 木 108 | 北门到矿营/前哨的步行距离未在浏览器里走。梅芙供料与净工钱 14/24 仍是假设，未实装 |
| H | `640b870e8bc6bab8277b76c4f892778e2e9e2385` | 协议反例 + quick 8 / full 64 边界样本 | `h/run.mjs --quick` 0.090 s，退出 0 但 `passed: false`。寄售半写入脚本 0.050 s，退出 0（脚本以复现撕裂为成功） | 失败。6 条协议反例仍在，其中 4 条高优先级：伪造 `evalRes`、未知订单回落、未知材料成剑、`committedOps` 64 条重放 | 总控未重跑 H 浏览器脚本。219 ms 鼠标样本仍标未完成。柜台 UI 是否走到 H1/H3/H6 仍是推断 |

## 本轮复现命令

| 命令 | 退出码 | 耗时 |
|---|---:|---:|
| `node docs/collab/p1/forge-audit/d/targeted.mjs` | 1 | 0.137 s |
| `node docs/collab/p1/forge-audit/h/consign-partial-write.mjs` | 0 | 0.050 s |
| `node docs/collab/p1/forge-audit/e/boundary.mjs` | 0 | 0.073 s |
| `node docs/collab/p1/forge-audit/b/run.mjs --quick --seed 104729` | 0 | 0.161 s |
| `node docs/collab/p1/forge-audit/g/jam-recovery.mjs` | 0 | 0.087 s |

`h/consign-partial-write.mjs` 在盘上金币增加且剑仍为 `warehouse` 时退出 0，表示反例复现成功。
