# P1 锻造审计报告

干净检出并修好运行器后复跑。下面三条最影响 P1。标签：有证据。

## 1. 寄售和布兰首单会先入账、后改归属

半写入后读档：金币已加，剑还在仓库或仍 `reserved`。寄售再试返回 `duplicate_op`，剑继续留在仓库。首单再交可以补收据，但中间态已经把钱和剑拆开。

建议：`recordCash` 与归属/收据放进同一次持久化；失败整笔回滚。已撕裂的档要能对账。

反例：[d/FINDINGS.md](d/FINDINGS.md) · [d/results/targeted.json](d/results/targeted.json) · [h/consign-partial-write.mjs](h/consign-partial-write.mjs) · [h/crosscheck/consign-partial-write-repro.json](h/crosscheck/consign-partial-write-repro.json) · [h/crosscheck/d-partial-write-repro.json](h/crosscheck/d-partial-write-repro.json)

## 2. 布兰首单收下坏剑并付 15 金

交货只看成形、双手、重量 14–18、纯钢 ≥ 4。白亮入水、跳过教学、不吹深渣、卷刃、柄歪，柜台仍收。布兰会说实话，付款不看品质。

建议：先决定首单是“做成双手剑就给钱”，还是裂口/炸刃/严重歪柄要拒收。若保持现状，界面不要暗示这些手法会丢工钱。

反例：[b/FINDINGS.md](b/FINDINGS.md) · [b/full-summary.json](b/full-summary.json) · [b/HOLDOUT.md](b/HOLDOUT.md)

## 3. 铁砧预览按重量 14 报达标，成品重 13 被拒收

城内新档能做的破壳重剑配比是 `6` 铁 `4` 钢。配料预览写重量 **14**、硬条件 **达标 · 总价 184 金**。拨渣并出炉后，界面成品重 **13**，破壳重剑单显示 **太轻拒收：低于此单要求的最低重量**，按钮只剩「留在货架上」。

建议：预览改用交货同一套成品重量，或在预览里写明去渣后可能掉到 14 以下。不要让玩家按达标提示去打这把城内唯一重剑料。

反例：[e/PREVIEW-UI.md](e/PREVIEW-UI.md) · [e/preview-ui-result.json](e/preview-ui-result.json) · [e/preview-ui/preview-6iron-4steel.png](e/preview-ui/preview-6iron-4steel.png) · [e/preview-ui/finished-delivery.png](e/preview-ui/finished-delivery.png) · [e/BOUNDARY.md](e/BOUNDARY.md)

---

## 复现输入

仓库根目录。种子除非另写，均为 `104729`。

**共享**

```sh
node docs/collab/p1/forge-audit/run.mjs --quick --seed 104729
node docs/collab/p1/forge-audit/run.mjs --full --seed 104729 --resume
```

本轮：quick 退出 1，27.34 s；full `--resume` 退出 1，271.115 s。非零来自 D/H 已知发现。组 E 在 full 下 `passed: true`，`census.checked` 43758。随后再跑同一条 full `--resume`，退出 1，0.559 s，A/B/C/E/F/G 命中缓存。

**三条首屏问题**

1. 半写入  
   - `node docs/collab/p1/forge-audit/d/targeted.mjs`  
     输入：仓库剑 `consign:guild`，`recordCash` 落盘后第二次归属写入失败，再读档。实际：金币增加，归属仍 `warehouse`，重试 `duplicate_op`。  
   - 首单：完成布兰剑 → 签名 → `deliverCommission` → 加工费落盘、回执和 `sold:bran` 未写入 → 读档。实际：金币 80→95，剑仍 `reserved`，无回执。  
   - `node docs/collab/p1/forge-audit/h/consign-partial-write.mjs`  
     输入：寄售开始后第 2 次 `localStorage.setItem` 抛 `QuotaExceededError`。

2. 坏剑仍交货  
   - `node docs/collab/p1/forge-audit/b/run.mjs --quick --seed 104729`  
     输入：客料四铁六钢，双手破甲，策略 `quench_white` 样本 0，序列 `7066b854`。实际：炸刃，韧性约 11.3，仍合格。  
   - 同命令策略 `skip_tutorial` 样本 0，序列 `f8a2f83d`：裂口，仍合格。  
   - 熟练对照：金币 80→95，归属 `sold:bran`。

