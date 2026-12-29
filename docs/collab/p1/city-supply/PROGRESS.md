# P1 城内巡防剑缺料救济 · 进度记录（`gemini/p1-city-supply`）

## 基线核实
- 分支：`gemini/p1-city-supply`
- 共同代码起点：`fde67bc33ad215f4eb2ee3d029e78796e7668d90`
- 任务简报提交：`fbbbf9a`（`Brief Gemini on a city-only fallback for the first patrol order`）
- 原则：仅在本分支增量推进，不改其他订单基础售价/物价/长期补给/世界观，不推 `main`，不提交根 `index.html`、`dist/`、`node_modules/`、缓存和大日志。

---

## S01 · 复现与现状盘点（已完成）

### 1. 已核对文档与源码
- 剧情与规则：`docs/剧情档案.md`（序章《欠一块招牌》、第一章《没有人签字》）
- 王都入口与引导：`capital/orders.js`、`capital/guide.js`、`capital/tests/journey.py`、`capital/tests/order-economy.mjs`
- 核心世界与锻造：`docs/collab/gemini/world/src/{forge-data,forge-rules,forge-overlay,forge-tx,counter-overlay,inventory,state,city-life-facts,shop-notes,bran-commission,chapter1-overlays,recipe-book,craft-rules}.js`、`capital/forge/{index,bench}.js`

### 2. 当前城内材料途径与边界盘点
| 来源 | 所在区域 | 实际料量变化 | 触发条件 / 备注 |
|---|---|---|---|
| 开局初始库存（`state.js` / `inventory.js`） | 城内铺仓 + 行囊 | 轻铁 `18`（仓 `13` + 包 `5`）、精钢 `4`（仓 `2` + 包 `2`）；金币 `80` | `materials === warehouseMaterials + bag` 单一真源，不重复计数 |
| 开局货架现货剑（`state.js`） | 铺内货架 | `sw-shelf-plain`（2钢8铁·木柄，重12）与 `sw-shelf-pref`（2钢8铁·皮柄，重12） | 均为 `owner: 'warehouse'`、`grip` 缺省按单手剑计；若未卖出/寄售/穿戴，可直接满足 `order-small-guild-01` |
| 布兰序章首单（`bran-commission.js`） | 城内铺内 | 客供 `4铁6钢`（**0 入库**），净工钱 `+15 金` | 走 `commitForgedSword({ ..., commission: BRAN_FIRST_ORDER })`，成剑 `owner: 'reserved' -> 'sold:bran'` |
| 铺内学徒代班（`apprentice-overlay.js`） | 城内铺内 | 净增量 `0` | 先扣自有 `2钢8铁`，取消仅原样退回自有扣料 |
| 街坊来访事件（`shop-notes.js`） | 城内铺内 | 净增量 `0`（茶壶挂钩可选消耗 `-1 铁`） | 六个街坊事件均不产出铁或钢 |
| 城内市集与公会 NPC（面包房/酒馆/诺拉/格雷文/梅芙/艾琳） | 城内 | 净增量 `0`（诺拉修护臂 `+25 金`，格雷文试刀会首胜 `+60 金`） | 城内无卖铁/卖钢商铺或补料入口 |
| 城外采矿 / 风车米拉 / 河湾商驿买钢（`explore-overlays.js`、`world-engine.js`） | 城外（非第一章城内通路） | 矿洞/风车/商队可获铁、钢、铜、银、金、秘银 | 需出北门进入 `overworld` / `mine`，不属于第一章城内范围 |

> **关键结论**：第一章纯城内游玩时，初始 `18铁4钢` 消耗完毕且货架无合格剑后，城内 **没有任何补充铁/钢的通道**。

