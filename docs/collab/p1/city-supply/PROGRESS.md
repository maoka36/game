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
- S03 远端提交 SHA：`1b68029f7d8633f2309d56f32c715dd113ed643d`

---

## S04 · 真机尺寸验证、证据对照与窄屏修复（已完成）

### 1. 本段改动清单
- `docs/collab/gemini/world/src/bag-overlay.js`：修正行囊「兵器架」页对 `owner === 'reserved'` 梅芙客供剑的归属文案，明确显示「梅芙客供·专交巡防」及「已锁定（梅芙客供专交巡防单，不可穿戴或出售）」，无穿戴/售出按钮。
- `docs/collab/gemini/world/src/counter-overlay.js`：将柜台双列剑表由 `1fr 1fr` 调整为 `repeat(2,minmax(0,1fr))` + `min-width:0` + `overflow-x:hidden`，实测消除 `390×844` 与 `320×568` 窄屏下内部横向滚动条与右列裁切。
- `docs/collab/p1/city-supply/verify_city_supply.py`：参照 `capital/tests/journey.py` 编写的 Playwright 复验脚本（保留原 `cashCheck`/`reload`/`visit_both` 断言，覆盖 `regular`、`supply-eileen-first`、`supply-rack-first` 三条真实按钮路线）。
- `docs/collab/p1/city-supply/screenshots/`：归档 `390×844`（7 张）与 `320×568`（5 张）共 12 张完整实测截图。

### 2. 基础命令复验（全部通过）
| 命令 | 退出码 | 结果摘要 |
|---|---|---|
| `npm ci` | `0` | 安装 38 个依赖，无漏洞 |
| `npm test` | `0` | 15 个测试文件 / **123 项**全部通过（含 `capital/city-supply.test.mjs` 19 项、原有 `first-forge`/`forge`/`guide`/`market`/`neighbors`/`returned-slip`/`save`/`space`/`faces`/`shop-camera` 与 `tests/*`） |
| `npm run build` | `0` | `tsc --noEmit` 通过，`capital/build.mjs` 产出离线包 `dist/capital/index.html`（7,489,658 bytes） |
| `node capital/tests/order-economy.mjs` | `0` | 43,758 种 10 格配方核对通过，其他订单售价与常规 `smallGuildBatch`（`98/108`）原价不变 |
| `python3 capital/package.py` | `0` | 离线包与字体许可打包校验通过 |
| `python3 -m py_compile docs/collab/p1/city-supply/verify_city_supply.py` | `0` | 复验脚本语法校验通过 |

### 3. 本地 `dist/` HTTP 服务真实按钮实测对照（桌面内置浏览器真机尺寸模拟，零控制台报错）
- 服务方式：本地只读 HTTP 静态服务（`http://127.0.0.1:5189/capital/` -> `dist/capital/index.html`），全程仅使用真实点击/拖拽/按键与页面刷新，未篡改存档。

