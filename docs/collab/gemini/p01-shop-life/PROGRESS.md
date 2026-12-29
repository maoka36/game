# Gemini P01 · 七号铺的第二天进度记录 (`PROGRESS.md`)

- **任务单**：`docs/collab/p01/GEMINI.md`
- **工作分支**：`gemini/p01-shop-life`
- **基线起点**：`36a1ccf`（包含正式像素王都 `0fd0a2a` / 运行源码 `9ab0700`）
- **严格隔离边界**：所有新增与修改仅限 `docs/collab/gemini/p01-shop-life/`；**零改动**正式 UI、地图、世界存档、计价、美术或现有测试；绝不读写 `forge_world_v01` / `gemini_world_v1` / `forge-squad-v1` / `gemini_feather_proto_v1`。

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
- **下一步**：进入第二批（任务 5–8）。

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
- **下一步**：进入第三批（任务 9–12）。

---

## 第三批（任务 9–12）· 断点和交接

- **状态**：✅ 已完成并推送（2026-12-29）
- **本批起点 SHA**：`008d9e8`
- **远端提交 SHA**：`62c7ba0`（`origin/gemini/p01-shop-life`）
- **已完成任务**：
  9. **任务 9（`src/journal.js`、`MIGRATION.md`）**：`schemaVersion = 2` 版本化独立手记与迁移说明，覆盖老档 v0/v1、损坏 JSON/空串、异版本 v99 与误传主存档只读回退、重复事件去重、第二次营业、跨天未完成和 35 金订金退款对账；硬阻断所有真实浏览器存档键。
  10. **任务 10（`src/reactions.js`）**：纯只读 `getReactions(world, journal, context)` 及 `markReactionsSeen`，输出 `npcId / eventId / action / emotionCandidates / line / evidence`，不重复庆祝，无关场景/后续剧透/无关受托人/无凭据旗标返回空 `[]`。
  11. **任务 11（`tests/check-batch3.mjs`、`data/failures.json`）**：6 件事 × 5 类（接/拒/延后/重复/重载 = 30/30 通过）测试矩阵 + 1,000 组固定种子（`seed 1..1000`）性质测试全绿（0 失败，最大日志 `36/96`、最大体积 `18,545/49,152` B，最短失败复现缩减器自测通过）。
  12. **任务 12（`INTEGRATE.md`）**：给 Codex 的一页接入说明（接入点、契约、存档风险、一键关闭开关、5 项主创待决项、复用 56.4 KB / 新增核心 126.4 KB 实测对照）。
- **已跑命令与退出码**：
  - `node docs/collab/gemini/p01-shop-life/tests/check-batch3.mjs` → `0`（7/7 通过，30/30 矩阵 + 1,000/1,000 固定种子）
  - `npm test` → `0`（7 文件 50/50 通过）
- **下一步**：进入第四批（任务 13–16）。

---

## 第四批（任务 13–16）· 可直接验收

- **状态**：✅ 已完成并验证（2026-12-29）
- **本批起点 SHA**：`62c7ba0`
- **远端提交 SHA**：见本批推送输出（推送后同步回传交付摘要）
- **已完成任务**：
  13. **任务 13（`run.mjs`、`README.md`、`data/three-day-trace.json`、`data/scenarios-3day.json`、`data/failures.json`）**：交付一键重跑入口 `node docs/collab/gemini/p01-shop-life/run.mjs`，单命令复跑批 1–3 全套断言、6×5 矩阵、1,000 组固定种子性质测试、导出三天状态轨迹并校验隔离与全部交付文件。
  14. **任务 14（`demo/`、`tests/check-demo-touch.mjs`、`data/demo-touch-report.json`、`screenshots/`）**：完成隔离静态触屏样片，明确标明「隔离样片 · 不写正式存档」与「合成存档预设」；在内置浏览器实测 `320×568`、`390×844`、`844×390` 三视口（首轮实测捕获 `320×568` 首屏主按钮落在底栏区并已立刻将主操作置顶复验至 `scrollY=0` 零遮挡、0px 横向溢出、0 控制台/页面报错），产出 4 张关键画面截图。
  15. **任务 15（`reports/smoke-before.md`、`reports/smoke-after.md`、`tests/smoke-capital.mjs`）**：完成前后两份独立 `/capital/` 正式离线包只读冒烟报告，验证首单（1 钢 9 铁木柄 108 金 → 203 金）、35 金订金（238 金）、退款（203 金）、重接与续单（2 钢 8 铁皮缠柄 144 金 / 余款 109 金 → 347 金）、首剑留架不变和推辞大公会引荐（0 惩罚维持 347 金）前后完全一致；重建 `dist/capital/index.html` 与 `dist/forge-v01.zip` SHA-256 逐字节相同且零开发跳转。
  16. **任务 16（`PROGRESS.md`、diff 核对与最小模块/暂缓项清单）**：核对 `git diff --name-only 36a1ccf..HEAD` 仅含 `docs/collab/gemini/p01-shop-life/`，完整记录四批起点、命令退出码与 SHA，并给出最小可采用模块、暂缓项与未实测项说明。
