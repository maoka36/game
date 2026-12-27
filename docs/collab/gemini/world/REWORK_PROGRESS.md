# Gemini 第三轮返工进度 · 让每一份料、每一把剑和每一笔钱都能对上 (`docs/collab/gemini/world/REWORK_PROGRESS.md`)

- **分支**：`gemini/forge-rework`（派工基线 `58df22b75bbbd4d5fddeaa3fedc844560442bab3`）
- **唯一可玩入口**：仓库根目录运行 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`（普通试玩不加 `?noEnemies=1`）
- **边界守则**：改动严格限于 `docs/collab/gemini/world/` 与必要交接文档，不改主程序 `src/`、`tests/`、`package.json`、`index.html`、第一轮入口、正式存档 `forge-squad-v1`、`docs/collab/feather.json`、`docs/collab/world-routes.json` 或 Codex 验收文件。

## 六批 24 项返工实录（R01–R24）

| 批次 / 编号 | 状态 | 原复现现象 | 变更位置 | 可执行复测命令与实际结果 | 剩余项 |
|---|---|---|---|---|---|
| **第一批 R01–R04** | ✅ 通过 | ① 基线 `order-check.mjs` 42/43 失败（`counter/featherSteel` 拒收 `needSteel`）；② 零黄金十金方与零锤压印可刷金 `80→660→1178→1696`；③ 收藏单 `buyerId`/`owner` 写为 `smith` 且已结清票仍带回炉前；④ 十格 `+` 加新料覆盖已加合金 | `src/forge-tx.js`（新增单一压印与去向事务层）、`src/pricing.js`、`src/forge-data.js`、`src/forge-rules.js`、`src/forge-overlay.js`、`src/counter-overlay.js`、`src/bag-overlay.js`、`src/state.js`、`tests/check-rework-b1.mjs`、`tests/check-forge-b1.mjs` | `node docs/collab/codex/rework/order-check.mjs` → **43/43 (exit 0)**；`WORLD_URL=http://127.0.0.1:5182/docs/collab/gemini/world/index.html?noEnemies=1 node docs/collab/gemini/world/tests/check-rework-b1.mjs` → **PASS**（零黄金与零锤全拦截现金留 80；新档真采 4 钢 4 秘银炼 3 羽钢造 4铁3羽3秘 钢当量精确 2.0 柜台实收 138；商驿买够 10 金交付塞文 `sold:savin` 实收 540+40 且已结清票撤离炉前；两步寄售确认防连点）；`check-forge-b1.mjs` → **PASS** | — |
| **第二批 R05–R08** | ✅ 通过 | ① 野外击敌拾钱进了临时 `Forge`（60→70），玩家仍 80；② 矿洞采 4 秘银造完燕返后行囊里仍留着 4 秘银；③ 双满包时米拉铜扣消失、矿洞溢出矿无法在洞内拾取且读档满血、商驿满包扣 42 金却留驿站地上、买两批 84 金交一单复购却把 84 全算进本单成本；④ 新档仅知十铁剑就能授权芬恩打 1 钢 4 铁单 | `src/inventory.js`（新增仓库+行囊互斥单一事实源）、`src/state.js`、`src/forge-tx.js`、`src/forge-overlay.js`、`src/world-engine.js`、`src/renderer.js`、`src/explore-overlays.js`、`src/apprentice-overlay.js`、`src/ledger-overlay.js`、`src/bag-overlay.js`、`src/main.js`、`tests/check-rework-b2.mjs` | `WORLD_URL=http://127.0.0.1:5182/docs/collab/gemini/world/index.html?noEnemies=1 node docs/collab/gemini/world/tests/check-rework-b2.mjs` → **PASS**（开真敌实测击敌 31→29 现金 80→97 领队保莱恩 atk=280；矿洞采 4 秘银造燕返后行囊秘银归 0；洞内塌石血量重载不回满；双满包米拉铜扣暂存待领、洞内溢出钢/秘银可见可拾；商驿满包随身拒扣 0 金、直运炉房仓不落地、两批 84 金 FIFO 单笔复购实算 42 金净赚 +68 金余二批 4 钢；芬恩新档锁熟方门槛、连点退料/验收各只生效一次） | — |
| **第三批 R09–R12** | ⏳ 进行中 | — | — | — | 半炉完整续打、坏字段兼容、锁格/预设、新手节奏与去开局泄题 |
| **第四批 R13–R16** | ⏳ 待开发 | — | — | — | 统一实战/试刀计算、同坯对照与三人九组、统一作品绘制与样式接线、实走事件归因 |
| **第五批 R17–R20** | ⏳ 待开发 | — | — | — | 真实事件手记、小公会实打实成长阶段、停下权利、普通开敌完整新档双路线 |
| **第六批 R21–R24** | ⏳ 待开发 | — | — | — | 旧脚本合法前置修复与身份竞态排查、四视口/J1–J4/性能采样、干净副本总复测与交回 |
