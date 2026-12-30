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
- **Stage 2 远端提交 SHA**：`cde92a6c288cc4face698efa7cb4be01591acbe4`

---

## Stage 3 · P1 第二炉教学与独立交互模块（`capital/second-forge/`）及三视口实测（已完成）

### 1. 本段改动清单
- **新增 `capital/second-forge/` 独立可挂载模块与离线试玩包**：
  - `capital/second-forge/index.js`：导出 `mountSecondForge(container, opts)`，返回 `{ refresh, getStatus, getSettledPayload, openBenchNow, close, unmount }`，供 Codex 直接在连玩流程挂载或通过独立测试页运行。
    - 芬恩一句话点明单手剑与重量范围（`FINN_SECOND_FORGE_CUE`），无重心/暴击/盔甲教学。
    - 可随时收起/展开的牛皮纸试单（回答「谁出料、为何单手、验收标准与艾琳趁手区区别、交给谁」四个问题）。
    - 解释梅芙专料（`8铁2钢`，料值 `84金`）锁定原因，给出真实握柄决定（木柄 `24金` vs 皮柄 `14金`，全部通过 `previewTrial` 动态实算）与**明确标注仅预览的交互试算器**（错选双手、零钢、超重、未成形均在开炉前拦截，给出差距项与「回到哪一步能改」）。
    - 直接复用正式四工序锻造台 `openBench`（`capital/forge/bench.js`），支持 `pagehide`/`blur`/`visibilitychange` 自动存坯、暂停重载续打、放弃重打不刷钱不增料、落柄实时切换 `#fb-wood`/`#fb-leather` 及 Fix 1 唯一 `#fb-done`。
    - 验收区支持核验防替交（选中 `sw-shelf-plain` / 换装释出的 `sw-starter-01` 时以 `maeve_supply_bound` / `trial_requires_hand_forged` 拦截并显示 `0 金` 与一键切回绑定剑）、写盘失败（`QuotaExceededError`）完整回滚与一键重试、连点防重、以及先艾琳后剑架 / 先剑架后艾琳双向核对。
  - `capital/second-forge/second-forge.css`：针对 `320×568`（单栏紧凑无溢出）、`390×844`（标准竖屏）、`844×390`（左右独立滚动双栏防遮挡）响应式适配。
  - `capital/second-forge/demo.js`、`index.html`、`build.mjs`：独立离线构建脚本（`node capital/second-forge/build.mjs` → `dist/second-forge/index.html`，隔离存档键 `forge_second_demo_v1`，不碰 `forge_world_v01` / `forge_next_play_v1`），内置可折叠验收工具栏（换装释出 `sw-starter-01`、注入单次 `QuotaExceededError`、只读快照、重开新档）。
- **新增自动化验收脚本**：`docs/collab/p1/second/gemini/verify_second_forge.py`（覆盖 `390×844`、`320×568`、`844×390` 三路完整交互、错握法/缺钢/超重/未成形、重载、放弃、换装替交、写盘失败回滚重试与双顺序核对）。

### 2. 三视口真实按钮实测结果（新模块 `dist/second-forge/index.html`，独立三端口 `5195`/`5196`/`5197`，零控制台/HTTP 报错）

| 视口与路线 | 金币变化与收据 | 绑定物品 ID / 握柄 / 重 | 库存守恒（仓+包） | 关键实测覆盖项 | 归档截图 |
|---|---|---|---|---|---|
| **`390×844`** 木柄 + **先艾琳后剑架** | `95 → 119 金`（`+24 金`）<br>收据 **`OD-4320`** · 流水 `led-2` | `sw-forged-my9kupqs-qxr`<br>木柄 · 重 `10` · 单手 | 全程 `18铁 4钢`（仓 `13铁2钢` + 包 `5铁2钢`）零变化 | 牛皮纸收起/展开；试算器提前拦截 `needOneHand`/`needSteel`/`tooHeavy`/`unformed`；未出炉拒交 `sw-shelf-plain`；暂停重载（`forging`）+放弃重打（`attempts=1`）；四工序 `#fb-done` 严格为 1；出炉重载+换装释出 `sw-starter-01` 拦截（`maeve_supply_bound`，`0金`）；注入 `QuotaExceededError` 回滚（`95金`、`settledCallbacks=0`）后点 `#sf-retry-submit` 成功（`settledCallbacks=1`）；重复提交拦截；先艾琳后剑架双向印证；`.sf-card` 宽 `359px <= 390px` | `screenshots/sf_390_01_wrong_grip.png`<br>`sf_390_02_bound_block.png`<br>`sf_390_03_write_fail.png`<br>`sf_390_04_delivered_cross.png` |
| **`320×568`** 皮柄 + **先剑架后艾琳** | `95 → 109 金`（`+14 金`）<br>收据 **`OD-3460`** · 流水 `led-2` | `sw-forged-my9mii6w-ph0`<br>皮缠柄 · 重 `10.6` · 单手 | 全程 `18铁 4钢`（仓 `13铁2钢` + 包 `5铁2钢`）零变化 | 选皮柄 `#sf-handle-leather` + 落柄确认 `#fb-leather`；`#fb-done` 严格为 1；出炉重载+换装释出 `sw-starter-01` 拦截（`maeve_supply_bound`）；注入 `QuotaExceededError` 回滚后重试成功；重复提交拦截；先剑架后艾琳双向印证（艾琳实感准确反馈皮缠柄）；`.sf-card` 宽 `295px <= 320px` | `screenshots/sf_320_01_prep_leather.png`<br>`sf_320_02_bound_block.png`<br>`sf_320_03_delivered_rack_first.png` |
| **`844×390`** 横屏防遮挡 + 完整交付 | `95 → 119 金`（`+24 金`）<br>收据 **`OD-8698`** · 流水 `led-2` | `sw-forged-my9ksvv8-liy`<br>木柄 · 重 `11` · 单手 | 全程 `18铁 4钢` 零变化 | 左右双栏 `x=8 w=400` 与 `x=416 w=420` 并排零溢出；`#sf-finn-cue`/`#sf-kraft-slip`/`#sf-handle-*`/`#sf-start-forge` 均无遮挡；锻造台自动进入 `.fb.wide` 横屏布局（`sideBox w=337.6`，`actsBox y=338 h=42`，`#fb-done` 为 1）；完整交付与双向印证重载通过 | `screenshots/sf_844_01_landscape_prep.png`<br>`sf_844_02_landscape_bench.png`<br>`sf_844_03_landscape_delivered.png` |

