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

## 艾琳

`cast/eileen/` 是二号短发的街上小人，高 113 像素，和正式版同尺寸。身体、左右手臂、盾、三种右手手势各是一层，剑不在图里。

```js
import { createEileen, createGuard } from './kit/eileen.js';
const eileen = createEileen(img, json), guard = createGuard(json.stride);
guard.move(dx, dy);      // 这一帧实际走出的像素；没走就 guard.rest(dt)
guard.tick(dt);          // 每帧都要，管转身过渡
guard.look('down');      // 站着时要她看向哪边：down / up / side（第二个参数 true 是朝右）
const gait = guard.gait;
eileen.draw(g, x, y, { gait, pose: stage.pose('eileen', { walking: gait.phase != null || gait.view !== 'down' }), t, calm, armed: hasSword(weapon, delivered), shield: true, sword(g, a) { /* 自己画剑 */ } });
```

`sword(g, a)` 每帧最多调一次，没剑时不调。`a.kind`：`hip` 挂腰上、`hand` 举着、`tilt` 斜着看；`a.view`：`side`、`up`、`front`；`a.x, a.y`：挂腰上时是护手，举着时是手心，原点都是脚底中心；`a.sway` 0–2 是鞘的晃动。朝右时画布已经整张翻转，剑跟着翻。

**谁盖住谁**（先画的在后）：

| 样子 | 顺序 |
|---|---|
| 朝左 | 右臂 → 身体 → 剑 → 左臂 → 盾 |
| 朝右 | 盾 → 左臂 → 剑 → 身体 → 右臂 |
| 正面 | 身体 → 剑 → 左臂 → 盾 → 右臂 |
| 背面 | 盾 → 剑 → 左臂 → 右臂 → 身体 |
| 扶剑、抚胸 | 身体 → 剑 → 左臂 → 盾 → 右手 |
| 举剑 | 身体 → 左臂 → 盾 → 剑身 → 右手 |

**数字**：每个方向 12 帧，走 50 像素一个循环，只认走过的距离，不按时间播。样片走速每秒 46 像素，约 0.09 秒一帧。转身每个过渡面 0.075 秒，停步先并脚，披风再晃两下，共 0.27 秒。脚底中心是每帧的 `ax, ay`。锚点在 `art.json` 的 `hip`、`hand`、`walk`。

改表情改 `cast/eileen/parts.py`，改手势改 `arms.json`，换衣服换 `raw/ei_*.png` 和 `../eileen/raw/`，然后运行 `python tools/eileen.py`（约 20 秒）。只改演法就只动 `acts.js`。

和正式版 `drawEileenPatrolCanvas` 的对应：`facing > 0` 是 `flip: true`；`dir` 是 `view`；`phase` 不变；`weapon`、`hasDeliveredSword` 合成 `armed`；`gesture:'hilt'` 改发 `eileen.hilt`。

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
python docs/collab/claude/a09/tools/props.py
python docs/collab/claude/a09/tools/eileen.py
node docs/collab/claude/a09/play/test-stage.mjs
node docs/collab/claude/a09/play/build.mjs dist/a09/index.html
node docs/collab/claude/a09/play/test.cjs dist/a09/index.html
node docs/collab/claude/a09/play/shots.cjs dist/a09/index.html dist/a09/sheets
node docs/collab/claude/a09/play/sheet-eileen.cjs dist/a09/index.html dist/a09/sheets
node docs/collab/claude/a09/play/sheet-people.cjs dist/a09/index.html dist/a09/sheets
node docs/collab/claude/a09/play/test-maeve.cjs
node docs/collab/claude/a09/play/clip.cjs dist/a09/index.html dist/a09/eileen.mp4 eileen
```

Python 需要 numpy、opencv、Pillow；浏览器检查需要 Playwright 和 Chromium。

`test.cjs` 后面可以只写一组：`faces`、`walk`、`panel`、`windows`、`eileen`。录像需要 ffmpeg。

**旧测试为什么时过时不过**：`faces/play/test.cjs rooms` 进页面后固定等 900 毫秒再看梅芙是不是在忙，而她忙那一段只有约 0.9 秒，机器稍慢就看到下一段了。`test-maeve.cjs` 从第一帧起逐帧记录她的动作和脸，等记录里出现那一段再判断，正常速度和降速 4 倍各跑一遍。旧测试没有改。

## 来源

- 旧底图：`../pixel`、`../royal`、`../halls`、`../market`、`../faces`、`../eileen`，都是这个仓库前几轮做的，取自 `e518119`，只读。
- `raw/` 的手势底稿：用本机运行的 FLUX.2 klein 4B（Apache-2.0）以旧底图为参考画的，只取手臂；`ei_turn.png` 是整张四分之三身。眉眼嘴全部手工落像素。
- `cast/props/` 是占位剑，正式版请用自己的打造剑。没有用外部素材或字体。

## 接入时不要带走的

`play/` 整个目录、`sheets/`、`raw/`、`tools/`。样片里的场景切换、速度、近看窗、对话面板、有剑没剑、有盾没盾、上一轮对比，都是演示控件。艾琳的巡逻路线也是样片自己的，正式版用原来的路线。
