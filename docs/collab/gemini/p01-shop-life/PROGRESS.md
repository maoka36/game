# Gemini P01 · 七号铺的第二天进度记录 (`PROGRESS.md`)

- **任务单**：`docs/collab/p01/GEMINI.md`
- **工作分支**：`gemini/p01-shop-life`
- **基线起点**：`36a1ccf`（包含正式像素王都 `0fd0a2a` / 运行源码 `9ab0700`）
- **严格隔离边界**：所有新增与修改仅限 `docs/collab/gemini/p01-shop-life/`；不改动正式 UI、地图、世界存档、计价、美术或现有测试；绝不读写 `forge_world_v01` / `gemini_world_v1` / `forge-squad-v1` / `gemini_feather_proto_v1`。

---

## 第一批（任务 1–4）· 七号铺的日常

- **状态**：✅ 已完成并推送（2026-12-29）
- **本批起点 SHA**：`36a1ccf`
- **远端提交 SHA**：`9227642`（`origin/gemini/p01-shop-life`）
- **已完成任务**：
  1. **任务 1（`src/shop-facts.js`）**：纯只读 `getShopDay(world, journal)`，按真实 `receipt + item + ledger`、库存持有、剑架/候补簿挂签、锻造历史与已见角色推算营业状态，拒绝仅凭布尔旗标杜撰实绩。
  2. **任务 2（`src/shop-day.js`）**：纯函数、可序列化 `startDay`、`offerJobs`、`accept`、`defer`、`decline`、`settle`、`closeDay`，输出意图 `intents` 与上游真实交易分离，绝不直接发钱或篡改物品。
  3. **任务 3（`src/shop-day.js`、`src/journal.js`）**：仅玩家主动收铺才换日，初日不强制收铺；跨天保留 35 金订金、半成品草稿、手记与未履约承诺；刷新/切后台/改系统时间零获利。
  4. **任务 4（`src/scenarios.js`、`data/scenarios-3day.json`）**：固定种子（`1001`、`2002`、`3003`、`4004`）四组三日独立场景，覆盖首作与交易、先完成巡防再见格雷文、无任务照常营业与休息、跨日留存与防篡改。
- **已跑命令与退出码**：
  - `npm ci` → `0`
  - `npm test` → `0`（7 文件 50/50 通过）
  - `python3 capital/package.py` → `0`（`dist/capital/index.html` SHA-256 `cc1eeabf315bd857d0662228a11f89bd3db7656cf1d6fc5d36928f070db84ff6`）
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch1.mjs` → `0`（4/4 通过）

---

## 第二批（任务 5–8）· 六件小事

- **状态**：✅ 已完成并验证（2026-12-29）
- **本批起点 SHA**：`9227642`
- **已完成任务**：
  5. **任务 5（`src/events-catalog.js`）**：设计 6 个短委托/日常互动，覆盖全部 6 位街坊——**面包师傅（`evt-baker-quiet-bread`）**、**诺拉（`evt-nora-ink-measure`）**、**酒馆掌柜（`evt-barkeep-kettle-hook`）**、**布兰（`evt-bran-cart-buckle`）**、**艾琳（`evt-eileen-patrol-check`）**、**梅芙（`evt-maeve-tag-ledger`）**。其中 5 件不强制打铁（仅布兰裂扣含炉活选项，且提供纯叙事应急替代），保留安静的早晨（面包师傅早班长拨）；每件均有具体物件、人物动机、事后变化与短对话。
  6. **任务 6（`src/conditions.js`）**：为**借物（`verifyBorrowCondition`）**、**暂存（`verifyCustodyCondition`）**、**修补（`verifyRepairCondition`）**、**指定剑（`verifyFirstPatrolSword`）**分别实现纯只读可验证条件；仅使用已有可取得材料（`PLAYABLE_MATERIAL_IDS + scrap`），未知高阶材料显式返回 `unobtainable_material_deferred`；涉及非正式背包物件（烤炉长拨、铜边直尺、铜丝挂签盒）全部提供纯叙事与独立 `journal` 记录替代方案。
  7. **任务 7（`src/conditions.js`、`src/shop-day.js`）**：`verifyFirstPatrolSword` 严格使用 `receipt + ledger + item + 买方(hark / sold:hark) + 执用人(eileen)` 五重锚定，显式拒收旧剑（`old_starter_sword`）、寄售剑（`consigned_sword`）、已佩戴剑（`equipped_sword`）、未成形训练坯（`unformed_training_blank`）、续单/他单剑（`followup_order_not_first`）及无凭据布尔旗标（`unverified_flag_only`）；缺料时返回缺口并允许推辞、暂缓或纯叙事替代。
  8. **任务 8（`src/revisit.js`、`src/events-catalog.js`）**：每件事件均提供至少 2 种接受选择 + 暂缓 + 婉拒，且对应不同人物回访台词；单节点严格不超过 2 句短对白（`MAX_LINES_PER_NODE = 2`）；守住街灯小公会、金狮与白羽关系边界，绝不强加恋爱、战斗、入会或世界观结论，亦不替未参与画图的诺拉杜撰小灯图。
- **已跑命令与退出码**：
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch1.mjs` → `0`（4/4 通过，更新 `data/scenarios-3day.json`）
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch2.mjs` → `0`（4/4 通过）
  - `npm test` → `0`（7 文件 50/50 通过）
- **本批提交 SHA**：待本批推送后记录于第三批断点
- **下一步（断点）**：进入第三批（任务 9–12）——补齐版本化独立 `journal` 迁移与损坏/异版本保护 + `MIGRATION.md`、只读回响接口 `getReactions(world, journal, ctx)`、6 件事×5 类测试与 1000 组固定种子性质测试（含最短失败复现器），以及给 Codex 的一页 `INTEGRATE.md`。
