# Gemini P01 · 七号铺的第二天进度记录 (`PROGRESS.md`)

- **任务单**：`docs/collab/p01/GEMINI.md`
- **工作分支**：`gemini/p01-shop-life`
- **基线起点**：`36a1ccf`（包含正式像素王都 `0fd0a2a` / 运行源码 `9ab0700`）
- **严格隔离边界**：所有新增与修改仅限 `docs/collab/gemini/p01-shop-life/`；不改动正式 UI、地图、世界存档、计价、美术或现有测试；绝不读写 `forge_world_v01` / `gemini_world_v1` / `forge-squad-v1` / `gemini_feather_proto_v1`。

---

## 第一批（任务 1–4）· 七号铺的日常

- **状态**：✅ 已完成并验证（2026-12-29）
- **本批起点 SHA**：`36a1ccf`
- **已完成任务**：
  1. **任务 1（`src/shop-facts.js`）**：实现纯只读 `getShopDay(world, journal)`，复用 `city-life-facts.js` 与 `inventory.js` 按真实 `receipt + item + ledger`、库存持有、剑架/候补簿挂签、锻造历史和已见角色推算营业状态；严格拒绝仅凭布尔旗标（如无凭据的 `smallOrderDone`、`bran.repaired`、`depositActive.status='held'`、`forgeCount` 等）杜撰实绩，并输出 `unverifiedFlags` 诊断列表。
  2. **任务 2（`src/shop-day.js`）**：实现纯函数、输入输出均可 JSON 序列化的 `startDay`、`offerJobs`、`accept`、`defer`、`decline`、`settle`、`closeDay`。严格与上游真实交易分离，只输出可审计的 `intents` 供 Codex 接入层处理，绝不直接改钱、扣料或篡改物品归属。
  3. **任务 3（`src/shop-day.js`、`src/journal.js`）**：仅玩家主动触发 `closeDay({ initiatedBy: 'player' })` 才换日（拒绝 `auto`/`clock`/`background`/`reload` 自动换日），初日绝不强制收铺（`forceCloseDay1: false`）；跨天保留 35 金订金引用、十格半成品草稿/携带订单、手记记录、未履约承诺、暂存物与借出物；刷新、切后台、前后篡改系统时间（+72h/-48h）零获利、零重摇、零换日。
  4. **任务 4（`src/scenarios.js`、`data/scenarios-3day.json`）**：固定种子（`1001`、`2002`、`3003`、`4004`）生成四组三日独立场景，覆盖首作与交易、先完成巡防再见格雷文、无任务照常营业与休息、跨日留存与时钟防篡改及订金退款对账。
- **已跑命令与退出码**：
  - `npm ci` → 退出码 `0`
  - `npm test` → 退出码 `0`（7 个测试文件，50/50 全部通过）
  - `python3 capital/package.py` → 退出码 `0`（`dist/capital/index.html` SHA-256 `cc1eeabf315bd857d0662228a11f89bd3db7656cf1d6fc5d36928f070db84ff6`）
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch1.mjs` → 退出码 `0`（4/4 通过，并生成 `data/scenarios-3day.json`）
- **本批提交 SHA**：待本批提交后记录于下批断点
- **下一步（断点）**：进入第二批（任务 5–8）——设计 6 个街坊短委托/日常互动（梅芙、面包师傅、布兰、诺拉、艾琳、酒馆掌柜），补全借物/修补/指定剑/暂存四种可验证条件、首把巡防剑严格防冒充核验、缺料推辞/暂缓与两选一回访差异。
