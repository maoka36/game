# Group H · 独立交叉样本

基线提交 `1e7dce17cdefd44d386be7da1016b1768c396344` 已包含在当前分支。本组样本写在 `samples.json`，检查入口 `run.mjs`。交叉复跑记录在 `CROSSCHECK.md`。未采用其他组的通过结论。

复跑：

```sh
node docs/collab/p1/forge-audit/h/run.mjs --quick --seed 104729 --samples 8
node docs/collab/p1/forge-audit/run.mjs --quick --group H --seed 104729
```

`run.mjs` 在检查跑完后退出 0，避免总控把非零退出当成 `abnormal_exit` 丢掉摘要。`passed` 仍按独立期望判定。

## 有证据

### H1 交货层信任调用方 `evalRes`（高）

- 复现：`node docs/collab/p1/forge-audit/h/run.mjs --quick --seed 104729 --samples 8`，看 `fake-evalRes-heavy`。
- 代码：`docs/collab/gemini/world/src/forge-tx.js` `applyItemDestination`，约 326–329 行。
- 原始输入：单手剑 `iron 8 + steel 2`，`orderId: heavyBreaker`，伪造 `{eligible:true, base:168, tip:16, total:184}`。诚实判定是 `needTwoHand`。
- 期望：拒收，金币与归属不变。实际：`ok: true`，`paid: 184`，金币 `80 → 264`，归属 `sold:bran`。
- 建议：交货层按真实订单和物品重算，忽略调用方传入的合格结论。
- 副作用：柜台现已自行重算；其他调用方或以后改 UI 仍会踩中。

### H2 未知订单号回落到白羽单（高）

- 复现：同上，看 `unknown-order-fallback`。
- 代码：`docs/collab/gemini/world/src/forge-data.js` `getOrderSpecById` 约 324–329 行；交货走 `applyItemDestination`。
- 原始输入：`orderId: "nope"`，物品为可交莉雅的 `8` 铁 `2` 钢单手剑，重量 `12`。
- 期望：未知订单号拒收。实际：解析成 `order-white-feather-01`，付给莉雅 `138` 金，归属 `sold:lea`。
- 建议：未知 id 返回空，交货失败。
- 副作用：依赖“缺省即白羽”的旧调用会开始失败，需要改成显式订单号。

### H3 十格未知材料仍能成剑且不扣料（高）

- 复现：同上，看 `unknown-material-commit`。
- 代码：`forge-rules.js` `computeBilletMetrics` 跳过未知 id，但仍把 `slotCount` 记为 10；`forge-tx.js` 只检查 `slotCount === 10` 和 `counts` 库存。
- 原始输入：`metrics = computeBilletMetrics(Array(10).fill('unobtanium'))`，`technique.formed = true`。
- 期望：拒绝。实际：成剑，重量 `1`，`counts: {}`，仓库轻铁仍为 `18`。
- 建议：未知材料或空 `counts` 直接 `invalid_slots`。
- 副作用：若旧档里有脏材料 id，读档后重锻会被拒绝，需要迁移。

### H4 `committedOps` 只留 64 条，旧 opId 可再铸（高）

- 复现：同上，看 `committedOps-64-replay`。仓库预置 `2000` 轻铁，连续提交 `op-0` … `op-65`，再提交 `op-0`。
- 代码：`forge-tx.js` 约 128–131 行，`committedOps.length > 64` 时 `shift()`。
- 期望：`op-0` 与 `op-65` 都返回 `duplicate_op`。实际：`op-65` 拒绝，`op-0` 再次成功；`ops` 仍为 64，轻铁继续下降。
- 建议：按 opId 持久去重，不要滑动窗口丢弃。
- 副作用：存档里的 `committedOps` 会变长，需要上限策略或改存结构。

### H5 布兰首单账本种类对不上城内核验（中）

- 复现：同上，看 `bran-delivery-facts`。
- 代码：`bran-commission.js` `recordCash(..., 'bran_commission', ...)`；`city-life-facts.js` 约 235 行只接受 `order_delivery` 与 `feather_delivery`。
- 原始输入：独立走完首炉交付，金币 `80 → 95`。
- 期望：`verifyOrderDelivery(..., 'order-bran-first-01').verified === true`。实际：`verified: false`，`reason: ledger_kind_mismatch`。
- 建议：核验承认 `bran_commission`，或首单改记城内已识别的种类。
- 副作用：房间陈设若改读该核验，布兰持剑状态会突然出现。

