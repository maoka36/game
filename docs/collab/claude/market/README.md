# 沿着面包香走进商业街 · 第八轮交接

从铁匠铺出门，过广场和侧拱，沿河闻着面包窗绕过屋角，就是市场。面包房前店、铜壶酒馆都能推门进去；酒馆招牌下能遇见巡逻的艾琳。整条路没有传送、没有换视角。

- 可玩：`play/index.html`，双击就能开。电脑用方向键 / WASD 走，E 互动；手机拖动走路。
- 展示图、录屏、路线图：`sheets/`。进度和检查结果：`PROGRESS.md`。

## 目录
| 路径 | 是什么 |
|---|---|
| `market.json` | 接入要读的唯一数据：地面、摊位、门、回街落点、停靠点、遮挡脚线、灯、两间屋子。由 `tools/plan.mjs` 生成，不要手改 |
| `play/extend.js` | 把 `market.json` 接到第六轮街区数据后面，纯函数 |
| `play/compose.js` | 开场在内存里把老街东段、市场底图、摊位件拼成一张，仓库里没有第二份旧图 |
| `play/shops.js` | 两间新屋子：第二个第七轮 `installPixelRooms` 实例 |
| `play/eileen.js` | 艾琳的绘制接口 |
| `play/patrol.js` | 样片用的来回走和让路。不是正式日程 |
| `play/preview.js` | 佩剑的只读展示：订单 → 画什么 |
| `play/art/` | 游戏用图；`kit/` 是单件透明 PNG |
| `tools/` | 灰模、重绘要求、合成脚本、重绘原图 |

第五、六、七轮的文件一个字没改。`play/build.mjs` 的 `SWAP` 列着打包时改指到本目录的 7 个引用。

## 接到正式巡逻（给 Codex）
```js
import { drawEileenPatrolCanvas, eileenReady } from './eileen.js';
import { swordView } from './preview.js';

const v = swordView(order);            // 凭据不全、认错人、没见过的状态 → 普通执勤
drawEileenPatrolCanvas(ctx, {
  x, y,                                // 脚底，画布像素
  facing: 1,                           // 1 朝右，-1 朝左
  pose: 'walk',                        // 'walk' | 'idle'
  t,                                   // 秒
  weapon: v.weapon,                    // null = 普通执勤
  hasDeliveredSword: v.delivered
});
```
- 可选：`dir`（`down` / `up` / `side`）、`phase`（0–1，按走过的距离推进，脚不滑）、`gesture`（`hilt` 扶剑、`look` 看人）、`calm`（减动效）。
- 正式三处站点是 `square_south / canal_east / north_watch`。样片里的 `demo-tavern-sign`、`demo-bakery-corner` 只是占位，换掉 `market.json` 的 `patrol` 即可。
- `weapon.glow` 恒为 `false`，剑不发光。
- 层次在 `play/art/eileen.json` 的 `order`：平时剑在手臂前，扶剑时用 `hold`，手盖在护手上。

## 佩剑只有一个归属
| 状态 | 后屋剑架 | 艾琳 |
|---|---|---|
| 未交、缺凭据、认错人、未知状态 | `empty` | 普通执勤，没有剑 |
| 已交：`buyerId=hark`、`wielderId=eileen`、四个字段齐全 | `delivered` | 腰间那把巡防剑；主动看才出现炉印 |

候补簿 `register` 是另一个开关，两者互不影响。样例数据只在内存里，不写存档、不发奖励。

## 换摊位、换件
- 件在 `kit/`，脚底锚点在 `play/art/props.json` 的 `ax, ay`。街面底图上没有画它们，挪走不会露空地。
- 摆放在 `market.json` 的 `props`（`at` 脚底、`solid` 碰撞、`base` 遮挡脚线）。`altProps` 是第二套摆法，`?props=alt` 可看。

## 只属于样片
- 靠近艾琳时左上角的「艾琳佩剑」开关；所有台词；两处停靠点；店名「铜壶酒馆」（设定文档里没找到酒馆名，待主创定）。
- 东门外没有画，走到头会说「门闩落着」。

## 载入失败
屋子底图没载到：不进门，提示稍后再试。街面底图没载到：换成素地面，照样能走。艾琳的图没载到：不画她，不挡路。

## 重新生成
```bash
node tools/plan.mjs
```
```bash
THREE=<three 的 build 目录> node tools/shoot.cjs tools/views.json <灰模目录>
```
```bash
python ../royal/tools/ink.py <灰模目录> street kit shop tavern
```
```bash
python tools/art.py <灰模目录> <重绘目录>
```
```bash
node play/build.mjs
```

## 检查
```bash
node play/check.mjs
```
```bash
node play/test.cjs loop,eileen,patrol
```
```bash
node play/doorshots.cjs <目录>
```
```bash
python tools/measure.py <目录> <结果.md>
```
`test.cjs` 的项目：`loop loopS loopL eileen patrol doors ten talk monkey sizes seam speed`。

## 来源与许可
- 底图、摊位件、人物：由本目录灰模和站姿图，经本机运行的 FLUX.2 klein 4B 重绘，再由脚本限色、拆层。要求在 `tools/jobs.json`，原图在 `tools/raw/`。平台上如要求标注 AI 生成素材，需要标注。
- 字体：Fusion Pixel，OFL 1.1，许可文本见 `../pixel/art/FusionPixel-OFL.txt`。
- three.js（MIT）只在生成灰模时用，不进成品。
