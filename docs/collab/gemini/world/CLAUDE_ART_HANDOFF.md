# Claude 美术升级与 Codex 接入契约 (`docs/collab/gemini/world/CLAUDE_ART_HANDOFF.md` · F31–F32)

> 本文件列出第三轮锻造研发的数据契约、完整作品 JSON 示例，以及留给 Claude 替换纸张、字体、印章、武器贴图/轮廓、色板与三处可跳过过场表现的精确代码入口。全部数值均属独立原型试玩数据，不改主程序 `src/` 或正式存档 `forge-squad-v1`。

## 1. 核心实体字段关系（角色 · 材料 · 工序 · 成品 · 收据 · 事件）

```mermaid
flowchart LR
  Smith["smith (掌柜身份)"] -->|打造冻结 creatorId/makerMark| Item["items[itemId] (单一归属成品)"]
  Mat["materials & materialSources (12材+3合金来源)"] -->|10格配料 counts| Process["technique (轮廓/淬火/开刃/留脊/护手)"]
  Process -->|evaluateTechniqueOutcome + checkHiddenPatternDiscovery| Item
  Item -->|交付/寄售| Receipt["receipts[] & ledger[] (唯一流水 refId)"]
  Item -->|佩剑实战/木桩试刀| Trial["notebook.trials[] (同序列实测)"]
  Event["westCart / village / sparringTrial / smallGuild / guardBracer"] -->|真实发生驱动| Notebook["notebook.memories[] & contributions[]"]
```

| 实体 | 所在位置 (`gemini_world_v1`) | 关键字段与守恒约束 |
|---|---|---|
| **角色 (`smith`)** | `state.smith` | `smithId`, `gender (0/1)`, `name`, `makerMark`, `equippedWeaponId`, `signboardHung`（24+24 预设名与作品词库互不污染） |
| **材料 (`materials`)** | `state.materials` + `state.materialSources[]` | 前 6 种可玩原料（`iron`/`copper`/`steel`/`silver`/`gold`/`mithril`）+ 3 种等量守恒合金（`redCopperSteel`/`featherSteel`/`goldGleamSteel`）；`materialSources` 逐条记录 `matId`, `qty`, `source`, `detail` |
| **工序 (`technique`)** | `item.technique` | `fit`, `formed`, `finalWeight`（严禁无损把 16 变 12）, `balanceRatio`, `balanceTag`, `bellyThick`, `edgeAngleDeg`, `quenchScore`, `honeScore`, `keepRidge`, `guardFold`, `craftCritRate`, `craftCritMult`, `durability`, `repairCost`, `nextHammerTip` |
| **成品 (`items[itemId]`)** | `state.items` | 唯一 `itemId`、冻结原炉印 `creatorName`/`makerMark`、`patternId`（如 `'swallow_return'`）、`grade (0..4)`、`customName`、单一 `owner`（`'warehouse' \| 'equipped:smith' \| 'equipped:bran' \| 'consigned:guild' \| 'sold:lea' \| 'sold:*'`） |
| **收据与账本 (`receipts`/`ledger`)** | `state.receipts[]` + `state.ledger[]` | 每笔收据关联 `receiptNo`, `orderId`, `itemId`, `makerMark`, `baseGold`, `tipGold`, `paidGold`, `ledgerId`；严格守恒 `initialGold + sum(in) - sum(out) === gold`，并在账本中分列采购实支、工钱基础、合意小费、寄售到账与非现金补料估值 |
| **世界事件 (`westCart`/`social`/`notebook`)** | `state.westCart`, `state.social`, `state.notebook` | 仅记录真实已发生事件与可查组织贡献，**不暴露好感数字**；隐藏剑型发现 (`forge.discoveredPatterns`)、制造品级 (`item.grade`)、角色公会评级 (`guild.rank`) 与小公会成长 (`social.smallGuild.growthTier`) 四者严格分离 |

## 2. 一件完整武器 JSON 示例（隐藏剑型「燕返」）

