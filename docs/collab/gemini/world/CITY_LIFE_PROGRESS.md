# 《炉印与远征》P00 王都回访与人物行动交付进度（L01–L16）

- **仓库与分支**：`maoka36/game` · `gemini/p00-city-life`
- **上轮 `gemini/world-continuity` 最终 SHA**：`24d58a8de96c93366249ab941bce0687c528e125`
- **本轮合并基线 SHA**：`1bb2a2db0cbc1278978dc884b80ed8d5d9b23859`（已验证包含 `964b20d` 与 `24d58a8`，原上轮分支未改动）

## 批次进度总览

| 批次 | 任务编号 | 状态 | 核心交付与实测摘要 |
|---|---|---|---|
| Batch 1 | L01–L04 | ✅ 已完成 | 新增只读单一事实查询 `src/city-life-facts.js`（以 `orderId + itemId + ledgerId` 与买家/持用人/出售归属核验 `order-small-guild-01`、`order-small-guild-deposit-01`、`order-big-guild-coop-01`，免疫 `receiptNo` 碰号与布尔残标），按 `ROOMS.md` 输出 `royal-hall/register` 与 `lamp-backroom/rack` 只读状态与空白/交件样本并挂载至 `window.__CLAUDE_ART_HOOKS__` 与占位街区渲染；`tests/check-city-life-b1.mjs`、`order-check.mjs`（43/43）、`npm test`（37/37）全通过 |
| Batch 2 | L05–L08 | 🚧 进行中 | 城防巡哨艾琳城内巡逻与停靠、认剑反馈、梅芙/格雷文/诺拉三熟人真实对话与不打断散步 |
| Batch 3 | L09–L12 | ⏳ 待执行 | 铁匠手记亲历回访、双向核对挂签与艾琳佩剑、续单/大公会合作后续变化与中途离开存档保护 |
| Batch 4 | L13–L16 | ⏳ 待执行 | 双人无参真敌正反向路线、`tests/run-city-life-all.mjs`、三视口实触与全量干净工作树回归、Codex 接入说明与独立试玩包 |
