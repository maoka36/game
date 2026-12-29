# Gemini P01 · 让七号铺的第二天也有事可做 (`docs/collab/gemini/p01-shop-life/`)

- **工作分支**：`gemini/p01-shop-life`（基于正式像素王都 `0fd0a2a` / 源码 `9ab0700` / 派单基线 `36a1ccf`）
- **职责边界**：本目录全部为独立纯逻辑、隔离静态触屏样片、自动化测试、只读主包冒烟报告与 Codex 接入说明；**零改动**正式 UI、地图、世界存档、计价、美术或现有测试。正式服接线由 Codex 负责。

## 一键重跑所有逻辑、场景与断言

```bash
# 纯 Node 全量复跑（批1-批3全部断言、6×5事件矩阵、1000组固定种子性质测试、三日轨迹导出、隔离核对）
node docs/collab/gemini/p01-shop-life/run.mjs

# 含本地无头 Chrome CDP 真触控验证（320×568 / 390×844 / 844×390 样片 + /capital/ 只读冒烟）
node docs/collab/gemini/p01-shop-life/run.mjs --browser
```

## 目录与交付物索引

| 路径 | 对应任务 | 说明 |
|---|---|---|
| `src/shop-facts.js` | 任务 1 | 只读 `getShopDay(world, journal)`：按真实完成、持有、挂签、锻造历史和已见角色推算营业态，拒绝仅凭布尔旗标杜撰实绩 |
| `src/shop-day.js` | 任务 2、3 | 纯函数、可序列化 `startDay / offerJobs / accept / defer / decline / settle / closeDay`；只输出意图 `intents`，仅玩家主动收铺换日，跨日留存订金/半成品/手记/承诺，免疫刷新/切后台/改系统时间 |
| `src/scenarios.js` | 任务 4 | 固定种子（`1001/2002/3003/4004`）生成四组三日独立合成场景（首作交易、先巡防再见格雷文、无任务营业、防篡改与退款） |
| `src/events-catalog.js` | 任务 5、8 | 6 个街坊短互动（梅芙、面包师傅、布兰、诺拉、艾琳、酒馆掌柜），5 件不强制打铁、保留安静早晨、单节点 ≤2 句短对话、两选一与回访差异 |
| `src/conditions.js` | 任务 6、7 | 借物、暂存、修补、指定剑四种可验证条件；`verifyFirstPatrolSword` 五重锚定，拒收旧剑/寄售/已佩戴/训练坯/续单；缺料可推辞或暂缓 |
| `src/revisit.js` | 任务 8 | 人物回访差异解析（含诺拉未画图不杜撰守卫、艾琳真实手感复用） |
| `src/journal.js` & `MIGRATION.md` | 任务 9 | `schemaVersion = 2` 版本化独立手记，覆盖老档 v0/v1、损坏档、异版本 v99、重复事件、次日营业、跨天未完成、订金退款；硬阻断真实存档键 |
| `src/reactions.js` | 任务 10 | 只读 `getReactions(world, journal, ctx)`，输出 `npcId/eventId/action/emotionCandidates/line/evidence`，不重复庆祝，无关场景/后续剧透/无关受托人返回空 `[]` |
| `tests/check-batch1~3.mjs` | 任务 1–11 | 分批独立验证脚本（含 6×5 = 30 项矩阵测试与 1,000 组固定种子性质测试 + 最短失败复现缩减器） |
| `INTEGRATE.md` | 任务 12 | 给 Codex 的一页接入说明（接入点、契约、存档风险、一键关闭开关、主创待决项、复用与新增体积对照） |
| `run.mjs` | 任务 13 | 一键重跑入口 |
| `demo/` & `tests/check-demo-touch.mjs` | 任务 14 | 独立静态触屏样片与 `320×568` / `390×844` / `844×390` 无遮挡触控校验脚本及关键截图（`screenshots/`） |
| `reports/smoke-before.md` & `smoke-after.md` | 任务 15 | 正式离线包 `/capital/` 前后两份只读冒烟报告（首单、35 订金、退款、续单、推辞引荐前后一致，零开发跳转） |
| `data/` | 任务 4、11、13 | `scenarios-3day.json`、`three-day-trace.json`、`failures.json`、`demo-touch-report.json` |
| `PROGRESS.md` | 任务 16 | 四批起点、已跑命令与退出码、远端 SHA、断点、最小可采用模块、暂缓项与未实测项清单 |

## 预览隔离触屏样片

在仓库根目录启动本地静态服务（例如 `npx vite --port 5180` 或 `python3 -m http.server 5180`），浏览器打开：

```text
http://127.0.0.1:5180/docs/collab/gemini/p01-shop-life/demo/index.html
```

> 页面顶部始终标注 **「隔离样片 · 不写正式存档」** 与 **「合成存档预设」**，仅使用隔离键 `gemini_p01_shop_journal_demo_v2`，不会改动 `forge_world_v01` 或任何历史存档键。
