# 两扇门里的生活 · 第七轮交接

从铁匠街七号出门，走进金狮公会，再绕过侧拱走进面包房后屋，最后原路回铺。中间没有黑屏、闪白和跳脚：**进门就是把街上那栋楼剖开**，屋里屋外是同一套坐标、同一个镜头、同样大小的人。

- 可玩：`play/index.html`，双击就能开。电脑用方向键 / WASD 走，E 互动；手机拖动走路。
- 直达：`?at=hall`、`?at=backroom`；陈设 `&register=pencilled`、`&rack=delivered`；换掌柜 `&who=ryan`。
- 展示图、录屏：`sheets/`。进度和检查结果：`PROGRESS.md`。

## 目录

| 路径 | 是什么 |
|---|---|
| `rooms.json` | 接入要读的唯一数据：站位、地面、障碍、遮挡、出口、回街落点、叠图规则。由 `tools/plan.mjs` 生成，不要手改 |
| `play/pixel-rooms.js` | 两间屋子的走动、镜头、互动、画面 |
| `play/doors.js` | 铺门过场，也就是对第六轮「铺内 → 街上」跳脚的修正 |
| `play/acting.js` | 格雷文、梅芙的动作顺序和每帧时长 |
| `play/walk.js` | 地面判断、滑步、过门路线，纯函数 |
| `play/art/` | 游戏用图 |
| `kit/` | 单个人物帧、叠图、桌上小物，透明 PNG |
| `tools/` | 灰模、重绘要求、合成脚本和重绘原图 |

街区、铺子、步态、人物走路帧直接引用第五、六轮的文件，那边一个字没改。

## 分开替换

| 想换什么 | 换哪个 | 会不会动到别的 |
|---|---|---|
| 屋子底图 | `art/<房间>.png`，同尺寸 | 不会；家具挪了位置才要改 `plan.mjs` |
| 前景遮挡 | `art/<房间>-occ.png` + `cut.json` | 不会 |
| 格雷文、梅芙、排队的人、猫 | `art/people.png` + `people.json`，脚底锚点 `ax, ay` | 不会 |
| 候补簿铅笔字、剑架交货凭据、点开的特写、桌上杂物 | `art/overlays.png` + `overlays.json` | 不会 |

## 接正式游戏时要连的点

| 房间 | 点 | 现在样片里 | 正式版要接 |
|---|---|---|---|
| 金狮大厅 | `greven` | 三句话；听完后同一位置变成「找格雷文评级」，打开原来的评级面板 | 格雷文的正式对话 |
| | `register` | 看特写 | 掌柜答复过、并且真的写进候补簿，才把 `register` 设成 `pencilled` |
| | `entry` / `exit` | 主动推门进，往下走就出 | 保留 |
| 街灯后屋 | `maeve` | 三句话；第一次进门她会先挪开桌上的东西 | 梅芙的正式对话、轴销线索 |
| | `rack` | 看特写 | 有真实交货凭据，才设成 `delivered` |

- `rooms.json` 的 `anchors` 给以后留了位置：格雷文的凳子、锻印、作品名、客座。
- 回街落点是 `exit.landing`：`street` 为街区坐标，`world` 为世界坐标，`side` 为站在哪一面。对应 Gemini 的 `royalGuildSteps`、`bakeryBackroom`。
- 剑架上画的是剑样图、签收印和巡防挂签，不是那把剑本身，所以不会让人以为剑回到了玩家手里。

## 只属于样片的东西

- 左上角「候补簿 / 剑架」按钮，以及「请他记上七号」：只换图，刷新就没，不写存档。
- 屋里所有台词是占位，用来看表演节奏，正式文字由剧情定。
- 存档沿用第五轮的隔离办法，只放内存。
- 街上「进门找会长格雷文（评级）」原来直接开面板，现在先进屋；要恢复，把 `pixel-rooms.js` 里改 `SPOTS` 的两行去掉。

## 载入失败

底图、遮挡或人物图没载完时不进门，人留在街上，提示「门没推开，稍后再试」。屋里人物图坏了只是少人，不挡路。

## 重新生成

```bash
node docs/collab/claude/halls/tools/plan.mjs
```
```bash
node docs/collab/claude/halls/play/build.mjs
```
```bash
node docs/collab/claude/halls/play/check.mjs
```
```bash
node docs/collab/claude/halls/play/test.cjs all 输出目录
```

重做美术：重绘原图在 `tools/raw/`，要求在 `tools/jobs.json`。顺序：`shoot.cjs`（灰模）→ `royal/tools/ink.py`（描边）→ 图像模型按 `tools/jobs.json` 重绘 → `poses.py`（修正原图）→ `join.py` → `finish.py`；人物走 `people.py`，小图走 `overlays.py`，补字走 `font.py`。每个脚本开头写了用法。

## 素材来源

- 底图、人物、特写：本机运行 FLUX.2 klein 4B（Apache 2.0）按自建灰模重绘，再由脚本缩小、限色、拆层。没有用外部图片。发行平台如果要求标注 AI 生成素材，这一批需要标注。
- 字体：Fusion Pixel（SIL OFL 1.1），许可见 `pixel/art/FusionPixel-OFL.txt`；本轮补了十几个字，在 `art/px-halls.woff2`。

## 大小

| 文件 | 大小 |
|---|---|
| `play/index.html`（单文件，内含街区、铺子、两间屋） | 4.6 MB |
| 本轮新增游戏用图 `play/art/` | 约 1.1 MB |
| 重绘原图 `tools/raw/`（只给重做用，不进游戏） | 约 8 MB |

## 展示图

| 文件 | 内容 |
|---|---|
| `sheets/1-金狮大厅.png`、`2-街灯后屋.png` | 两间屋子全景 |
| `sheets/3-陈设对照.png` | 候补簿、剑架各两种状态和特写 |
| `sheets/4-三种屏幕.jpg` | 三种手机尺寸 |
| `sheets/5-进出门连拍.jpg` | 三扇门进出的连续画面 |
| `sheets/6-人物动作.png` | 全部人物动作 |
| `sheets/两扇门来回.mp4` | 一次不剪辑的完整来回，`两扇门来回.json` 是逐帧脚位 |
