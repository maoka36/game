# Codex 接入一页说明 · P01 七号铺的第二天 (`INTEGRATE.md`)

> 适用对象：Codex 正式像素王都（`/capital/`，当前基线 `0fd0a2a` / 源码 `9ab0700`）接线。  
> 核心原则：**零直接改钱/改物、纯只读查询、版本化独立手记、单开关可整体关闭。**

## 1. 推荐接入点（仅挂接，不接管上游交易）

| 正式服位置 | 建议挂接的 P01 纯接口 | 职责说明 |
|---|---|---|
| `capital/main.js`（启动 / 订阅） | `parseAndMigrateJournal(raw, world)` + `getShopDay(world, journal)` | 读取独立手记键（**绝不混写 `forge_world_v01`**），向柜台/收铺按钮提供只读营业态与跨日留存摘要。 |
| 铺内柜台 / 门边收铺入口 | `startDay` / `offerJobs` / `accept` / `defer` / `decline` / `settle` / `closeDay` | 仅玩家主动点击「主动收铺」时调用 `closeDay({ initiatedBy: 'player' })` 换日；解析返回的 `intents[]` 后由现有 `forge-tx.js` / `inventory.js` 执笔。 |
| `capital/market/lines.js` & 房间/NPC 交互 | `getReactions(world, journal, { scene, npcId, trusteeId })` + `markReactionsSeen(journal, shown)` | 注入街坊与熟客的回响动作、情绪候选与短句；重复进页不重复庆祝，无关场景/未到剧情/无关受托人返回空 `[]`。 |
| 艾琳巡哨 / 梅芙后屋剑架核验 | `verifyFirstPatrolSword(world, candidateItemId)` | 严验首把巡防剑五重锚点（`receipt + ledger + item + buyer:hark + wielder:eileen`），拒收旧剑/寄售/已佩戴/训练坯/续单。 |

## 2. 核心输入 / 输出契约（100% JSON 可序列化）

- **只读查询**：
  - `getShopDay(world, journal)` → `{ dayNumber, phase, canCloseDay, forceCloseDay1: false, openWithoutTasksAllowed: true, isQuietMorning, cash, materials, swords, heldDeposit, verifiedOrders, roomDisplays, forgeHistory, seenCharacters, carryOver, milestones, unverifiedFlags }`
  - `getReactions(world, journal, { scene?, npcId?, trusteeId?, topic? })` → `Array<{ reactionKey, npcId, eventId, action, emotionCandidates, line, once, evidence }>`
  - `verifyFirstPatrolSword(world, candidateItemId?)` → `{ ok, verified, reason, orderId, itemId, ledgerId, receiptNo, buyerId, wielderId, feel }`
- **纯状态转移（不改 `world`）**：
  - `startDay(world, journal, { opId? })` → `{ ok, reason, journal, intents, shopDay }`
  - `offerJobs(world, journal, { maxOffers? })` → `{ ok, reason, journal, offers, intents }`
  - `accept / defer / decline(world, journal, eventId, { choiceId?, opId?, candidateItemId? })` → `{ ok, reason, journal, intents, eventState }`
  - `settle(world, journal, eventId, { opId?, candidateItemId? })` → `{ ok, reason, journal, intents, settlement }`
  - `closeDay(world, journal, { initiatedBy: 'player', opId? })` → `{ ok, reason, closedDay, nextDay, carriedOver, journal, intents }`
- **关键 `intents` 消费约定**（由 Codex 接线层显式落盘，P01 自身零写权）：
  - `request_upstream_material_consume`：转发至 `inventory.js` 的 `consumeMaterialUnifiedMut`（若上游库存不足则回滚不落盘）。
  - `hold_custody_record` / `release_custody_record` / `lend_tool_record` / `return_loan_record` / `record_narrative_echo`：仅展示 UI 提示或写入手记回响，不增删 `world.items` 与 `world.gold`。

## 3. 存档风险与防护

- **严禁写入现有键**：`forge_world_v01`、`gemini_world_v1`、`forge-squad-v1`、`gemini_feather_proto_v1` 已被 `assertIsolatedStorageKey()` 拦截。正式接入时建议独立使用键名如 `forge_shop_journal_v2`（或由主档外挂只读子键并独立版本化）。
- **损坏与高版本保护**：`parseAndMigrateJournal()` 遇到损坏 JSON、空串、误传主档或 `schemaVersion > 2` 时返回 `ok: false, preserveRaw: true, canPersist: false`，调用方**必须保持临时内存态、禁止写回覆盖原键值**。
- **跨日与退款对账**：`reconcileJournalWithWorld(world, journal)` 每次载入与收铺都会对齐 `world.social.smallGuild.depositActive`（含 35 金退款），防止脏镜像误报续单已成交。
- **时钟防刷**：全模块不读取 `Date.now()` 推算天数或发奖；刷新/切后台/改系统时间零获利。

