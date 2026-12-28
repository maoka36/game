# Codex 一页接入说明 · P00 王都巡防剑回访与两室只读状态（L01–L16）

> **适用范围**：将 Gemini 本轮（分支 `gemini/p00-city-life`，受测代码 `b0635ef5a8bf3612c23db0de2c48fc5e55df34d6`）输出的只读场景状态、人物锚点与巡防剑回访事实，接入正式王都地图与 Claude 第七轮两座室内（严格遵循 `docs/collab/p00/ROOMS.md` v1）。
> **零耦合约定**：无需修改或导入 Claude 资产文件；所有查询函数 **100% 只读无副作用**（返回 `deepFreeze` 快照，不改余额、所有权、收据、账本、剧情或存档；静止状态下 `0` 写盘）。

---

## 1. 只读接口总览

### 1.1 ES Module 纯函数入口（可在 Node 单测或正式前端直接导入）
- **`docs/collab/gemini/world/src/city-life-facts.js`**
  - `verifyOrderDelivery(state, orderId)`：以 `orderId + itemId + ledgerId` 三重锚定校验交付事实，核实 `buyerId`、`wielderId` 与当前 `item.owner === 'sold:<buyerId>'`（`receiptNo` 仅作展示号，免疫碰号；缺字段、断链、冲突或仅剩布尔残标时返回 `verified: false` 与保守原因）。
  - `querySmallGuildFollowUpFacts(state)`：派生互助会首单（`order-small-guild-01`）、订金续单（`order-small-guild-deposit-01`：`locked | available | held | refunded | settled`）与大公会合作试单（`order-big-guild-coop-01`：`locked | invited | accepted | declined | settled`），**首单原剑永不被续单覆盖**。
  - `queryGuildRoomDisplays(state)`：输出 `ROOMS.md` 约定的两室只读展示状态（`schemaVersion: 'p00-rooms-v1'`）。
  - `describePatrolSwordFeel(fact)`：依据已核实的重量、握柄、工艺特征派生艾琳使用感受（缺字段时保守降级，不编造数值、不增加战力）。
  - `queryAcquaintanceDialogues(state)` / `queryCityLifeSummary(state)`：派生艾琳、梅芙、格雷文、诺拉的实事一致对话与双向核对状态。
  - `ROOM_DISPLAY_FIELD_SPEC` / `ROOM_DISPLAY_SAMPLES`：字段定义与 `blank` / `delivered` 完整样例。
- **`docs/collab/gemini/world/src/city-patrol.js`**
  - `CITY_PATROL_ROUTES.eileen`：数据驱动的艾琳王都巡哨路线配置。
  - `evaluatePatrolAt('eileen', phaseSec)`：纯函数按模拟秒数求艾琳实时位姿与停靠状态。
  - `CityPatrolManager`：支持 `step(dt)`、`setPaused('eileen', bool, lookAtX)`、`getSnapshot()`。

### 1.2 运行时窗口挂点（`window.__CLAUDE_ART_HOOKS__`，向后兼容 v1.1 + sceneApi v1.0）
在保留原有 `version: '1.1'` 与 `sceneApiVersion: '1.0'` 全部接口不变的前提下，新增 `cityLifeApiVersion: '1.0'` 与 `roomsSchemaVersion: 'p00-rooms-v1'`：
- `window.__CLAUDE_ART_HOOKS__.getRoomDisplayStates()` → 实时调用 `queryGuildRoomDisplays(getWorldState())`
- `window.__CLAUDE_ART_HOOKS__.getPatrolSwordFacts()` → 实时调用 `queryCityLifeSummary(getWorldState())`
- `window.__CLAUDE_ART_HOOKS__.getRoomDisplayFieldSpec()` / `getRoomDisplaySamples()`
- `window.__CLAUDE_ART_HOOKS__.getCityLifeNpcAnchors()` → 实时返回 `{ eileen: { npcId, area, x, y, facing, moving, state, stopId, stopLabel, phaseSec, loopDuration, interactRadius } }`

---

## 2. 两室展示状态（严格对应 `docs/collab/p00/ROOMS.md`）

