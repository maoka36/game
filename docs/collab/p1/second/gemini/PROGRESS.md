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
- 执行 `npx vitest run capital/second-commission.test.mjs`：1/1 通过。
- **Stage 1 远端提交 SHA**：`61ce17a292c1acaac7f5d6563022222a3f6730ae`

---

## Stage 2 · P0.2–P0.3 连玩试单接口（`second-commission.js`）与双层防替交/原子交易安全（已完成）

### 1. 本段改动清单
- **新增** `docs/collab/gemini/world/src/second-commission.js`：
  - 导出连玩试单授权工厂与四大核心接口：`createMaeveTrialGrant`、`acceptTrial`、`getTrialStatus`、`previewTrial`、`submitTrial`。
  - 导出锻造与双向核对生命周期辅助：`setTrialHandleChoice`、`startTrialForge`、`saveTrialCraft`、`abandonTrialForge`、`finishTrialForge`、`recordTrialRackCheck`、`recordTrialEileenCheck`、`isCampaignTrialActive`、`buildTrialFacts`、`FINN_SECOND_FORGE_CUE`。
  - **授权防绕过**：`acceptTrial({ grant })` 要求模块内私有 `Symbol` 封印的 `createMaeveTrialGrant()` 对象，URL 参数、原始 JSON 或客户端布尔值（如 `{ force: true }`）均返回 `missing_campaign_grant`。
  - **明确前置状态与幂等恢复**：未交布兰首单（`bran_not_delivered`）、已有其他未结活动订单（`other_active_order`）、已有自有草稿（默认 `has_own_draft`，传 `draftPolicy: 'preserve'` 时隔离保留草稿并接单）、已交货（`already_delivered`）均有明确返回；重复授权与重载恢复幂等不复制材料/剑/钱。
  - **共享交接事实与入账时刻**：`buildTrialFacts` 仅输出真实已存在字段（`orderId` / `itemId` / `grip` / `weight` / `handle` / `paidGold` / `receiptNo`），绝不用假值补齐；`submitTrial({ onSettled })` 在单次原子写盘成功且 `verifyOrderDelivery === true` 后**唯一一次**触发 `onSettled(facts, payload)` 供 Claude 播放验收成功镜头。
- **最小限度共用规则调整（仅限客供、交易与测试）**：
  - `docs/collab/gemini/world/src/pricing.js`：补充 `WORLD_REASON_TEXT.trial_requires_hand_forged`。
  - `docs/collab/gemini/world/src/state.js`：在不改 `SCHEMA_VERSION` 且保持普通/老档 `patrolSupply` 6 键结构完全不变的前提下，仅对 `mode === 'campaign_trial' && grantSource === 'maeve_campaign_grant'` 持久化 `accepted` 阶段与 `handleChoice`/`attempts`；未验证的伪造 `delivered` 仍被清洗回退。
  - `docs/collab/gemini/world/src/patrol-supply.js`：`patrolSupplyStage` 支持 `accepted`，`evaluatePatrolOrderChoice` 在连玩试单接单起即拒绝货架剑/旧剑替交（`trial_requires_hand_forged`）；**普通模式 `evaluateMaevePatrolSupplyOffer` 未放松**。
  - `docs/collab/gemini/world/src/forge-tx.js`：将 `commitForgedSword` 升级为 `commitAtomicWorldTx` 单次原子写盘（写失败回滚返回 `save_failed`，不留孤儿件）；`deliver:order` 事务回调在连玩试单接单起即拒绝非梅芙客料剑（`trial_requires_hand_forged` / `maeve_supply_bound`）。
  - `docs/collab/gemini/world/src/counter-overlay.js`：对 `trial_requires_hand_forged` 补齐拒收文案与禁用交付按钮，防止通过旧柜台界面绕过。
- **扩展测试**：`capital/second-commission.test.mjs` 扩至 7 项完整 P0 套件（冲突复现、假授权/布兰前置拦截、他单/草稿/已交货/普通模式保留、`previewTrial` 动态实算与提前拦失败配方、木柄 `+24金` 全流程+换装旧剑/跨单/连点拦截+先艾琳后剑架、皮柄 `+14金`+三阶段 `QuotaExceededError` 回滚重试+先剑架后艾琳、旧半写入档零重付恢复）。

### 2. 本段验证命令与结果
- `npm test`：19 个测试文件 / **163 项**全部通过（含 `capital/second-commission.test.mjs` 7 项、`capital/city-supply.test.mjs` 27 项、`capital/bench-done.test.mjs` 10 项、`capital/first-forge.test.mjs` 23 项、`capital/save.test.mjs` 5 项）。
- `python3 docs/collab/p1/city-supply/fault.py`：**2/2 通过**（旧入口与新事务防孤儿/防双写均保持全绿）。
- `node capital/tests/order-economy.mjs`：通过（43,758 种配比原价不变）。
- `npm run build` & `node capital/next-blade/build.mjs --play`：两个入口构建均退出码 `0`。
- Stage 2 提交：本提交（推后回填远端 SHA 于 Stage 3）。
