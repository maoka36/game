# A09 · 七号铺里的人

只放这一轮新增的素材和演法。底图仍用前几轮的，不复制整套。正式接入归 Codex。

## 目录：改谁动谁

| 位置 | 是什么 | 单独替换 |
|---|---|---|
| `cast/<ID>/acts.js` | 这个人怎么演：第几秒、眉眼嘴手肩 | 改完即可，不用重打图 |
| `cast/<ID>/parts.py` | 眉、眼、嘴的像素笔画 | `python tools/cast.py <ID>` |
| `cast/<ID>/arms.py` + `raw/*.png` | 手势从哪张稿子、沿哪条线切 | 同上 |
| `cast/<ID>/art.png` + `art.json` | 打好的贴片和手臂小层 | 只影响这个人 |
| `kit/` | 只读绘制层、场记、事件表 | 不读存档、不自己计时 |
| `play/` | 样片、测试、出图 | 不进正式包 |

掌柜的手臂小层由艾拉、莱恩共用。打包时会核对去掉手臂后的身体和原图轮廓，现在三张都差 0 像素。

## 怎么接

```js
import { createFigures } from './kit/figure.js'; import { createStage } from './kit/stage.js'; import { ACTS } from './kit/actors.js'; import { forgeEvent } from './kit/events.js';
const fig = createFigures({ meta, sheets: (name) => image, packs: { smith: { img, json }, bran: { img, json } }, old: { img: facesPng, json: facesJson } });
const stage = createStage({ acts: ACTS });
stage.trigger(forgeEvent(grade, formed), { key: itemId, present: ['smith','finn','bran'], saw: ['finn'], low: [] });
stage.step(dt, { paused });                          // dt 秒；面板把画面盖住时传 paused
stage.reduce(settings.reduceFlash);
const p = stage.pose('smith', { walking });          // { face, arm, chest, head, use, act }
fig.draw(g, frame, x, y, { flip, ...p, t, seed, calm, walking });   // x、y 是脚底
```

只想换脸的话，`fig.cell(帧名, face).c` 返回和原帧同尺寸的画布，用法同正式版 `expressionFrame`。

- 手势只画在 `ella_down`、`ryan_down`、`bran_down` 站姿上。有手势的那一段请让人物转到正面。
- `present` 是在场的人，`saw` 是看见结果的人，不写就当都看见；`low` 是心情低的人，会用收着的演法。
- `key` 填物品或收据 ID。同一个 key 只演一次。读档前后用 `stage.seen()` / `stage.remember(list)`，换场景用 `stage.leave()`，单独复位用 `stage.reset(ID)`。
- 剑不在图里：双手托剑的位置是脚底上方 46 像素，画完人再画剑。

## 事件表

| 事件 ID | 何时发 | 要带的 | 谁会动 |
|---|---|---|---|
| `forge.miss` / `forge.plain` / `forge.fine` | 出炉，用 `forgeEvent(grade, formed)` 选 | `key` 物品、`present`、`saw` | 掌柜；看见的芬恩、布兰、莉雅 |
| `order.first` / `order.done` / `order.returned` | 第一次交货 / 平时交货 / 退单 | `key` 收据、`buyer` | 掌柜、买家、旁边的人 |
| `bran.mended` / `bran.armed` / `bran.heavy` | 修好他的剑 / 换了剑 / 剑超重 | `key` | 布兰、掌柜 |
| `finn.job`、`smith.rest` | 派活 / 闲下来 | | 芬恩 / 掌柜 |
| `player.first` / `player.again` / `player.near` | 首见 / 再见 / 只是路过 | `who` | 那个人 |
| `talk.open` / `talk.close` | 对话面板开、关 | `who` | 说话的人 |
| `eileen.sword` / `eileen.mark` / `eileen.hilt` | 握到新剑 / 认出炉印 / 执勤 | `key` | 艾琳 |

优先级：闲着 0 < 注意到 1 < 旁观 2 < 自己的事 3 < 说话 4。高的打断低的，同级后来的接上。人物 ID 见 `PEOPLE.md`，不要拿台词或显示名去配。

## 复验

```sh
python docs/collab/claude/a09/tools/cast.py smith bran
node docs/collab/claude/a09/play/test-stage.mjs
node docs/collab/claude/a09/play/build.mjs dist/a09/index.html
node docs/collab/claude/a09/play/test.cjs dist/a09/index.html
node docs/collab/claude/a09/play/shots.cjs dist/a09/index.html dist/a09/sheets
```

Python 需要 numpy、opencv、Pillow；浏览器检查需要 Playwright 和 Chromium。