### 3. 七类场景复现与缺口清单
| 场景 | 复现条件 | 当前基线表现（`fbbbf9a`） | 结论与后续处理 |
|---|---|---|---|
| **1. 用尽** | 梅芙已担保（`chapter1.maeveDecision === 'guided_small_guild'`），`iron=0, steel=0`，货架无合格剑 | `bookPlans` 无可做方案，`commitForgedSword` 拒出炉（`insufficient_materials`），柜台仅显示不可交付 | **可复现缺口 #1**：第一章城内死锁；S02 启用梅芙一把客供救济 |
| **2. 只缺精钢** | 梅芙已担保，`iron=12, steel=0`，货架无合格剑 | 仍可打 `10铁` 基础铁剑，但 `evaluateCraftOrder(smallGuildBatch)` 以 `needSteel` 拒收；所有已知可交方案缺钢 | **可复现缺口 #2**：有铁无钢同样城内死锁；S02 须按“做不出已知可交方案”触发 |
| **3. 包里有料** | 仓库 `0铁0钢`，行囊 `8铁2钢`，货架无合格剑，梅芙已担保 | `syncMaterialsView` 自动合并仓+包，`commitForgedSword` 经 `consumeMaterialUnifiedMut` 消耗行囊料，正常交单收 `98/108 金` | **已有正常通路**：S02 严格优先复用，**不触发**客供提示 |
| **4. 已存合格剑** | `0铁0钢`，但 `warehouse` 中存在合格剑（现货 `sw-shelf-*` 或自打 `sw-forged-*`） | 柜台可直接选中并交付 `order-small-guild-01`，正式签收 `98/108 金` 并写入剑架与艾琳事实 | **已有正常通路**：S02 须检查全部 `owner==='warehouse'` 剑，存在合格剑时**不触发**客供提示 |
| **5. 配料界面有草稿** | 已有自有 `forge.draftSlots` / `forge.draftState`（如自由试坯或白羽单草稿） | 现状 `forge-tx.js:145` 对所有 `commission` 硬编码改写 `st.bran.commission`，且柜台领票会清 `setup` 阶段草稿 | **架构风险 #3**：S02/S03 必须把梅芙客供独立放在 `social.smallGuild.patrolSupply`，严禁覆盖 `bran.commission` 与自有 `draftSlots`/`draftState` |
| **6. 拒绝后屋** | 后屋点“今天只是路过”（`declined`）或“再看看轴销”（`deferred`）或未见梅芙（`null`），即使在柜台点过互助会领票（`smallOrderAccepted=true`） | `counter-overlay.js:285` 领票即置 `smallOrderAccepted=true`，与梅芙担保并非同一字段 | **触发边界 #4**：S02 必须校验 `chapter1.maeveDecision === 'guided_small_guild'`，拒绝/延后/未担保绝不触发借料 |
| **7. 先交后访** | 未见梅芙前先在柜台交付 `order-small-guild-01`，随后再访后屋 | `verifyOrderDelivery` 与 `lamp-backroom/rack` 已进入 `delivered`，后屋直接显示街灯铁徽并隐藏接受按钮 | **已有正常通路**：订单已结且未由梅芙担保，绝不触发借料 |

### 4. 拟试用客供料官方规则核实（`8 轻铁 + 2 精钢` 单手剑）
- 经 `computeBilletMetrics` 核实：`weight = 12`（满足 `9–15`），`pureSteel = 2`（满足 `≥ 1`），`materialCost = 8×6 + 2×18 = 84 金`。
- 经 `evaluateCraftOrder(ORDER_SLIPS.smallGuildBatch, ...)` 核实：
  - 单手剑（`grip: 'one'`）皮柄：`base = 98, tip = 0, total = 98` → 扣客料估值 `84` 后净加工费 **`14 金`**。
  - 单手剑（`grip: 'one'`）木柄：`base = 98, tip = 10, total = 108` → 扣客料估值 `84` 后净加工费 **`24 金`**（木柄小费只计一次）。
  - 双手剑（`grip: 'two'`）：以 `needOneHand` 拒收（`total = 0`）。

### 5. S01 验证命令与结果
- 新增复现测试：`capital/city-supply.test.mjs`（9 项覆盖全部 7 类场景、官方规则 8铁2钢试算及 10 格样本筛选）
- 命令：
  - `npm test` → 退出码 `0`（15 个测试文件 / 113 项全部通过）
  - `node capital/tests/order-economy.mjs` → 退出码 `0`（确认 `smallGuildBatch` 推荐配方 8铁2钢成本 `84`，常规皮柄 `98`/木柄 `108` 不变）
- S01 远端提交 SHA：`2f947b7ba3d011b2bd695d09e31bcde540943edc`

---

## S02 · 梅芙只担一把客供判定、锻造与净加工费结算（已完成，可运行版本）

### 1. 本段改动清单
- 新增独立规则模块：`docs/collab/gemini/world/src/patrol-supply.js`
  - `evaluateMaevePatrolSupplyOffer(state)`：严格同时校验 4 项触发前提（梅芙确实担保 `chapter1.maeveDecision === 'guided_small_guild'`、巡防首单未结、货架无合格库存剑、随身加仓库做不出已知可交方案），并经官方 `computeBilletMetrics` + `evaluateCraftOrder` 实时核实 `8 轻铁 + 2 精钢` 单手剑（料值 `84` 金，皮柄净工钱 `14` 金，木柄净工钱 `24` 金）。
  - `startMaevePatrolSupply` / `saveMaevePatrolCraft` / `abandonMaevePatrolSupply` / `finishMaevePatrolSword` / `quotePatrolSupplyDelivery`：完全独立于 `bran.commission` 与玩家自有 `forge.draftSlots`/`draftState`。