- **已跑命令与退出码**：
  - `node docs/collab/gemini/p01-shop-life/run.mjs` → `0`（批 1 4/4 + 批 2 4/4 + 批 3 7/7 + 1,000/1,000 种子 + 19 项交付物与零正式键写回核验）
  - `python3 capital/package.py`（前后各跑一次）→ `0`（`index.html` 与 `forge-v01.zip` SHA-256 逐字节一致，静态检测 `hasDemoSpot=false / hasDebugTeleport=false / hasP01Bundled=false`）
  - `npm test` → `0`（7 文件 50/50 通过）
  - 内置浏览器三视口样片实测（`320×568`、`390×844`、`844×390`）→ 全部通过（0 报错、0 溢出、`scrollY=0` 零遮挡）
  - 内置浏览器 `/capital/` 前后两次独立只读冒烟（`390×844`）→ 全部通过（`80→95→203→238→203→238→347 金`，0 报错）
- **下一步**：交由 Codex 按 `INTEGRATE.md` 审阅并按需挂接最小可采用模块；正式服接线前等待主创拍板 `INTEGRATE.md` 第 5 节的 5 项设计待决项。

---

## 可采用的最小模块与暂缓项（任务 16 收口）

### 1. 推荐 Codex 首轮直接采用的最小模块（约 58 KB 核心只读 + 换日骨架）
若 Codex 希望分步接线、把正式服改动降到最低，只需先挂接以下 4 个纯文件（零 UI 侵入、一键开关可控）：
1. `src/utils.js`（2.5 KB）
2. `src/journal.js`（24.9 KB）— 独立版本化手记 v2（另起专用存储键，零风险）
3. `src/shop-facts.js`（17.3 KB）— `getShopDay(world, journal)` 只读营业态与防伪造诊断
4. `src/conditions.js`（13.4 KB）— `verifyFirstPatrolSword` 首把巡防剑五重防冒充校验

第二阶段再按需开启：
- `src/shop-day.js`（27.7 KB）— 主动收铺与跨日留存状态机
- `src/events-catalog.js` + `src/revisit.js` + `src/reactions.js`（40.6 KB）— 6 位街坊互动、两选一回访差异与 `getReactions` 回响

### 2. 明确暂缓项（本轮不接入正式服）
- **未知/高阶材料与配方**（黑曜钢、赤晶钢、寒霜铁、星银、陨铁、龙心钢、星鸣钢等 Stage 4–6 内容）：已在 `conditions.js` 显式标记 `unobtainable_material_deferred`。
- **三件生活物件升格为正式背包物品**（烤炉长拨、铜边直尺、铜丝挂签盒）：暂以纯叙事 + `journal.custody / loans` 替代，不污染现有 12 格背包与正式经济。
- **街坊小修现金工费 / 第二套市场商店经济**：暂不发钱，避免扰动已验证的 `ECONOMY.md` 首单与 35 金订金模型。
- **恋爱、强制战斗、强制加入街灯/金狮、中后期钟舌主线剧透**：已通过 `reactions.js` 剧透守卫与 `events-catalog.js` 关系边界硬性排除。
- **正式像素美术动画与表情贴图挂载**：由 Codex 与美术在接入 `action` / `emotionCandidates` 时统一落地。

### 3. 未实测项明确标明
- **真实手机硬件与发布容器**：本轮三视口（`320×568` / `390×844` / `844×390`）与 `/capital/` 前后冒烟均在 **macOS 桌面端内置浏览器**模拟视口完成；**尚未**在真实 Android/iOS 手机硬件、Safari/Chrome 移动端真机触控热区、系统安全区实值及 B 站 Toy 容器中实测。
- **独立宿主终端 CDP 脚本**：`tests/check-demo-touch.mjs` 与 `tests/smoke-capital.mjs` 已按仓库现有 `cdp-touch.mjs` 规范写成并随包交付，但因当前受限沙箱禁止进程内 `127.0.0.1` 回环连接，本轮浏览器真机点击与截图实测通过宿主机内置浏览器子代理完成，这两份命令行脚本未在当前沙箱进程内直接执行完毕。