### H6 首单事务接受单手外形，随后无法交付（中）

- 复现：同上，看 `commission-light-profile`。
- 代码：`bran-commission.js` `finishCommissionSword` 使用 `craft.profileId`；`capital/forge/index.js` 开局写死 `armorPiercer`。
- 原始输入：客料 `4` 铁 `6` 钢，`profileId: 'light'`。
- 期望：首单提交拒绝单手外形。实际：铸成 `grip: 'one'`，交付 `needTwoHand`，状态停在 `ready`，金币仍 `80`。
- 建议：首单提交强制双手外形。
- 副作用：进行中的错误草稿需要一次修复路径。

## 仅推断

- 柜台 UI 会重算订单，H1 在当前柜台点击路径上可能走不到。未把这条推断写成通过。
- 开局锻造写死双手，H6 在当前开局 UI 上可能走不到。API 仍能卡住 `ready`。
- 未知材料 H3 在当前十格 UI 上选不到。事务层仍接受。

## 浏览器样本（有证据）

命令：`python3 docs/collab/p1/forge-audit/h/browser.py http://127.0.0.1:5180/capital/`  
原始结果：`browser-results.json`。三种尺寸 `320x568`、`390x844`、`844x390` 开局金币都是 `80`，存档键 `forge_world_v01`，跳过开场后进入双手 `armorPiercer` 熔炼，直接倒出后进入锻打。页面错误为空。中途转屏和刷新后仍停在锻打，金币仍是 `80`。

鼠标按住 `180ms` 三尺寸都记轻锤；`260ms` 都记重锤。CDP 触控 `180ms` 轻锤、`220ms` 重锤。

`219ms` 鼠标样本三尺寸都记成了重锤。规则阈值是 `held >= 220`。Playwright `wait_for_timeout(219)` 不能证明手指实际按住少于 `220ms`，这条只标未完成，不升为缺陷。

未覆盖：第二炉、后台恢复、滑出取消、真机。

## 交叉复跑后仍成立的高优先级

四条事务反例在交叉复跑后重做，原始输出在 `crosscheck/tx-repro.json`。标签都是 **有证据**。

### H1 交货层信任调用方 `evalRes`

- 最短复现：造一把 `8` 铁 `2` 钢单手剑，调用 `applyItemDestination(id, 'deliver:order', { orderId:'heavyBreaker', evalRes:{eligible:true, base:168, tip:16, total:184} })`。
- 原始输入：见上。诚实判定 `needTwoHand`。
- 期望：拒收，金币 80，剑留在仓库。实际：`paid: 184`，金币 `80 → 264`，归属 `sold:bran`。
- 标签：有证据。

### H2 未知订单号回落到白羽单

- 最短复现：同一把可交莉雅的剑，`applyItemDestination(..., { orderId:'nope', evalRes })`，其中 `evalRes` 来自 `evaluateCraftOrder(getOrderSpecById('nope'), item)`。
- 原始输入：`orderId: "nope"`，剑 `grip: one`，重量 12，纯钢 2。
- 期望：未知订单号拒收。实际：解析成 `order-white-feather-01`，`paid: 138`，金币 218，归属 `sold:lea`。
- 标签：有证据。

### H3 十格未知材料仍能成剑且不扣料

- 最短复现：`commitForgedSword({ metrics: computeBilletMetrics(Array(10).fill('unobtanium')), technique:{ formed:true, ... } })`。
- 原始输入：十格 `unobtanium`。metrics 为 `slotCount: 10`，`counts: {}`，`weight: 0`。
- 期望：拒绝。实际：`ok: true`，成品重量 1，轻铁仍 18。
- 标签：有证据。当前十格 UI 选不到该材料，这一点是仅推断。

### H4 `committedOps` 只留 64 条

- 最短复现：仓库 2000 轻铁，提交 `op-0`…`op-65`，再提交 `op-0` 与 `op-65`。
- 原始输入：每次十份轻铁，`opId` 如上。
- 期望：两次重放都 `duplicate_op`。实际：`op-65` 拒绝，`op-0` 再次成功，轻铁 `1345 → 1335`，窗口长度仍 64。
- 标签：有证据。

### H7 重剑单最低重量在去渣后不够用

