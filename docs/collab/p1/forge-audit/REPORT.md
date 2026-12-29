# P1 锻造审计报告

干净检出 `grok/p1-forge-audit` @ `5b8ed1775552ec1a6bf223fc727c1fab37e54510`。下面三条最影响 P1。标签：有证据。

## 1. 寄售和布兰首单会先入账、后改归属

半写入后读档：金币已加，剑还在仓库或仍 `reserved`。寄售再试返回 `duplicate_op`，剑继续留在仓库。首单再交可以补收据，但中间态已经把钱和剑拆开。

建议：`recordCash` 与归属/收据放进同一次持久化；失败整笔回滚。已撕裂的档要能对账。

反例：[d/FINDINGS.md](d/FINDINGS.md) · [d/results/targeted.json](d/results/targeted.json) · [h/consign-partial-write.mjs](h/consign-partial-write.mjs) · [h/crosscheck/consign-partial-write-repro.json](h/crosscheck/consign-partial-write-repro.json) · [h/crosscheck/d-partial-write-repro.json](h/crosscheck/d-partial-write-repro.json)

## 2. 布兰首单收下坏剑并付 15 金

交货只看成形、双手、重量 14–18、纯钢 ≥ 4。白亮入水、跳过教学、不吹深渣、卷刃、柄歪，柜台仍收。布兰会说实话，付款不看品质。

建议：先决定首单是“做成双手剑就给钱”，还是裂口/炸刃/严重歪柄要拒收。若保持现状，界面不要暗示这些手法会丢工钱。

反例：[b/FINDINGS.md](b/FINDINGS.md) · [b/full-summary.json](b/full-summary.json) · [b/HOLDOUT.md](b/HOLDOUT.md)

## 3. 交货层信任调用方结论，未知订单号会落到白羽单

`applyItemDestination` 可按调用方传入的 `evalRes` 付款。单手 `8` 铁 `2` 钢剑配 `heavyBreaker` 并伪造合格，实付 184 金。`orderId: "nope"` 解析成白羽单，付给莉雅 138 金。

建议：交货层按真实订单和物品重算；未知订单号直接失败。

反例：[h/FINDINGS.md](h/FINDINGS.md) · [h/crosscheck/tx-repro.json](h/crosscheck/tx-repro.json) · [h/samples.json](h/samples.json)

---

## 复现输入

仓库根目录。种子除非另写，均为 `104729`。

**共享**

```sh
node docs/collab/p1/forge-audit/a/quick-check.mjs
node docs/collab/p1/forge-audit/run.mjs --quick --seed 104729
node docs/collab/p1/forge-audit/run.mjs --full --seed 104729 --resume
```

本轮：quick 退出 1，28.835 s；full 退出 1，276.383 s。quick 的非零来自 D/H 已知发现。full 另有组 E 摘要被截断。

**三条首屏问题**

1. 半写入  
   - `node docs/collab/p1/forge-audit/d/targeted.mjs`  
     输入：仓库剑 `consign:guild`，`recordCash` 落盘后第二次归属写入失败，再读档。实际：金币增加，归属仍 `warehouse`，重试 `duplicate_op`。  
   - 首单：完成布兰剑 → 签名 → `deliverCommission` → 加工费落盘、回执和 `sold:bran` 未写入 → 读档。实际：金币 80→95，剑仍 `reserved`，无回执。  
   - `node docs/collab/p1/forge-audit/h/consign-partial-write.mjs`  
     输入：寄售开始后第 2 次 `localStorage.setItem` 抛 `QuotaExceededError`。本轮盘上金币 80→163，归属仍 `warehouse`，寄售记录 0，重试 `duplicate_op`。

2. 坏剑仍交货  
   - `node docs/collab/p1/forge-audit/b/run.mjs --quick --seed 104729`  
     输入：客料四铁六钢，双手破甲，策略 `quench_white` 样本 0，序列 `7066b854`。实际：炸刃，韧性 11.3，`eligible: true`，仍可走 15 金。  
   - 同命令策略 `skip_tutorial` 样本 0，序列 `f8a2f83d`：裂口，韧性 12，仍合格。  
   - 熟练对照：金币 80→95，归属 `sold:bran`。

