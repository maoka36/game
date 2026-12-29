# 七号铺 P1 · 《下一把剑》与客料巡防剑验收

**Claude 的第一段可以看样。Gemini 的供料方案保留，交付和存档需要返工。暂缓合入 main。** 本次只发布验收记录，未改游戏代码。当前正式试玩仍为 401cdfa。

| 代码快照 | 原有单测 | 构建 | 范围 |
|---|---:|---|---|
| [Claude 90b05bb](https://github.com/maoka36/game/tree/90b05bb/capital/next-blade) | 105/105 | 游戏与样片通过 | B01–E02、A05 |
| [Gemini d847ecd](https://github.com/maoka36/game/tree/d847ecd/docs/collab/p1/city-supply) | 123/123 | 游戏通过 | S01–S04，旧剧情下的缺料补救 |
| 临时合成树 909ea6c61a15fb3cb8cd7400bf6fa36d7ded2c7a | 124/124 | 游戏与样片通过 | Git 无冲突，两个入口仍然独立 |

按相同锁文件复用已装依赖。执行 `npm test -- --maxWorkers=2`、`npm run build`，有样片时另跑 `node capital/next-blade/build.mjs`。Gemini 与合成树分别跑 `node capital/tests/order-economy.mjs`，43,758 种配比的输出逐字节一致。以下新加的反例独立运行，未计入表中。

## 先修三个影响玩家的问题

1. **P0 · 出炉可能没有按钮。** 合成树 320×568 客料皮柄剑出现[出炉死画面](skip320.png)，8 秒内没有 `#fb-done`，重跑能正常完成。沿用[上轮脚本](../p1-grok/frames.py)对合成树原版首炉注入确定的帧间隔，三种尺寸都得到[同一结果](frames.json)。正常、跳过第 60 步、跳过第 61 步的按钮数分别为 1、0、1，跑到第 360 步也没补出来。[bench.js 第 299 行](https://github.com/maoka36/game/blob/d847ecd/capital/forge/bench.js#L299)把按钮创建绑在绘制恰好命中 60。首炉和客料共用此处。建议在推进到完成状态时只触发一次，补测快进、低帧、切应用返回。属既有问题，客料现场没有逐帧记录。
2. **P0 · 领了钱却永远交不了剑。** 在内存测试存档让交付的第二次写入抛出 QuotaExceededError。交付返回成功，80 变 104 金。重载后仍有 104 金，剑回到待交，收据 0 张，重试返回 duplicate_op。[forge-tx.js 第 381–389 行](https://github.com/maoka36/game/blob/d847ecd/docs/collab/gemini/world/src/forge-tx.js#L381)先调用 [recordCash](https://github.com/maoka36/game/blob/d847ecd/docs/collab/gemini/world/src/state.js#L1046) 保存账本，再写归属和收据。账本平衡也可能坏档。建议统一提交钱、剑、账本、收据、任务进度，写失败时保留可重试状态，并考虑既有半写入档的恢复。既有交易机制也影响本轮客料。
3. **P1 · 客料剑会永久锁住。** 在 Gemini 分支通过真实界面复现。梅芙剑已出炉待交，打开行囊换上自制双手剑，初始旧剑回库。柜台改选旧剑，能按自有订单收 108 金（305 → 413）。刷新后订单已结，客料状态重置为 none，原剑仍为 reserved，[再交被拒](orphan.png)，也不能卖、用或放弃。独立规则测试得到 already_settled。建议客料成剑后该委托只接受绑定的物件 ID，柜台与[交易函数](https://github.com/maoka36/game/blob/d847ecd/docs/collab/gemini/world/src/forge-tx.js#L349)都要检查。另一种做法是交自有剑时明确退回客料剑，需主创确认。

后两项可在 d847ecd 或合成树的临时工作目录执行 `python3 /验收目录/fault.py`。复用该版本原测试夹具，临时增加两项 Vitest 后清理，当前预期两项失败。测试输出见 [results.json](results.json)。只在临时存档注入故障，未接触玩家存档。

## Claude · 可以交主创看的部分

- [第一章章卡](card.png)前用空订单钩和驮队月单说明动机。金狮把熟活交给老铁匠，格雷文当面点明三天八把、七号只交过一把。主角侧让后粮商上前。诺拉记得七号，手里刚好有梅芙的一把剑委托。艾琳左手举盾，第二把要做单手巡防剑，布兰首单仍为双手重剑。没有旧退单、假选择或提前接单。
- Chromium 320×568、390×844 在 Claude 分支从扉页走到后屋，844×390 在合成树走完。点章卡、实际移动、进门、退场、跟随、看推料和留在房间均通过。锁镜主角与粮商最小投影距离 67.3–68.3，三次卡住计数均为 0。结束后仍可移动，80 金、无收据，同源存档和会话标记保持原值。A05 在 320×568 连续播放常速与四倍慢放到结束页，390×844 另抽帧，箱子已改成双手低抱。
- **初看模式有一处确定缺陷。** 勾选后按“直接出门”，[导航仍在](quiet.png)。同一入口用 `?quiet=1&part=walk` 会隐藏。[ui.js 第 21 行](https://github.com/maoka36/game/blob/90b05bb/capital/next-blade/ui.js#L21)分段回调丢弃复选框值，需统一传递。结束后名牌重叠由作者报告，尚未独立复现。
- **拱门仍需防穿模回归。** 实走拱门中途折返再穿过，未观察到穿人或卡死。但 [guild.js 第 122 行](https://github.com/maoka36/game/blob/90b05bb/capital/next-blade/guild.js#L122)会在诺拉被堵超过半秒时关闭碰撞，[show.js 第 158 行](https://github.com/maoka36/game/blob/90b05bb/capital/next-blade/show.js#L158)也随之停止统计她。建议改用退到让行点，补对向堵路的回放。不能据当前距离记录保证所有路线都不穿模。

## Gemini · 正常交易与验证边界

- 390×844 由新档打完布兰首炉，交付、出售库存后用完钢，拿双手剑试交被拒。取消借料、重新开炉、中途保存刷新、放弃再做、成剑刷新、跨单锁定、确认交付并尝试连点均走过。客料 8 铁 2 钢，木柄 108 减 84，到账 24。先看艾琳再看剑架，同一物件、收据、账本和余额一致。
- 320×568 用上一条实际生成的缺料存档，在合成树从柜台开始测试。皮柄 98 减 84，到账 14，先看剑架再看艾琳。844×390 另从首炉后实际存档走普通路线，自有现货照收 108 金。客料未混入行囊或仓库。
- **提交的自动化脚本需更新。** [verify_city_supply.py 第 130 行](https://github.com/maoka36/game/blob/d847ecd/docs/collab/p1/city-supply/verify_city_supply.py#L130)仍在等待不存在的 `#fb-next`。原脚本超时。复查用仓库外副本适配当前炉印、收钱、保留、移动、配料和手柄选择操作，未改游戏。复验使用 Playwright Chromium 视口、触控、鼠标及方向键，尚未覆盖实体手机或真人无提示理解度。未核验作者原始录屏。

## 接线前需要明确的区别

样片打开 `dist/next-blade/index.html`，在梅芙推料处停下。正式游戏入口仍走旧退单线。按原任务，Gemini 仅在玩家已获梅芙认可、无合格库存剑且现有材料做不出已知合格方案时借料。普通新档已有可交现货，能绕过第二炉。建议将剧情试单单独绑定一把 **接单后新造的单手剑**，保留普通订单的现货机制。梅芙是否固定供料、是否沿用 14 / 24 金加工费，尚未定案。开场 A01–A04、A06、第二炉至章末 F–H 超出本轮样片任务。