```json
{
  "itemId": "sw-forged-m8k2p-9x1",
  "kind": "sword",
  "patternId": "swallow_return",
  "patternName": "燕返",
  "customName": "白羽·守誓",
  "label": "燕返（重11） · 精品皮缠柄剑",
  "creatorId": "smith-0-莱恩",
  "creatorName": "莱恩",
  "makerMark": "莱恩·燕羽炉印",
  "grade": 2,
  "handle": "leather",
  "weight": 11,
  "steel": 3,
  "pureSteel": 3,
  "steelEquiv": 3,
  "sharpness": 30,
  "toughness": 19,
  "materialCost": 224,
  "materialCounts": { "iron": 3, "steel": 3, "mithril": 4 },
  "isPureGold": false,
  "formed": true,
  "fit": 94,
  "owner": "warehouse",
  "firstWielder": "莱恩",
  "technique": {
    "fit": 94,
    "formed": true,
    "grade": 2,
    "finalWeight": 11,
    "finalSharpness": 30,
    "finalToughness": 19,
    "trimmedScrap": 0,
    "balanceRatio": 0.4,
    "balanceTag": "重心靠柄（快抽精准）",
    "bellyThick": 12,
    "thicknessTag": "标准截面（均衡）",
    "edgeAngleDeg": 17,
    "edgeTag": "薄锋锐角 17°（高暴击）",
    "craftCritRate": 0.23,
    "craftCritMult": 1.78,
    "durability": 88,
    "repairCost": 24,
    "quenchScore": 88,
    "honeScore": 95,
    "keepRidge": true,
    "guardFold": "inward"
  }
}
```

## 3. Claude 美术直接替换入口清单（零耦合改皮）

运行期全局挂载 `window.__CLAUDE_ART_HOOKS__`（源码见 `docs/collab/gemini/world/src/art-theme.js`）：

| 替换目标 | 精确入口 / CSS 变量 / 文件位置 | 调用示例 |
|---|---|---|
| **纸张纹理、牛皮纸票、色板与字体（v1.1 已实接消费）** | `world.css` `:root` 变量（`--forge-paper-bg`, `--forge-kraft-bg`, `--forge-ink`, `--forge-accent`, `--forge-seal`, `--forge-font-display`, `--forge-font-hand`）已直接消费于 `.parchment` / `.sheet-head h2` / `.btn-teal` / `.btn-crimson` / `.npill.on`，且 `applyArtTheme(overrides)` 同步更新旧别名 | `window.__CLAUDE_ART_HOOKS__.applyArtTheme({ paperBg: '#ebe3c6', accentTeal: '#0d5952', sealCrimson: '#8c1c18' })` |
| **武器剑型贴图 / SVG 图层（含「燕返」）** | `window.__CLAUDE_ART_HOOKS__.registerPatternRenderer(patternId, renderFn)`（全局统一经 `renderWeaponUnifiedSVG(item, opts)` 输出至出炉/行囊/柜台/手记/返修） | `window.__CLAUDE_ART_HOOKS__.registerPatternRenderer('swallow_return', (opts) => '<svg ...>')` |
| **大世界与室内地图 Canvas 武器渲染（v1.1 新增）** | `window.__CLAUDE_ART_HOOKS__.registerCanvasWeaponRenderer(patternId, drawFn)`（大地图与室内掌柜/莉雅/布兰全部经 `drawWeaponUnifiedCanvas(ctx, item, opts)` 绑定 `getPoseRig` 手部锚点，原点在握柄、刀尖朝 `-Y`，已内置 `swallow_return` 反双翼轮廓） | `window.__CLAUDE_ART_HOOKS__.registerCanvasWeaponRenderer('swallow_return', (ctx, opts) => { ... })` |
| **基础五品羽锋剑矢量源文件** | `docs/collab/gemini/art/weapons.js` 与 9 份可编辑 `.svg` (`docs/collab/gemini/art/svg/`) | 直接替换 SVG 或覆盖 `renderFeatherSwordSVG` |
| **人物与手持姿态** | `docs/collab/gemini/art/characters.js` (`drawLeaCanvas`, `drawBranCanvas`, `getPoseRig`) 与 `world/src/renderer.js` (`drawSmithCanvas`) | 保持 `rig.handX / rig.handY / rig.handAngle` 锚点不变即可无损换绘 |
| **署名与预设词库 / 公会文案** | `world/src/forge-data.js` (`WEAPON_NAME_PREFIXES`, `WEAPON_NAME_SUFFIXES`, `ORDER_SLIPS`) 与 `state.social.smallGuild.name` | 直接修改词库数组或公会名，无需改业务逻辑 |
| **三处可跳过表现接口（F32）** | `window.__CLAUDE_ART_HOOKS__.registerPresentationHook(type, fn)`，支持 `'orderAccept'`（接单落印）、`'firstDiscovery'`（首次发现新剑型）、`'chapterSignoff'`（章节落款）；默认实现遵守 `reduceFlash` / `skipAnim` 且 `pointer-events: none` 绝不抢占摇杆 | `window.__CLAUDE_ART_HOOKS__.registerPresentationHook('firstDiscovery', customOverlayFn)` |