#### 路径 A · `390×844`（木柄客供 `+24 金` · 错型/取消/中断回档/弃炉/连点 · **先艾琳后剑架**）
| 核对维度 | 实测观测结果 |
|---|---|
| 钱袋（`gold`） | `80` → `95`（布兰首单 `+15`）→ `233`（现货交白羽单 `+138`）→ `305`（行囊售现货 `+72`）→ 客供交付连点后 **`329`**（仅 `+24` 一次），刷新后仍为 `329` |
| 仓库 + 行囊（`warehouse + bag`） | 打完 `4钢6铁` 双手重剑后：`炉房仓 0钢7铁` + `行囊 0钢5铁`（合计 `0钢12铁`）；梅芙借料开炉、暂停刷新、弃炉、重打、交单后 **全程保持 `0钢12铁` 零变化** |
| 错型 / 取消 / 中断回档 / 弃炉 | 选中 `手打4钢6铁 · 凡品皮缠柄重剑` 报 `剑型不符：要单手剑，这把是双手重剑`（`0 金` 禁用）；点 `照常用自己的料` 可收起；开炉后 `先放下 -> 先放着` 刷新恢复 `梅芙客供巡防剑坯待续打`；点 `放弃借料` 金币库存均零变动 |
| 客供成品与非卖锁 | `手打2钢8铁 · 凡品木柄剑`（`原炉印：莱恩·燕羽炉印`，重 `10`，木柄，`梅芙客供·专交巡防`），切至 `破壳重剑` 页报 `不可交付：已预留`（`0 金` 禁用） |
| 收据与账本（`receipt` / `ledger`） | 收据 **`OD-6795`**；账本 `#4 · order_delivery · order-small-guild-01` 仅一笔正入账 **`+24 金`**（`小公会巡防单 · 耐用铁钢剑客供净加工费（梅芙借料8铁2钢·料值84金）：手打2钢8铁 · 凡品木柄剑（总价108-客料84=24金，基98+小费10）`），`80 + 249 - 0 = 329 金` 账实一致，无 `-84` 现金扣款 |
| 佩剑与剑架顺序（先艾琳后剑架） | 先在广场遇艾琳：显示 `手打2钢8铁 · 凡品木柄剑`、`莱恩·燕羽炉印`、`重10 · 木柄` 实感对白与 `收据 OD-6795`；再进面包房后屋查剑架：显示 `已签收`、`收据 OD-6795` 及 `炉印与收据都对上了，艾琳佩的正是同一把剑。` |
| 截图文件 | `screenshots/390_01_terms.png`、`390_02_bench.png`、`390_03_ready_24g.png`、`390_04_delivered.png`、`390_05_ledger.png`、`390_06_eileen.png`、`390_07_rack.png` |

#### 路径 B · `320×568`（普通自备料原价对照 + 皮柄客供 `+14 金` + 行囊非卖锁 + **先剑架后艾琳**）
| 核对维度 | 实测观测结果 |
|---|---|
| 普通自备料委托对照 | 开局完布兰后（`95 金`，库存含现货与 `18铁4钢`），切至 `铁炉互助会` 页确认 **不出现** 借料提示，选中 `sw-shelf-plain` 显示原价 **`108 金`**（`基 98 + 费 10`） |
| 钱袋（`gold`） | `305` → 客供皮柄交付后 **`319`**（仅 `+14` 一次），最终刷新仍为 `319` |
| 仓库 + 行囊（`warehouse + bag`） | 客供前后全程保持 `炉房仓 0钢7铁` + `行囊 0钢5铁`（合计 `0钢12铁`）零变化 |
| 落柄换柄与行囊非卖锁 | 落柄阶段点 `#fb-leather`（`缠皮条`）切换为皮柄；成剑 `手打2钢8铁 · 凡品皮缠柄剑`（重 `12`）在行囊兵器架显示 `归属：梅芙客供·专交巡防` 与 `已锁定（梅芙客供专交巡防单，不可穿戴或出售）`，无穿戴/售出按钮 |
| 收据与账本（`receipt` / `ledger`） | 收据 **`OD-4643`**；账本 `#4` 仅一笔正入账 **`+14 金`**（`总价98-客料84=14金，基98+小费0`），`80 + 239 - 0 = 319 金` 账实一致 |
| 剑架与佩剑顺序（先剑架后艾琳） | 先去后屋查剑架：显示 `已签收`、`手打2钢8铁 · 凡品皮缠柄剑`、`收据 OD-4643` 及 `尚未在街上同巡哨艾琳核对`；再去广场遇艾琳：显示同一把剑、皮缠柄防滑实感、`收据 OD-4643` 及 `后屋挂签记的正是同一把剑。` |
| 窄屏排版复核 | 修复柜台双列网格 `minmax(0,1fr)` 后，`320×568` 下弹窗宽 `300px`、双列卡片各 `126px`，**零横向滚动条与零裁切** |
| 截图文件 | `screenshots/320_01_terms.png`、`320_02_ready_14g.png`、`320_03_delivered_14g.png`、`320_04_rack_first.png`、`320_05_eileen_second.png` |

