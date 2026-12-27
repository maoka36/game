# P00 · 两扇门，共用交接表 v1

[Claude 第七轮](https://github.com/maoka36/game/blob/claude/p00-guild-halls/docs/collab/p00/CLAUDE.md) · [Gemini 下一轮](https://github.com/maoka36/game/blob/gemini/p00-city-life/docs/collab/p00/GEMINI.md) · [Codex 接续](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/NEXT_SESSION.md)

主创认可精细像素王都。玩家仍用摇杆探索，进出公会可以什么都不做。进门、碰到家具、查看陈设都不会接单、扣款、签约或自动触发整段剧情。两组只需读本表，不用等待、导入或改动对方成果。

## 对接位置

| 交接用 roomId | Claude 第六轮 doors 键和门外 spots 键 | Gemini 现有互动锚点 | 室内需要的点位 |
|---|---|---|---|
| `royal-hall` 金狮大厅 | `guild` / `guild-door` | `royalGuildSteps`（1235,3355） | `entry`、`exit`、`greven`、`register` 候补簿 |
| `lamp-backroom` 面包房后屋 | `lamp-guild` / `lamp-door` | `bakeryBackroom`（1560,3475） | `entry`、`exit`、`maeve`、`rack` 巡防剑架 |

- 上述是两组新输出共用的名字。原始门点、NPC 和事件 ID 全部保留。诺拉仍能在室外提供线索，场景交接不要求把她搬进大厅。人名、门口名称和旧组织身份分开。保留旧的冒险者公会 `guildDoor`（1310,3430）、铁炉互助会及原升阶和结算。金狮、街灯与它们的正式关系待主创确定。
- Claude 交房间局部坐标，左上为原点，向右、向下为正，单位为原画像素，人物用脚底。每室给 `roomId`、`size` [宽,高]、`doorKey`（上表 doors 键）、`points`（上表四点的 [x,y]）、`floor`、`block`、`occluders` 以及出口朝向、返街安全落脚点和街道面。NPC 与物件另给可站立的交互位置及半径。回街恢复原来这一侧，不以门图中心替代可走点。
- Gemini 交只读的场景显示数据，以 `roomId` 和点位名为键，放进现有交互和占位场景演示。无需室内成图或坐标。Codex 负责把点位和显示数据接入正式地图。
- 不能把王都图整体平移套进世界。铁匠铺 (160,356) 加 (735,3074) 恰好是 (895,3430)，但后屋交互点 (1833.4,183.7) 这样算会落到 x=2568.4，超出现有 2200 宽度。不要裁图、压扁建筑、扩大世界、挪旧门或更改旧存档来绕开。第六轮的投影与门外局部坐标保持原义。

## 两个可见变化

| 点位 | 画面状态 | 数据含义 |
|---|---|---|
| `royal-hall/register` | `plain` → `pencilled` | 玩家亲口回应格雷文、确实被写进候补簿后才有铅笔记号。老资格角色可以跳过，不虚构一次遭遇。 |
| `lamp-backroom/rack` | `empty` → `delivered` | 互助会首单有真实交件凭据，后屋可见这把巡防剑的展示。看过委托、拿了订金或仅有剧情布尔值都不等于交付。 |

Claude 提供两组可替换叠层，用预览开关或测试数据展示前后。Gemini 输出上表英文状态，交件有据时再附作品名、炉印和可追溯的物品与流水标识，缺证据时用保守画面。显示不增加库存或收益。不要把玩家名字、订单号和长对白焊进画里。首屏保持干净，只有主动查看时展示细节。预览状态不写真实存档。

定位依据见 [王都导出数据](https://github.com/maoka36/game/blob/eee038a59496d6ee317d0e01722aa970c7702139/docs/collab/claude/royal/district.json)、[玩法锚点快照](https://github.com/maoka36/game/blob/f6f6297adc281f19b584a776c4a4d84a2e655fc2/docs/collab/gemini/world/src/world-engine.js)。本表是交接约定。数值、剧情和正式接口仍由 Codex 汇总，未在主游戏上线。