> 截图目视复核后已顺手微调两处展示细节：① `.sf-btn` 改为允许窄屏折行并精简 `#sf-pick-bound` 按钮文案，消除 `320×568` 下长 ID 按钮右侧贴边；② 握柄选项卡片固定读取梅芙专料单手报价（`24金`/`14金`），避免在试算器选双手反例时握柄卡片跟着显示 `0金`。

### 3. Codex / Claude 接入 API 示例

```js
import {
  createMaeveTrialGrant,
  acceptTrial,
  getTrialStatus,
  previewTrial,
  submitTrial,
  recordTrialEileenCheck,
  recordTrialRackCheck,
} from '../../docs/collab/gemini/world/src/second-commission.js';
import { mountSecondForge } from '../second-forge/index.js';

// 1) Codex 在梅芙推料演出结束时显式授权接下试单（不可靠 URL/布尔值绕过）
const granted = acceptTrial({
  grant: createMaeveTrialGrant({ grantedBy: 'maeve', scene: 'lamp-backroom' }),
  draftPolicy: 'preserve', // 如已有自有草稿，可先向玩家确认，或传 'preserve' 隔离保留
});

// 2) 随时只读查询试单状态与共享交接事实（只含真实已存在字段）
const st = getTrialStatus();
// st.stage: 'none' | 'accepted' | 'forging' | 'ready' | 'delivered'
// st.facts: 未锻造仅 { orderId }；出炉含 { orderId, itemId, grip, weight, handle }；入账后补齐 paidGold, receiptNo

// 3) 挂载第二炉教学与锻造 UI，并在原子入账成功那一刻回调 Claude 播放验收成功镜头
const ui = mountSecondForge(overlayEl, {
  allowCrossCheckPanel: false, // 接入主城后由主线场景触发艾琳/剑架
  onSettled(facts, payload) {
    // 严格在单次 localStorage.setItem 成功且 verifyOrderDelivery === true 后唯一触发一次！
    // facts = { orderId, itemId, grip, weight, handle, paidGold, receiptNo }
    playHarkAcceptCutscene(facts);
  },
  onClose() { ui.unmount(); },
});
```

### 4. 新旧入口分开验证记录与剩余风险 / 未验证项
- **旧入口回归（`dist/capital` / `forge_world_v01`）**：
  - `npm test`（19 文件 / **163 项**全绿，含 `city-supply.test.mjs` 27 项、`bench-done.test.mjs` 10 项、`first-forge.test.mjs` 23 项、`save.test.mjs` 5 项、`second-commission.test.mjs` 7 项）。
  - `python3 docs/collab/p1/city-supply/fault.py`（**2/2 PASS**）、`node capital/tests/order-economy.mjs`（43,758 种配比原价不变）、`npm run build`（`dist/capital/index.html` 退出码 0）。
- **连玩入口构建（`dist/next-play` / `forge_next_play_v1`）**：
  - `node capital/next-blade/build.mjs --play` 退出码 0；未改动 `capital/next-blade/*`（留待 Codex 统一连线）。
- **新模块实测（`dist/second-forge` / `forge_second_demo_v1`）**：
  - `node capital/second-forge/build.mjs` 退出码 0；已在宿主机 Chromium 完成 `390×844`、`320×568`、`844×390` 三视口全流程真实按钮实测与 10 张截图核验。
- **诚实未验证项与剩余风险**：
  1. **本机沙盒缺少 Python `playwright` 包且禁止命令行回环连接**：未在本机直接跑 `python3 docs/collab/p1/second/gemini/verify_second_forge.py`（`py_compile` 仅语法检查，**不计为实跑**）；同路线全部交互已在宿主机内置 Chromium 实跑验证，验收机可直接执行上方脚本复验。
  2. **连玩主线 `capital/next-blade/guild.js` 尚未接入 `acceptTrial` / `mountSecondForge`**：按分工 `capital/next-blade/*` 由 Codex 独占，因此本分支未改 `guild.js` 或 `campaign.js`；正式连玩需由 Codex 在梅芙推料结束调用 `acceptTrial({ grant: createMaeveTrialGrant() })` 并挂载 `mountSecondForge`。
  3. **窄屏样式微调后未重拍旧图**：在目视审查 `320×568` 与 `390×844` 截图后补充了 `.sf-btn` 折行与握柄卡固定单手报价两处微调，已通过重构建与单测，但归档截图为微调前同一轮实测拍摄。
  4. **无实体手机真机触摸屏实测**：三组移动端视口均在宿主机 Chromium 模拟完成。
- Stage 3 提交：本提交。