3. 预览 14、成品 13  
   - 界面记录见 [e/PREVIEW-UI.md](e/PREVIEW-UI.md)。  
     输入：订单 `heavyBreaker`，配比 `{iron:6, steel:4}`，剑型 `armorPiercer`，柄 `leather`。  
     预览：重量 14，硬条件达标，总价 184 金。  
     拨掉 1 块灰渣后台上重量 13.6。  
     出炉：拨渣 2 块、回炉 1 次，成品重 13，拒收理由 `tooLight`。  
   - 规则对照：`node docs/collab/p1/forge-audit/e/boundary.mjs`，`trim: 0.4` 后重 13.6，`tooLight`。

**伪造 `evalRes`：API 有证据，当前柜台 UI 走不到**

- API 复现：`node docs/collab/p1/forge-audit/h/run.mjs --quick --seed 104729 --samples 8`  
  输入 `fake-evalRes-heavy`：单手剑 `iron 8 + steel 2`，`orderId: heavyBreaker`，伪造 `{eligible:true, base:168, tip:16, total:184}`。诚实判定 `needTwoHand`。实际 `paid: 184`，金币 80→264，归属 `sold:bran`。标签：有证据。  
- 柜台 UI：`docs/collab/gemini/world/src/counter-overlay.js` 在确认交货时重算 `evaluateCraftOrder`，`latestEval.eligible` 为假则直接返回，不会把伪造结论交给 `applyItemDestination`。当前柜台点击路径走不到这条 API。标签：有证据（UI 重算）；“玩家能靠柜台点出 184 金”不成立。  
- 未知订单 `orderId: "nope"` 回落白羽单，同样是 API 反例。柜台传入的是当前纸票的真实 `orderId`。

**其他有证据**

- `node docs/collab/p1/forge-audit/e/mix.mjs`：43758。预览合格、损耗 0.4 后不合格 924 次。
- `node docs/collab/p1/forge-audit/g/jam-recovery.mjs`：首单后连续两次自由锻造 `8` 铁 `2` 钢，城内铁 2、钢 0。恢复要离开王都。
- `node docs/collab/p1/forge-audit/g/wage-compare.mjs`：实装巡防报价皮 98 / 木 108。净工钱 14/24 是脚本假设。
- H 其余高优先级：未知材料成剑且不扣料；`committedOps` 只留 64 条后旧 opId 可再铸。见 [h/FINDINGS.md](h/FINDINGS.md)。
- 组 C 后台蓄锤：390×844，假装页面隐藏再松手，可落成重锤。见 [c/FINDINGS.md](c/FINDINGS.md)。

代码位置：寄售 `docs/collab/gemini/world/src/forge-tx.js` 约 266–288 行；首单 `bran-commission.js` 的 `deliverCommission`；交货信任 `evalRes` 见 `forge-tx.js` `applyItemDestination`；柜台重算见 `counter-overlay.js` 确认交货一段。

## 仅推断

- 开局锻造写死双手，首单事务接受单手外形并卡在 `ready`，当前开局 UI 可能走不到。
- 未知材料在当前十格 UI 上选不到。事务层仍接受。
- 手记 `bookPlans` 把预览握法写成订单握法。未在浏览器里点手记核对。
- 梅芙净工钱 14/24、一次客供八铁二钢、可回收材料，都是对照假设。实装里梅芙只写引导旗，不供金属；巡防仍按 98/108 全额报价。

## 未完成

- 真机 Android / iOS / B 站容器。
- 系统真正把页面切到后台，而不是脚本改 `document.hidden`。
- 恰好 220 ms 按下；H 的 219 ms 鼠标样本不能证明手指短于阈值。
- 总控未重跑 B 每策略 10000、B 留出 271828 的 10000、D 随机 100000、A `prove.mjs`、H `browser.py`、`preview-grip.py`。本轮也未重跑上一轮的五条点名脚本。
- 北门走到灰烬前哨 / 矿营露头的实际路程。
- 真人留存、`easy: false` 后续炉、`luck > 0`、首单后的自由锻造第二把剑。
- 本轮未再开浏览器重做 `e/preview-ui.py`；界面结论沿用已入库的 `e/PREVIEW-UI.md` 与截图。

未改正式玩法、数值、剧情、素材、根入口、存档或配置。