| `byKey` 键 | `roomId` | Claude `doors` / `spots` | Gemini 室外锚点 | 状态枚举 | 切换依据（缺凭据一律走保守首态） |
|---|---|---|---|---|---|
| `royal-hall/register` | `royal-hall` | `guild` / `guild-door` | `royalGuildSteps` `(1235, 3355)` | `plain` → `pencilled` | 仅在 `chapter1.grevenAsked === true` 且亲口选择 `polite_wait` 或 `firm_self` 且非老档跳过时为 `pencilled`；高阶老档跳过与未遇均保持 `plain` |
| `lamp-backroom/rack` | `lamp-backroom` | `lamp-guild` / `lamp-door` | `bakeryBackroom` `(1560, 3475)` | `empty` → `delivered` | 仅在 `order-small-guild-01` 同时通过 `receipt + item(sold:hark) + ledger(order_delivery)` 三重校验时为 `delivered`；看过单、收订金或仅有布尔残标均为 `empty` |

- `lamp-backroom/rack` 在 `delivered` 态附带：`itemName`、`makerMark`、`receiptNo`、`orderId`、`itemId`、`ledgerId`、`buyerId ('hark')`、`buyerName`、`wielderId ('eileen')`、`wielderName`、`weight`、`handle`，另于独立子字段 `followUp` 提供 `depositStatus` / `depositItemId` / `bigGuildCoopStatus`，绝不篡改首单字段。
- 首屏地图与场景陈设保持干净，不把玩家名字、订单号或长对白焊死在底图上；细节仅在玩家主动查看陈设或交谈时呈现。

**空白态 vs 交件态核心片段（实测来自 `ROOM_DISPLAY_SAMPLES`）**：
```json
// blank:
{
  "royal-hall/register": { "state": "plain", "responseKind": null, "veteranSkipped": false, "smallGuildVerified": false },
  "lamp-backroom/rack":  { "state": "empty", "reason": "not_delivered", "itemId": null, "ledgerId": null, "receiptNo": null }
}
// delivered:
{
  "royal-hall/register": { "state": "pencilled", "responseKind": "polite_wait", "smallGuildVerified": true },
  "lamp-backroom/rack":  {
    "state": "delivered", "orderId": "order-small-guild-01", "itemId": "sw-sample-patrol-01",
    "ledgerId": "led-4", "receiptNo": "OD-4012", "itemName": "手打2钢8铁 · 精品木柄剑",
    "makerMark": "艾拉·燕羽炉印", "buyerId": "hark", "wielderId": "eileen",
    "followUp": { "depositStatus": "available", "depositItemId": null, "bigGuildCoopStatus": "locked" }
  }
}
```

---

## 3. 人物与锚点一览（不挪旧门、不扩世界、不压缩街区图）

| 角色 / 锚点 | 所在区域 | 世界坐标 / 巡哨停靠点 | 交互半径 | 关键约束 |
|---|---|---|---|---|
| 城防巡哨 · 艾琳 (`eileen`) | `overworld`（晨曦王都） | 3 停靠点循环：`(1060,3310)` 广场北步道 ↔ `(1175,3315)` 广场东侧石道 ↔ `(1220,3220)` 北门东侧哨岗（速度 `52 px/s`，停靠 `3.4s`） | `58` | 纯模拟时钟驱动、对话时暂停并面向玩家、关窗续走、受 `defaultSceneManager.isSightBlocked` 隔墙约束；全城唯一不复制 |
| 金狮门前 / `royal-hall` | `overworld` | `royalGuildSteps` `(1235, 3355)` | `52` | 保留原冒险者公会门点 `guildDoor (1310, 3430)` 独立不变 |
| 面包房后屋 / `lamp-backroom` | `overworld` | `bakeryBackroom` `(1560, 3475)`（梅芙立位 `1560, 3466`） | `64` | 保留原铁炉互助会与订单 ID 独立不变；进门/看挂签绝不自动接单、扣款或改所有权 |
| 诺拉阶旁退单 | `overworld` | `royalSlipGutter` `(1223, 3392)` | `50` | 仅在问过格雷文且未接受/未婉拒路引时出现；大厅内原诺拉保留 |

- **存档增量说明**：仅在既有单键 `gemini_world_v1` 内新增 `cityLife` 轻量字段（实测约 `286 B`，记录 `eileenMet`、首见 `eileenSwordSeen*`、已核对 `rackChecked*` 与顺带落盘的 `patrolPhaseSec`）；不新建任何存储键，静止时 `localStorage` 写入次数严格为 `0`。