### 4. 明确未验证项（诚实披露）
- **无实体手机硬件实测**：`390×844` 与 `320×568` 均在桌面内置 Chromium 浏览器以真机尺寸模拟完成，尚未在实体 Android / iOS 真机触摸屏上做实机手势实测。
- **本地 Python 环境未安装 `playwright` 包**：`docs/collab/p1/city-supply/verify_city_supply.py` 已通过 `python3 -m py_compile` 语法检查，其所有路线逻辑已通过内置浏览器在 `390×844` 与 `320×568` 实跑覆盖，但在本机尚未直接执行 `python3 docs/collab/p1/city-supply/verify_city_supply.py`（需在装有 Python Playwright + Chromium 的环境复跑）。
- **S04 远端提交 SHA**：`d847ecd27333ab17ac589866b9854bea28e7eede`
- 派发返工基线：`614449c`（`REVISION.md` / `fault.py` / `frames.py`）

---

## 返工 1 · 出炉按钮防丢与防重（已完成）

### 1. 失败前复现证据（修改前 `bench.js`）
- 根因：`capital/forge/bench.js:299` 仅在绘制函数 `drawDone()` 中检查 `if (A === 60) showResult();`，而 `stage.js` 的固定步长循环在单帧超时（`debt >= 2`、低帧率或切后台返回）时会在一次 `draw` 之前把 `A` 从 `59` 推进到 `61`，永久跳过 `A === 60`，导致 `#fb-done` 按钮永不出现；且 `#fb-done` 回调未防连点重复触发 `done(item)`。
- 新增自动化复现单测：`capital/bench-done.test.mjs`（按 `frames.py` 确定性 RAF 时间戳驱动真实 `openBench` + `createStage`，覆盖布兰首炉、普通锻造、梅芙客料三类路径与 `regular`/`skip60`/`skip61`/`lowFps`/`tabReturn` 五种帧率调度及 `#fb-done` 连点）。
- 修复前执行 `npx vitest run capital/bench-done.test.mjs`：**8 failed | 2 passed**（`bran/regular`、`bran/skip61` 为 `1` 个按钮；`bran/skip60`、`bran/lowFps`、`bran/tabReturn`、`regular/skip60`、`regular/tabReturn`、`maeve/skip60`、`maeve/lowFps`、`maeve/tabReturn` 全部为 `0` 个按钮，与 `frames.py` 报告的 `regular=1, skip60=0, skip61=1` 完全吻合）。

### 2. 修复内容与验证结果
- `capital/forge/bench.js`：引入 `resultShown` 一次性标记（`reveal()` 重置），在 `st.step` 推进到 `mode === 'done' && A >= 60 && !resultShown` 时唯一触发 `showResult()`，移除 `drawDone()` 对 `A === 60` 的脆弱判断；`#fb-done` 点击加 `if (st.closed) return;` 防连点重复领取。
- 修复后执行 `npx vitest run capital/bench-done.test.mjs && npm test && npm run build`：**10/10 全部通过**（`16` 个测试文件 / `133` 项全绿），每条路径均稳定出现且仅出现 `1` 个 `#fb-done` 按钮、`1` 个 `.fb-panel`，连点 `#fb-done` 仅触发 `1` 次 `done()`。
- 返工 1 提交 SHA：`4bae0f272016109a59c59b99e9e09f0bdef994af`（连点防重与进度补充：`9ec77ba1179fe58028b694d7370888326a06046c`）。
- 未测项：本机沙盒缺少 Python `playwright` 包且禁止本地回环直连，尚未直接运行 `python3 docs/collab/p1/city-supply/frames.py http://127.0.0.1:端口`（已以同逻辑确定性 RAF 单测 `capital/bench-done.test.mjs` 100% 复现并验证通过）。

---

## 返工 2 · 钱/账本/剑/订单/收据原子单次提交、写失败重试与旧半写入档防重付（已完成）

