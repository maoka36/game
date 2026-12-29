# 动作库怎么用

常用动作只写一次，剧情里按名字叫。代码在 `capital/a09/kit/moves.js`（动作）和 `capital/a09/kit/arm.js`（手臂）。样片打开 `?part=moves` 能看到全部动作，加 `&dir=side` 或 `&dir=up` 看侧面和背面。

## 叫一个动作

```js
const M = show.moves;
await M.act(finn, 'nod');                                          // 做完才往下走
await M.act(nora, 'knock', { times: 2, on: { hit: () => 响一声 } });  // 每敲一下发一次信号
await M.act(bran, 'point', { to: [968, 168], stay: true });        // 指着场景里的一点，不收手
await M.rest(bran);                                                // 收手，回到平常
await M.hand(bran, hero, 锤子);                                     // 两只手碰到一起，东西才换手
```

| 名字 | 动作 | 名字 | 动作 |
|---|---|---|---|
| `nod` | 点头 | `beckon` | 招呼过来 |
| `shake` | 摇头 | `point` | 指 |
| `bow` | 低头 | `touch` | 伸手碰 |
| `lookUp` | 抬头看 | `knock` | 敲门 |
| `glance` | 用眼睛看过去 | `strike` | 抡锤 |
| `startle` | 一惊 | `give` | 递出去 |
| `sigh` | 叹气 | `take` | 接过来 |
| `laugh` | 笑出来 | `tuck` | 收进腰间或怀里 |
| `think` | 托下巴想 | `heart` | 手按胸口 |
| `wave` | 招手 | `stow` | 手里的东西就近收好 |

可选参数：`to` 目标点，`times` 次数，`speed` 快慢，`stay` 做完不收，`hold` 手里的东西，`angle` 东西的角度，`side` 哪只手，`face` 表情，`on` 信号（`hit` 碰到，`reach` 伸到，`gone` 收好）。

## 规矩

- 同一个人再叫新动作，旧的立刻让位。跳过剧情时动作直接结束。
- 开了“减少动态”只摆一个定格，信号照发，剧情不会卡住。
- 目标太远时手臂伸直为止，不会拉长。先让人走近，再伸手。

## 加人、加动作

- 加人：在 `arm.js` 的 `RIG` 加一行，写肩膀位置、胳膊长短、袖子和手的颜色，以及要遮掉的原手臂范围。现有布兰、芬恩、莱恩、艾拉，诺拉只有背面敲门的右手。没加的人仍能点头、低头这类动作，伸手会自动略过。
- 加动作：在 `moves.js` 的 `MOVES` 加一条，写中文名、每一步的时间和手的位置，再指定定格用哪一步。`capital/moves.test.mjs` 会自动检查新加的动作。