## 4. 一键关闭模块（Feature Kill-Switch）

```js
const ENABLE_P01_SHOP_LIFE = false; // 置为 false 即彻底关闭本模块
```
- 关闭时：跳过读取独立手记键、隐藏「主动收铺」按钮、`getReactions` 视为返回 `[]`、不挂载任何 P01 意图处理器。
- 效果：正式服首单、35 金订金、退款、续单、推辞引荐、剑架、巡哨与存档 `forge_world_v01` **100% 回退到原行为**，零数据污染。

## 5. 仍需主创拍板的事项

1. **「铜壶酒馆」命名与台词口径**：目前沿用 `capital/market/lines.js` 试演暂名与短句；是否定名待确认。
2. **三件生活物件（烤炉长拨、铜边直尺、铜丝挂签盒）的形态**：当前采用零新道具的纯叙事 + `journal` 暂存/借物方案；是否未来升格为正式可看图标/背包物品待定。
3. **初日「主动收铺」按钮露出时机**：目前初日不强制收铺，随时可点；是否要等修完布兰断剑或交完首单后再高亮提示，待主创定体验节奏。
4. **街坊小修（酒馆挂钩 / 布兰铁扣）是否给象征性小费**：当前严格零发钱（只留人情与门边变化），避免破坏 `ECONOMY.md` 首单现金模型；是否补 5–10 金工费待评议。
5. **安静早晨的视觉呈现**：当前逻辑在 Day 2+ 开铺标出 `isQuietMorning: true`，正式画面是否配晨光滤镜或炉边面包贴图由主创与美术定。

## 6. 复用与新增代码体积对照（实测 `wc -lc`）

| 分类 | 文件路径 | 行数 | 字节数 | 说明 |
|---|---|---:|---:|---|
| **直接复用（零修改）** | `docs/collab/gemini/world/src/city-life-facts.js` | 716 | 28,600 | 复用订单五重验真、续单/订金查询、剑架状态与艾琳手感描述 |
| **直接复用（零修改）** | `docs/collab/gemini/world/src/inventory.js` | 295 | 10,832 | 复用全材料列表与仓/包只读库存查询 |
| **直接复用（零修改）** | `docs/collab/gemini/world/src/forge-data.js` | 302 | 16,949 | 复用 `ORDER_SLIPS` 与可取得材料表 |
| *复用运行时小计* | *（另测试夹具复用 `state.js` 994 行 / 42,685 B）* | **1,313** | **56,381** | **约 55.1 KB，零复制计价或订单校验公式** |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/utils.js` | 84 | 2,511 | 固定种子 PRNG、冻结与序列化辅助 |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/journal.js` | 642 | 24,882 | v2 独立手记、v0/v1 迁移、损坏/异版本保护与上限校验 |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/shop-facts.js` | 438 | 17,306 | `getShopDay(world, journal)` 只读营业态与防伪造诊断 |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/shop-day.js` | 867 | 27,694 | `startDay`–`closeDay` 纯日循环状态机与意图输出 |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/conditions.js` | 383 | 13,414 | 借物/暂存/修补/首把巡防剑四种可验证条件 |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/events-catalog.js` | 566 | 24,311 | 6 位街坊短事件目录（梅芙/面包师傅/布兰/诺拉/艾琳/掌柜） |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/revisit.js` | 70 | 2,908 | 两选一回访差异与单节点 ≤2 句硬上限 |
| **新增核心运行时** | `docs/collab/gemini/p01-shop-life/src/reactions.js` | 347 | 13,390 | `getReactions` 只读回响、防复庆与无关/剧透过滤 |
| *新增运行时核心合计* | *8 个核心模块（正式接入所需全部逻辑）* | **3,397** | **126,416** | **约 123.5 KB，零外部依赖** |
| **新增离线场景工具** | `docs/collab/gemini/p01-shop-life/src/scenarios.js` | 482 | 20,658 | 固定种子三日场景推演（验收/演示用，正式服无需打包） |
| *新增 `src/` 总计* | *9 个模块* | **3,879** | **147,074** | **约 143.6 KB** |