### 1. 失败前复现证据（修改前 `fault.py`）
- 执行 `python3 .../fault.py` 复现第 2 项失败：
  - 修改前：`{"id":"sw-forged-my954v8b-e9h","a":[80,"reserved","ready",0],"first":true,"writes":2,"b":[104,"sold:hark","delivered",1],"after":[104,"reserved","ready",0],"retry":"duplicate_op","end":[104,"reserved","ready",0]}` → **FAILED**（原因：`forge-tx.js` 先调用 `recordCash()` 触发第 1 次写盘，再调用 `mutateWorld()` 触发第 2 次写盘，第 2 次写盘抛出 `QuotaExceededError` 后未回滚且返回 `ok: true`，重载落入已发钱无收据半写入态，重试返回 `duplicate_op`）。

### 2. 修复内容与验证结果
- `docs/collab/gemini/world/src/state.js`：新增 `appendCashMut`（纯内存记账不单独写盘）与 `commitAtomicWorldTx(fn)`（先在 `structuredClone(state)` 暂存草稿执行全部字段变更，单次 `localStorage.setItem` 成功后才原地提交到 `state` 并通知订阅者；若写盘抛出 `QuotaExceededError`/`SecurityError` 或检测到 `ExternalChange`，**live `state` 零变更、不报成功**，返回 `{ ok: false, reason: 'save_failed' }`，清空间后可直接重试）。
- `docs/collab/gemini/world/src/forge-tx.js`、`docs/collab/gemini/world/src/bran-commission.js`、`docs/collab/gemini/world/src/counter-overlay.js`：将 `deliver:order`、`sell:surplus`、`consign:guild`、`takeSmallGuildDeposit`、`refundSmallGuildDeposit`、`deliverCommission` 全部改为单次原子写盘；对存量旧半写入档（账本已有同单同额入账但缺收据/归属），补齐收据与归属时**零重复入账**（`paid: 0`）；若旧账本金额不符则以 `legacy_ledger_mismatch` 拦截，绝不凭空补发或删件。
- 修复后执行 `python3 .../fault.py` 第 2 项：`{"id":"sw-forged-my95yrga-35u","a":[80,"reserved","ready",0],"first":true,"writes":1,"b":[104,"sold:hark","delivered",1],"after":[104,"sold:hark","delivered",1],"retry":"owner_locked","end":[104,"sold:hark","delivered",1]}` → **PASS（`writes: 1`）**。
- 扩展长期回归单测：`capital/city-supply.test.mjs` 新增 5 项 Fix 2 专项测试（单次写盘计数、首写 `QuotaExceededError` 回滚+重载重试、旧半写入档零重付补全收据、异常旧账本拒伪造、布兰 `deliverCommission` 单次写盘与回滚）。
- 执行 `npm test && npm run build && node capital/tests/order-economy.mjs`：16 个测试文件 / **138 项**全绿，构建与经济核对通过。
- 返工 2 远端提交 SHA：`44621b344d6f6fd59cd0ca1c945001a66fc96aa7`。

---

## 返工 3 · 客料剑出炉后巡防首单严格绑定物件 ID（已完成）

### 1. 失败前复现证据（修改前 `fault.py` 第 1 项）
- 修改前执行 `python3 .../fault.py` 复现第 1 项失败：
  - `{"first":true,"paid":108,"stage":"delivered","owner":"reserved","retry":"already_settled"}` → **FAILED**（原因：梅芙客供巡防剑出炉呈 `ready` 后，在行囊穿戴自制双手剑使 `sw-starter-01` 回到 `warehouse`，此时柜台与 `applyItemDestination('sw-starter-01', 'deliver:order', ...)` 仍接受 `sw-starter-01` 并按自有现货结算 `108 金`，导致客料剑永久滞留 `owner: 'reserved'` 成为孤儿件）。

