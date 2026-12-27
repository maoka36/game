# 《炉印与远征》P00 王都回访与人物行动交付进度（L01–L16）

- **仓库与分支**：`maoka36/game` · `gemini/p00-city-life`
- **上轮 `gemini/world-continuity` 最终 SHA**：`24d58a8de96c93366249ab941bce0687c528e125`
- **本轮合并基线 SHA**：`1bb2a2db0cbc1278978dc884b80ed8d5d9b23859`（已验证包含 `964b20d` 与 `24d58a8`，原上轮分支未改动）

## 批次进度总览

| 批次 | 任务编号 | 状态 | 核心交付与实测摘要 |
|---|---|---|---|
| Batch 1 | L01–L04 | ✅ 已完成 | 新增只读单一事实查询 `src/city-life-facts.js`（以 `orderId + itemId + ledgerId` 与买家/持用人/出售归属核验 `order-small-guild-01`、`order-small-guild-deposit-01`、`order-big-guild-coop-01`，免疫 `receiptNo` 碰号与布尔残标），按 `ROOMS.md` 输出 `royal-hall/register` 与 `lamp-backroom/rack` 只读状态与空白/交件样本并挂载至 `window.__CLAUDE_ART_HOOKS__` 与占位街区渲染；`tests/check-city-life-b1.mjs`、`order-check.mjs`（43/43）、`npm test`（37/37）全通过 |
| Batch 2 | L05–L08 | ✅ 已完成 | 新增数据驱动王都巡哨引擎 `src/city-patrol.js`（艾琳 3 停靠点平滑循环、不堵门不穿墙、受隔墙 LOS 约束、对话暂停/关窗恢复）、`renderer.js` 占位巡哨骑士与真交付统一武器绘制、艾琳/梅芙/格雷文/诺拉三熟人真实对话与 `royal-hall/register` / `lamp-backroom/rack` 交互；`tests/check-city-life-b2.mjs` 实触通过（含店门往返、失焦/重载、三视口双指取消与静止 0 写档） |
| Batch 3 | L09–L12 | ✅ 已完成 | 在现有铁匠手记 `src/notebook-overlay.js` 与 `src/map-overlay.js` 落地亲历后才记录的单次回访卡片（签收人哈克/执用人艾琳/作品/炉印/原收据）、双向核对与可关闭指南（不传送）、续单（订金在手/退还取消/结清）与大公会合作（引荐/暂辞/接受/结清）区分显示且绝不替换首单之剑；`tests/check-city-life-b3.mjs` 四处重载节点全通过（`cityLife=287B`、单键 `gemini_world_v1`、静止 `0` 写档） |
| Batch 4 | L13–L16 | 🚧 进行中 | 正反向两条纯新档无参真敌实走（`check-city-life-b4.mjs`）、`run-city-life-all.mjs` 总入口、三视口实触与截图/轨迹、干净副本全量回归、Codex 一页接入说明与独立试玩包 |
