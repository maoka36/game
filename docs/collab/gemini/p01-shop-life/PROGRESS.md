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

- **状态**：✅ 已完成并推送（2026-12-29）
- **本批起点 SHA**：`9227642`
- **远端提交 SHA**：`008d9e8`（`origin/gemini/p01-shop-life`）
- **已完成任务**：
  5. **任务 5（`src/events-catalog.js`）**：6 位街坊短事件（梅芙、面包师傅、布兰、诺拉、艾琳、酒馆掌柜），5 件不强制打铁并保留安静的早晨；每件具备具体物件、动机、事后变化与短对白。
  6. **任务 6（`src/conditions.js`）**：借物、暂存、修补、指定剑四类纯只读可验证条件；仅限可取得材料，未知材料延后，新增生活物件均提供纯叙事与独立 `journal` 替代方案。
  7. **任务 7（`src/conditions.js`）**：`verifyFirstPatrolSword` 严格五重验真，拒收旧剑、寄售剑、已佩戴剑、未成形训练坯、续单及纯布尔旗标；缺料时允许推辞或暂缓。
  8. **任务 8（`src/revisit.js`、`src/events-catalog.js`）**：至少 2 种接受选择 + 暂缓 + 婉拒与人物回访差异，单节点 ≤2 句短对白，守住街灯/金狮/白羽关系边界。
- **已跑命令与退出码**：
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch1.mjs` → `0`（4/4 通过）
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch2.mjs` → `0`（4/4 通过）
  - `npm test` → `0`（7 文件 50/50 通过）

---

## 第三批（任务 9–12）· 断点和交接

- **状态**：✅ 已完成并验证（2026-12-29）
- **本批起点 SHA**：`008d9e8`
- **已完成任务**：
  9. **任务 9（`src/journal.js`、`MIGRATION.md`）**：完成 `schemaVersion = 2` 版本化独立手记与迁移说明，全覆盖 v0/v1 老档迁移、损坏 JSON/空串回退保护、v99 异版本与误传主存档只读保护、重复事件去重、第二次营业续存、跨天未完成保留和 35 金订金退款对账；通过 `assertIsolatedStorageKey()` 硬阻断全部真实浏览器存档键。
  10. **任务 10（`src/reactions.js`）**：实现纯只读 `getReactions(world, journal, context)` 及 `markReactionsSeen`，输出 `npcId / eventId / action / emotionCandidates / line / evidence`；重复打开页面不重复庆祝；场景无关、揭露后续剧情（8 类未来剧透主题与敏感词拦截）、受托人不相干或无凭据旗标时严格输出空数组 `[]`。
  11. **任务 11（`tests/check-batch3.mjs`、`data/failures.json`）**：完成 6 件事 × 5 类（接/拒/延后/重复/重载 = 30/30 通过）测试矩阵；执行 1,000 组固定种子（`seed 1..1000`）多日事件序列性质测试，1,000/1,000 全部满足账目守恒、世界只读不变、唯一物主、唯一结算和日志体积上限（实测最大日志 `36/96` 条、最大序列化体积 `18,545/49,152` 字节，累计唯一结算 `457` 次，最高推演至第 `10` 天），并自测验证最短失败复现缩减器（12 步缩至 2 步）。
  12. **任务 12（`INTEGRATE.md`）**：交付一页 Codex 接入说明，明确接入点、可序列化输入输出契约、存档隔离风险、一键关闭开关（`ENABLE_P01_SHOP_LIFE = false`）、5 项待主创拍板项，并附 `wc -lc` 实测的复用代码（`1,313` 行 / `56,381` B）与新增核心运行时代码（`3,397` 行 / `126,416` B）体积对照。
- **已跑命令与退出码**：
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch1.mjs` → `0`（4/4 通过）
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch2.mjs` → `0`（4/4 通过）
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch3.mjs` → `0`（7/7 通过，含 30/30 矩阵与 1,000/1,000 固定种子性质测试）
  - `npm test` → `0`（7 文件 50/50 通过）
- **本批提交 SHA**：待本批推送后记录于第四批断点
- **下一步（断点）**：进入第四批（任务 13–16）——交付一键验收入口 `run.mjs`、`README.md`、三天状态轨迹 `data/three-day-trace.json`、可触控独立静态样片（验证 `320×568`、`390×844`、`844×390` 无遮挡并附关键截图）、前后两份正式主包只读冒烟报告、最终 diff 核对与最小可采用模块/暂缓项清单。