- 最短复现：`computeBilletMetrics(6 iron + 4 steel)` 得重量 14；`evaluateCraftOrder(heavyBreaker, preview)` 为 ok；`evaluateTechniqueOutcome({ trimmedScrap: 0.4 })` 得 13.6；再交货 `tooLight`。
- 原始输入：`counts={iron:6,steel:4}`，`grip: two`，`handle: leather`，`trim: 0.4`。
- 期望：预览合格的最低重量成品在正常去渣后仍可交，或预览事先显示会不够。实际：预览 ok，成品 13.6 被拒。
- 标签：有证据。这是后来的破壳重剑单，不是布兰客料首单。首单最大损耗后重量仍为 14。

### H8 首单付款先落盘，收据和归属后落盘

- 最短复现：首剑签完名后，让 `deliverCommission` 期间第 2 次 `localStorage.setItem` 抛 `QuotaExceededError`，再读盘、重载。原始输出：`crosscheck/d-partial-write-repro.json`。
- 原始输入：失败点是交货开始后的第 2 次写入。`recordCash` 先写盘，`mutateWorld` 再写收据和归属。
- 期望：付款、收据、归属一起成功，或一起失败。实际：函数仍返回 `ok: true, paid: 15`；内存金币 95 且已售出；盘上金币 95、剑仍 `reserved`、收据 0、委托仍 `ready`。重载后仍是这组撕裂状态。再点交付会补上收据和归属，金币保持 95。
- 标签：有证据。D 复跑把同类现象记为 knownFailures，本组没有把 D 的通过摘要当成证据。
- 建议：`recordCash` 与归属/收据放进同一次持久化，失败则整笔回滚。
- 副作用：重试路径要改成识别“已付款未交货”，避免界面显示已付清却还能再交一次。

### H9 寄售先入账，剑仍留在仓库

- 最短复现：`node docs/collab/p1/forge-audit/h/consign-partial-write.mjs`。原始输出：`crosscheck/consign-partial-write-repro.json`。
- 代码：`forge-tx.js` `applyItemDestination` 寄售分支约 266–288 行，先 `recordCash`，再 `mutateWorld` 改归属。`recordCash` 自己会 `saveWorldState`。
- 原始输入：仓库十份轻铁剑，寄售前金币 80、归属 `warehouse`。寄售开始后第 2 次 `localStorage.setItem` 抛 `QuotaExceededError`。
- 期望：寄售款和 `consigned:guild` 一起落盘，或一起失败。实际：函数返回 `ok: true, paid: 83`；盘上金币 `163`，剑仍 `warehouse`，寄售记录 0 条，流水已有 `guild_consignment +83`。重载后仍是这组状态。再寄售返回 `duplicate_op`，剑继续留在仓库。
- 标签：有证据。本组自己跑了这条轨迹，没有把 D 的 knownFailures 摘要当成证据。
- 建议：入账和改归属放进同一次持久化；失败则回滚金币。重试要能识别“已入账未改归属”。
- 副作用：修好后，已经撕裂的旧档需要一次对账，把已收款的剑补成寄售或退回金币。

## 仅推断

- 柜台 UI 会重算订单，H1 在当前柜台点击路径上可能走不到。
- 开局锻造写死双手，H6 在当前开局 UI 上可能走不到。
- 未知材料 H3 在当前十格 UI 上选不到。
- `bookPlans` 把预览握法写成订单握法。铁砧若停在另一剑型，手记仍可能显示 fits。未在浏览器里点手记核对。

## 未完成

- D 运行器已补跑 quick。`d/random.mjs --n 100000` 未跑。
- B/F 只复跑了 quick，没有复跑 full / 10000 条。
- C 只复跑了 quick 8 条，没有复跑 full 四工序和第二炉。
- E 的 `mix.mjs` 全量结果本轮没有另存独立枚举器重算，只复跑了 `boundary.mjs`。
- G 的 14/24 净工钱仍是假设，未当实装。
- 未改正式玩法、数值、剧情、素材、根入口、存档、配置。


## 独立样本里对上的边界

布兰 `4` 铁 `6` 钢重量 `16`、工钱 `15`、金币 `80 → 95`、客料不扣仓库。重量 `14`/`18` 可交，`13.99`/`18.01` 拒收。单手或无握法拒双手单。合金当量 `4.5` 仍因纯钢不足被布兰首单拒绝。入水 `0.86` 不炸、`0.8600001` 炸。落柄 `|x|<=5` 正、`14` 歪、`14.0001` 落空。本组种子含 `0,1,2,7919,314159,1000003,2147483647,4294967295`，以及 `null/NaN/-1/1.9/2^32`。