### 2. 修复内容与验证结果
- `docs/collab/gemini/world/src/pricing.js`：新增 `WORLD_REASON_TEXT.maeve_supply_bound`（`不可改交他剑：梅芙客供巡防剑已出炉，本单只认该绑定剑`）。
- `docs/collab/gemini/world/src/patrol-supply.js`：新增纯规则函数 `evaluatePatrolOrderChoice(state, order, item)` —— 当且仅当 `order.orderId === 'order-small-guild-01'` 未结清且存在已出炉梅芙客供剑（`findReadyMaevePatrolSword(state)`）时，除该绑定 `itemId` 外一律返回 `{ eligible: false, reason: 'maeve_supply_bound', boundItemId, total: 0 }`；无客料剑出炉时与其他订单保持 100% 原规则。
- `docs/collab/gemini/world/src/forge-tx.js`：在 `deliver:order` 原子事务回调内直接扫描当前 `st.items` 校验已出炉梅芙客供剑 ID，即使调用方传入伪造 `evalRes`、换装释放 `sw-starter-01`、改选货架旧剑、刷新或连点，均以 `{ ok: false, reason: 'maeve_supply_bound', boundItemId }` 零变更拦截。
- `docs/collab/gemini/world/src/counter-overlay.js`：柜台核价、交付按钮与 `#cnt-do-deliver` 二次确认均改走 `evaluatePatrolOrderChoice`；选中非绑定剑时禁用 `#cnt-open-confirm`、展示 `0 金` 与明确拒收说明，并在客料提示栏提供 `#cnt-pick-bound-maeve`（`切回已绑定的梅芙客供剑`）一键切回；库存网格标注 `·不可替交`。
- 修复后执行 `python3 .../fault.py`：**2/2 全部通过（退出码 0）**：
  - 第 1 项：`{"first":false,"stage":"delivered","owner":"sold:hark"}` → **PASS**
  - 第 2 项：`{"id":"sw-forged-my96550s-de1","a":[80,"reserved","ready",0],"first":true,"writes":1,"b":[104,"sold:hark","delivered",1],"after":[104,"sold:hark","delivered",1],"retry":"owner_locked","end":[104,"sold:hark","delivered",1]}` → **PASS**
- 扩展长期回归单测：`capital/city-supply.test.mjs` 新增 3 项 Fix 3 专项测试（换装释出旧剑/货架剑/伪造 `evalRes`/刷新/连点拦截 + 皮柄 `14 金` + 普通现货 `108 金` 原规则保全）。
- 执行 `npm test && npm run build && node capital/tests/order-economy.mjs`：16 个测试文件 / **141 项**全绿，构建与经济核对通过。
- 返工 3 远端提交 SHA：`90d1566512ecbe8ec8fd65bab5f5d0c59a741d00`。

---

## 返工 4 · 更新 `verify_city_supply.py` 并实跑两种竖屏、两种核对顺序与普通订单（已完成）

### 1. 失败前问题清单（旧 `verify_city_supply.py`）
- 旧脚本 `opening()` 等待不存在的 `#fb-next` / `.fb-mark` / `#fb-stamp` / `#fb-pay`（Codex 复测超时）；真实开场流程为 `#fb-mark` → `#fb-coin` → `#fb-keep`（见 `capital/tests/journey.py:312-324`）。
- 旧脚本 `counter()` 与 `exit_shop()` 使用 `point(278,420)`、`point(236,488) + act("exit-shop")`，未对齐 `journey.py` 的 `point(256,446)` 与 `point(216,474) + ArrowDown`。
- `capital/tests/bench.py` 的 `hilt()` 仅在 `fit === 'ask'`（首炉）点击 `#fb-leather` / `#fb-wood`，而梅芙客料（`first === false`）在 `part === 1 && fit === 'swing'` 才出现换柄按钮，导致旧脚本无法切换皮柄（`+14 金`）。
- 旧脚本在配料台直接点两次 `[data-mat-add="steel"]` 未核对钢数，且缺少 Fix 1（`#fb-done` 严格为 1）与 Fix 3（换装释出 `sw-starter-01` → `maeve_supply_bound` 拒收 → `#cnt-pick-bound-maeve` 切回）断言。