- 最小接线修改：
  - `docs/collab/gemini/world/src/forge-rules.js`：仅对 `order-small-guild-01` 放行归属该单的梅芙客供剑（`owner: 'reserved', suppliedBy: 'maeve'`），其余所有订单仍按 `reserved` 拒收。
  - `docs/collab/gemini/world/src/forge-tx.js`：`commitForgedSword` 区分布兰首单与梅芙客供单（绝不污染 `bran.commission`、绝不触碰自有库存与自有草稿）；`applyItemDestination` 封锁客供剑的自用/给布兰/寄售/售出/交他单，交付 `order-small-guild-01` 时仅入账一笔正数净加工费（`98 - 84 = 14` 金，木柄 `108 - 84 = 24` 金，木柄小费只计一次），账本写清梅芙借料来源，绝不把料值记为现金负扣款；复用正式 `order-small-guild-01` 哈克收据、艾琳佩剑与后屋剑架链路；常规自备料交付保持 `98`/`108` 原价不动。
  - `docs/collab/gemini/world/src/counter-overlay.js`、`docs/collab/gemini/world/src/boot.js`、`docs/collab/gemini/world/src/state.js`、`capital/orders.js`、`capital/guide.js`：在柜台巡防单页提供轻提示“问梅芙借一炉料”，给出“照常用自己的料”与“看看来料条件”（可拒绝、可离开，展开显示来料/实际工钱/偏好/去向），点击上砧直接沿用正式四工序锻造台（熔炼、锻打、开刃、落柄 + 炉印，落柄可自由换柄，支持失败重试与弃炉退回）。

### 2. S02 验证命令与结果
- 扩展单测：`capital/city-supply.test.mjs`（累计 15 项，新增触发边界、皮柄 `14` 金 / 木柄 `24` 金净结算、0 库存改动、非卖/非寄售/非穿戴/非交他单封锁、弃炉零套利、双手错型拒收、常规自备料 `108` 原价不变验证）
- 命令：
  - `npm test` → 退出码 `0`（15 个测试文件 / 119 项全部通过）
  - `npm run build` → 退出码 `0`（`tsc --noEmit` + `capital/build.mjs` 成功构建 `dist/capital/index.html`）
  - `node capital/tests/order-economy.mjs` → 退出码 `0`（其他订单基础售价与经济统计无变动）
- S02 远端提交 SHA：`77266422ef4bcb6682da90a246e5d1bb30f90eae`

---

## S03 · 存档韧性、全阶段中断/刷新/连点与旧档草稿隔离（已完成）

### 1. 本段改动清单
- `docs/collab/gemini/world/src/state.js`：新增基于真实事实链（`receipts` + `ledger` + `items(owner==='sold:hark')` → 未交客供实剑 `owner==='reserved'` → 合法 `forging` 草稿）的 `social.smallGuild.patrolSupply` 读档对账与清洗：
  - 绝不信任裸布尔/伪造 `delivered` 状态；
  - 即使旧档缺 `patrolSupply` 字段或元数据丢失，仍可平滑迁移并按真实 `reserved` 客供剑找回未交成品；
  - 损坏的半成品 `craft` 字段安全归空而不破坏存档可写性；
  - 与 `bran.commission`、`forge.activeOrderSlip`、`forge.draftSlots`/`draftState` 完全隔离。
- `docs/collab/gemini/world/src/patrol-supply.js`、`docs/collab/gemini/world/src/counter-overlay.js`：将 `order-small-guild-01` 已结清判断统一锚定于 `verifyOrderDelivery(state, 'order-small-guild-01').verified`，彻底消除伪造已签收状态风险。
- `capital/city-supply.test.mjs`：新增 S03 四大专项用例（累计 19 项），覆盖：
  - 开炉/熔炼/锻打/开刃/落柄/出炉待交/交单后**每道中断刷新**，叠加开炉连点、收锤连点、交剑三连点；
  - 已出炉客供剑禁止放弃、元数据剥离后读档找回；
  - 伪造 `delivered` 与损坏 `craft` 读档防伪造验证；
  - 缺 `patrolSupply` 旧档加载 + 同步持有 `whiteFeather` 活动单、自有铁砧 `draftState`/`draftSlots`/`lockedSlotIndices`/`lastForgeSnapshot` 及真实已结布兰首单（`order-bran-first-01`）与掌柜炉印零覆盖验证。

### 2. S03 验证命令与结果
- 命令：
  - `npm test` → 退出码 `0`（15 个测试文件 / 123 项全部通过）
  - `npm run build` → 退出码 `0`（`tsc --noEmit` + `capital/build.mjs` 成功构建 `dist/capital/index.html`）
  - `node capital/tests/order-economy.mjs` → 退出码 `0`
- S03 代码提交：本提交（推后回填远端 SHA 于下一段）

### 3. 当前未验证项
- S04 `dist` 本地服务与 `320×568` / `390×844` 真机尺寸模拟真实按钮路径、双顺序核对（先艾琳后剑架 / 先剑架后艾琳）及截图尚未执行。