3. 伪造交货 / 未知订单  
   - `node docs/collab/p1/forge-audit/h/run.mjs --quick --seed 104729 --samples 8`  
     输入 `fake-evalRes-heavy`：单手剑 `iron 8 + steel 2`，`orderId: heavyBreaker`，伪造 `{eligible:true, base:168, tip:16, total:184}`。诚实判定 `needTwoHand`。实际 `paid: 184`，金币 80→264，归属 `sold:bran`。  
     输入 `unknown-order-fallback`：`orderId: "nope"`，可交莉雅的 `8` 铁 `2` 钢单手剑，重量 12。实际解析成 `order-white-feather-01`，付 138 金，归属 `sold:lea`。

**其他本轮复跑、有证据**

- `node docs/collab/p1/forge-audit/e/boundary.mjs`：`mixChecked: 43758`，`findings: 7`。破壳重剑 `counts={iron:6,steel:4}`，双手，皮缠柄，预览重 14 合格；`trim: 0.4` 后重 13.6，`tooLight`。见 [e/BOUNDARY.md](e/BOUNDARY.md)、[e/PREVIEW-UI.md](e/PREVIEW-UI.md)。
- `node docs/collab/p1/forge-audit/e/mix.mjs`：43758。预览合格、损耗 0.4 后不合格 924 次；城内库存能做且损耗 0 合格的破壳重剑只有 `6` 铁 `4` 钢。
- `node docs/collab/p1/forge-audit/g/jam-recovery.mjs`：首单后连续两次自由锻造 `8` 铁 `2` 钢。断料后金币 95、铁 2、钢 0。城内市场不补料。恢复要离开王都取前哨/矿营材料。见 [g/jam-recovery.sample.json](g/jam-recovery.sample.json)。
- `node docs/collab/p1/forge-audit/g/wage-compare.mjs`：实装巡防报价皮 98 / 木 108，货架木柄剑实付 108。净工钱 14/24 是脚本假设。
- H 其余高优先级：十格 `unobtanium` 仍成剑且轻铁不扣；仓库 2000 轻铁提交 `op-0`…`op-65` 后重放 `op-0` 再次成功。见 [h/FINDINGS.md](h/FINDINGS.md)。
- 组 C 后台蓄锤：390×844，铁砧按下后假装页面隐藏再松手，可落成重锤。见 [c/FINDINGS.md](c/FINDINGS.md)。本轮共享 full 把该条记为与预测一致，没有把它打成运行失败。

代码位置：寄售 `docs/collab/gemini/world/src/forge-tx.js` 约 266–288 行；首单 `bran-commission.js` 的 `deliverCommission` 先 `recordCash` 再 `mutateWorld`；交货信任 `evalRes` 见 `forge-tx.js` `applyItemDestination`；未知订单 `forge-data.js` `getOrderSpecById`。

## 仅推断

- 柜台 UI 会重算订单，伪造 `evalRes` 在当前柜台点击路径上可能走不到。API 仍接受。
- 开局锻造写死双手，首单事务接受单手外形并卡在 `ready`，当前开局 UI 可能走不到。
- 未知材料在当前十格 UI 上选不到。事务层仍接受。
- 手记 `bookPlans` 把预览握法写成订单握法。未在浏览器里点手记核对。
- 梅芙净工钱 14/24、一次客供八铁二钢、可回收材料，都是对照假设。实装里梅芙只写引导旗，不供金属；巡防仍按 98/108 全额报价。

## 未完成

- 真机 Android / iOS / B 站容器。
- 系统真正把页面切到后台，而不是脚本改 `document.hidden`。
- 恰好 220 ms 按下；H 的 219 ms 鼠标样本不能证明手指短于阈值。
- 总控未重跑 B 每策略 10000、B 留出 271828 的 10000、D 随机 100000、A `prove.mjs`、H `browser.py`、`preview-grip.py`。
- 北门走到灰烬前哨 / 矿营露头的实际路程。
- 真人留存、`easy: false` 后续炉、`luck > 0`、首单后的自由锻造第二把剑。
- 共享 `--full` 收齐组 E 摘要。直接重定向已证明组 E full 自身通过。
- `--resume` 在组 C 写下新的 `suite-*.json` 之后会因代码哈希变化而整组重算。

未改正式玩法、数值、剧情、素材、根入口、存档或配置。