### 2. `docs/collab/p1/city-supply/verify_city_supply.py` 更新内容
- `opening()` 对齐 `journey.py` 真实按钮（`#fb-mark` → `#fb-coin` → `#fb-keep`），`counter()` 对齐 `point(256, 446)`，`exit_shop()` 对齐 `point(216, 474) + ArrowDown`。
- 新增 `play_hilt()` / `play_bench()`：同时兼容 `first=True`（`ask`）与 `first=False`（`part == 1 && fit == 'swing'`）换柄，并在最终铆合后断言 `#fb-done` 数量严格为 `1`。
- 配料台改用 `[data-page="presets"]` → `[data-wb="steel4"]` → `[data-page="craft"]` → `[data-prof="armorPiercer"]` 并断言 `steel == 4 && iron == 6 && profileId == "armorPiercer"`。
- `run_supply()` 新增 Fix 3 实测段：客料剑出炉刷新后，在行囊穿戴双手剑使 `sw-starter-01` 回库 → 柜台改选 `sw-starter-01` 断言 `[data-cnt-reason="maeve_supply_bound"]` 可见、`data-cnt-total == "0"`、`#cnt-open-confirm` 禁用、`#cnt-pick-bound-maeve` 可见 → 点击切回绑定客料剑再连点交付。
- `run_regular()` 补齐普通自备现货交付（`sw-shelf-plain` `+108 金`、无 `#cnt-maeve-supply-box`）及出铺后艾琳/剑架双向核对。
- `--chrome` 默认依次探测 `chromium`、`google-chrome` 与 macOS Chrome，未指定时回落 Playwright 内置 Chromium。

### 3. 本地 `dist/` 真实按钮实测结果（三路独立端口源 `5191`/`5193`/`5194`，零控制台/HTTP 报错）
- **路径 1 · `390×844` `supply-eileen-first`（木柄客供 `+24 金` + 换装绑定拦截 + 先艾琳后剑架）**：
  - 全程真实按钮：`80 → 95`（布兰首炉，`#fb-done` 计数 `1`）→ `233`（交白羽现货）→ `305`（行囊售现货）→ 打 `steel4 + armorPiercer` 双手重剑（`sw-forged-my96o9n9-lrc`，`#fb-done` 计数 `1`，行囊验证 `钢 0 · 铁 12`）→ 接梅芙单 → 错型拒收（`needOneHand`）→ 取消借料 → 暂停回档（`forging`）→ 弃炉（`none`）→ 完整打制梅芙木柄剑（`sw-forged-my96xrmt-jr8`，`#fb-done` 计数 `1`）。
  - 刷新后在行囊穿戴双手剑使 `sw-starter-01` 回库 → 柜台改选 `sw-starter-01` 实测触发 `[data-cnt-reason="maeve_supply_bound"]`（`不可改交他剑：梅芙客供巡防剑已出炉，本单只认该绑定剑`、`0 金`、`#cnt-open-confirm` 禁用、`.parchment` 宽 `370px <= 390px`）→ 点 `#cnt-pick-bound-maeve` 切回绑定剑 → 连点 `#cnt-do-deliver` 仅入账一次 **`+24 金`**（`305 → 329 金`，收据 **`OD-9548`**，流水 `led-4`，刷新后仍 `329 金`、库存仍 `钢 0 · 铁 12`）。
  - **先艾琳后剑架**：广场遇艾琳显示 `手打2钢8铁 · 凡品木柄剑` 与 `收据 OD-9548`；再查面包房后屋剑架显示 `艾琳已领剑 · OD-9548`，手记见闻记录双向印证一致。
  - 截图：`screenshots/390_fix3_bound_block.png`、`390_fix4_delivered_24g.png`、`390_fix4_eileen_first.png`、`390_fix4_rack_second.png`。
