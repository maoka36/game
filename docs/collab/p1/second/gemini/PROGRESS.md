# Gemini · 梅芙试单与第二炉教学进度记录

- **分支**：`gemini/p1-second-forge`
- **基线提交**：`2fba3c72c15358083df89a9df70c9981fedea47f`（共同基线 `1559239b`，含 `Claude 7c9956e`、`Gemini becd6f1`、`b86f9b0`）
- **边界遵守**：不修改 `capital/next-blade/*`、`capital/main.js`、主存档 `SCHEMA_VERSION`、角色动画、城市路线与 `main` 分支；旧入口（`dist/capital`，`forge_world_v01`）保留原有缺料救济与普通现货模式。

---

## Stage 1 · P0.1 供料资格冲突复现与新旧入口差异核对（已完成）

### 1. 实测核对的新旧入口差异（真实交付布兰首炉后）
在连玩入口（`node capital/next-blade/build.mjs --play` → `dist/next-play/index.html`，存档键 `forge_next_play_v1`）完整走完真实布兰首单（`startCommission` → 四工序新造 → `finishCommissionSword` → `signCommission` → `deliverCommission` → `closeEpilogue`）并在梅芙推料节点（`nextBlade = 'e'`）停下后，实测存档状态如下：

| 核对维度 | 旧入口（`dist/capital` · `forge_world_v01`） | 连玩入口（`dist/next-play` · `forge_next_play_v1`） |
|---|---|---|
| 金币 / 执照 / 布兰首单 | `gold = 95`（`80 + 15`），`licensed = true`，`bran.commission.state = 'delivered'`、`epilogue = true`，`sw-forged-*` 归属 `sold:bran` | 完全一致（`gold = 95`，`commissionStage === 'done'`） |
| 库存与行囊（布兰自带客料未动库存） | 炉房仓 `13铁 2钢` + 行囊 `5铁 2钢` = 合计 `18铁 4钢` | 完全一致（`18铁 4钢` 完好保留） |
| 货架现货与旧剑 | `sw-starter-01`（`equipped:smith`）、`sw-shelf-plain`（`warehouse`，木柄重12钢2，原价 `108金`）、`sw-shelf-pref`（`warehouse`，皮柄重12钢2，原价 `98金`） | 完全一致（两把货架剑均符合 `order-small-guild-01` 数值要求） |
| 剧情标志 | 需在旧面包房后屋点 `#ch1-maeve-accept` 写入 `chapter1.maeveDecision = 'guided_small_guild'` | 走 `next-blade/guild.js` 推料演出，**不写** `chapter1.maeveDecision`（仍为 `null`），仅记录 `nextBlade = 'e'` |
| `evaluateMaevePatrolSupplyOffer` 行为 | 设计目标为「城内真缺料救济」，有现货或可自配时理应拒供 | 连续触发 3 处硬冲突，导致梅芙推料后无法直接开炉 |

### 2. 三处复现冲突（已在 `capital/second-commission.test.mjs` 固化）
1. **旧剧情标志冲突**：`chapter1.maeveDecision` 为 `null`，`evaluateMaevePatrolSupplyOffer` 直接返回 `not_guaranteed_by_maeve`。
2. **货架现货冲突**：即使补设 `chapter1.maeveDecision = 'guided_small_guild'`，因货架已有 `sw-shelf-plain` 与 `sw-shelf-pref`，返回 `has_warehouse_sword`。
3. **自有库存可自配冲突**：即使卖掉/移除两把货架剑，因首炉由布兰自备料、玩家仍有 `18铁 4钢` 可配 `standard_steel_sword`，仍返回 `has_craftable_known_plan`。

结论：不得在普通模式全局放宽 `evaluateMaevePatrolSupplyOffer`，也不得要求玩家卖装备/清空背包/走旧担保链；应新增由 Codex 在梅芙授权节点显式调用的连玩试单模块 `docs/collab/gemini/world/src/second-commission.js`，从接单起即锁定「亲手新造梅芙专料剑」。

### 3. 本段验证命令与结果
- 新增复现测试：`capital/second-commission.test.mjs`
- 执行 `npx vitest run capital/second-commission.test.mjs` 与 `npm test`：全部通过（详见下一段汇总）。