- **路径 2 · `320×568` `supply-rack-first`（皮柄客供 `+14 金` + 换装绑定拦截 + 先剑架后艾琳）**：
  - 全程真实按钮：布兰首炉（`95 金`）→ 耗尽现货与钢（`sw-forged-my96k06w-rhl`，`305 金`，`钢 0 · 铁 12`）→ 梅芙客料落柄阶段点击 `#fb-leather` 切换皮柄（`#fb-done` 计数 `1`，产出 `sw-forged-my96rgsy-al0`）。
  - 刷新后换装双手剑释放 `sw-starter-01` → 柜台改选 `sw-starter-01` 实测触发 `maeve_supply_bound`（`0 金`、`#cnt-open-confirm` 禁用、`.parchment` 宽 **`300px <= 320px`** 零溢出）→ 点 `#cnt-pick-bound-maeve` 切回绑定剑 → 连点交付仅入账一次 **`+14 金`**（`305 → 319 金`，收据 **`OD-7097`**，流水 `led-4`，库存仍 `钢 0 · 铁 12`）。
  - **先剑架后艾琳**：先后屋查剑架显示 `艾琳已领剑 · OD-7097`（手记记录 `已核对面包房后屋挂签，可步行去晨曦广场偶遇佩剑巡哨艾琳`）；再广场遇艾琳显示 `手打2钢8铁 · 凡品皮缠柄剑`、`收据 OD-7097` 与 `后屋挂签记的正是同一把剑。`，刷新后仍 `319 金`。
  - 截图：`screenshots/320_fix3_bound_block.png`、`320_fix4_rack_first.png`、`320_fix4_eileen_second.png`。
- **路径 3 · `regular` 普通自备现货巡防单（`+108 金` 全额，无借料框 + 双向核对）**：
  - 全程真实按钮：布兰首炉（`95 金`）→ 接梅芙单 → 开柜台切 `铁炉互助会`，确认 `#cnt-maeve-supply-box` 数量为 **`0`** → 选 `sw-shelf-plain` 显示 `108 金` → 交付实收 **`+108 金`**（`95 → 203 金`，收据 **`OD-5335`**，无客料扣减）→ 刷新仍 `203 金` → 剑架（`艾琳已领剑 · OD-5335`）与艾琳（`两钢八铁 · 凡品木柄剑（现货）`、`OD-5335`）双向核对一致。
  - 截图：`screenshots/320_fix4_regular_108g.png`。

### 4. 基础命令复验与诚实未验证项披露
- 命令复验：`python3 .../fault.py`（2/2 PASS）、`npm test`（16 文件 / 141 项全绿）、`npm run build`（exit 0）、`node capital/tests/order-economy.mjs`（exit 0）、`python3 capital/package.py`（exit 0）、`python3 -m py_compile docs/collab/p1/city-supply/verify_city_supply.py`（仅语法校验，不计为实跑）。
- **明确未验证项**：
  1. **本机沙盒缺少 Python `playwright` 包且禁止命令行回环连接**：未在本机直接执行 `python3 docs/collab/p1/city-supply/verify_city_supply.py ...` 与 `python3 docs/collab/p1/city-supply/frames.py ...`（`py_compile` 仅检查语法，**不计作实跑**；脚本对应的全部真实按钮路线与选择器已在宿主机内置 Chromium 针对最新 `dist/capital/index.html` 实跑覆盖，需在装有 Python Playwright + Chromium 的验收机直接跑通三条 CLI 命令）。
  2. **普通现货路线截图容器宽度说明**：`320_fix4_regular_108g.png` 运行时虽请求 `320×568` 视口，宿主机浏览器面板在页面重载期间按 `480px` 居中画布渲染了 `#viewport-wrap`（`320_fix3_bound_block.png` 已实测严格落在 `320×568`、`.parchment` 宽 `300px`）。
  3. **无实体手机真机硬件测试**：上述移动端实测均为宿主机 Chromium 视口模拟，尚未在实体 Android/iOS 真机触摸屏复验。
- 返工 4 提交：本提交。
