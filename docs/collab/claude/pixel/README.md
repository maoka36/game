# 像素铁匠铺：怎么接、怎么改

打开 [index.html](index.html) 直接玩：铺子、门外街角、锻造。左上角可以换莱恩或艾拉。它是 Gemini 的真实游戏加这套像素画面，没有改 `docs/collab/gemini/` 里的任何文件。

重新打包：

```bash
node docs/collab/claude/pixel/build.mjs [world 目录] [输出文件]
```

网址参数：不带参数是铺子加像素街角；`?who=ella` 用艾拉开局；`?street=0` 只看铺内；`?street=1&guides=1` 是 Codex 的地表对齐模式（原世界地图，只换两块地面）。

## 文件

| 文件 | 作用 | 接入方式 |
| --- | --- | --- |
| `motion.js` | 步态：按位移取帧、转身过渡、收步 | `createGait`、`walkTracks`，接口沿用 Codex 的 |
| `pixel-actors.js` | 人物绘制、掌柜的加减速、配角按路点走 | 铺内和街上共用 |
| `pixel-finn.js` | 芬恩：没活闲站，派了代班才打铁 | 只读 `state.apprentice.activeOrder`；站位和路线在文件头 |
| `pixel-shop.js`、`shop-scene.js` | 铺内画面；地面、障碍、遮挡、站位 | `installPixelShop(…)`，要在游戏主程序启动前调用。换背景图只改 `shop-scene.js` |
| `pixel-street.js`、`street-scene.js` | 门外街角画面；门点、地面、灯光、提示 | `installPixelStreet({ WorldRenderer, WorldEngine }, { street, people, meta }, { onEdge })` |
| `street.js`、`street/` | Codex 的地表层和两块 256×256 地面 | 见 [street/README.md](street/README.md) |
| `forge-board.js/.css` | Codex 的紧凑配料板 | 只加了一行 `dressForge(...)` |
| `forge-skin.js/.css` | 配料板的像素皮肤 | 由 `forge-board.js` 调用，不碰按钮和状态 |
| `pixel-forge.js` | 锻打画面 | `installPixelForge()`，启动前调用 |
| `pixel-sword.js` | 五档剑、燕返剑型 | `registerPixelSwords(window.__CLAUDE_ART_HOOKS__)` |
| `pixel-card.js` | 接单演出 | `registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order })` |
| `pixel-ui.css`、`pixel-icons.js` | 界面皮肤、像素图标 | 样式覆盖；图标替换界面文字里的系统表情 |
| `main.js` | 仅供演示：内存存档、起始站位、换人按钮、只放行铺子和街角 | 正式接入时不要带 |

## 规格

- 铺子 448×560，街角 576×576，角色约 92–120 像素高，画面按整数倍放大，室内外同一倍数。
- 铺子的坐标系是背景图像素。街角沿用世界坐标，出门点 (895,3430) 对应图内 (160,356)。
- 走动速度沿用 150；起步和松手各加了约 0.1 秒的加减速。碰撞形状随场景重做，属于画面侧改动；订单、锻打、结算规则没有动。

## 人物动作怎么出图

走路和打铁不是一张张生成的，是把高分辨率立绘拆件后按关节摆出来的，所以每帧都是真姿势，脸不会闪。

- `tools/rig.py`：骨架。侧面用逆运动学锁脚：脚跟触地 → 放平承重 → 经过 → 脚掌离地 → 换脚；正背面把前后变成上下位移和缩放。手臂前臂比上臂晚一拍，围裙、挎包、发梢、马尾、围巾尾各有滞后。头身只按整像素移动。
- `tools/rigs.py`：每个人的拆件坐标。改姿势改 `rig.py`，换立绘改这里。
- `tools/pack.py`：打图集。人物走路每方向 12 帧，芬恩抡锤 9 帧。`python tools/pack.py tools/raw`
- `rig.py` 的 `stride=64` 和 `motion.js` 的 `STRIDE` 必须一致，否则会滑步。

帧表（`art/people.json` 的键名）：

| 人物 | 侧 `_side` | 正 `_down` | 背 `_up` | 其他 | 一个完整左右脚循环 |
| --- | --- | --- | --- | --- | --- |
| 莱恩 `ryan` | 12 | 12 | 12 | 站姿、眨眼 | 64 像素 |
| 艾拉 `ella` | 12 | 12 | 12 | 站姿、眨眼 | 64 像素 |
| 芬恩 `finn` | 12 | 12 | 用侧面代替 | 站姿、眨眼、`finn_hit0…8` 抡锤 | 50 像素 |
| 布兰 `bran` | 12 | 12 | 12 | 站姿、眨眼 | 62 像素 |
| 莉雅 `lea` | 12 | 用侧面代替 | 12 | 站姿、眨眼 | 58 像素 |

动图见 [preview/walk.gif](preview/walk.gif)。每个方向从 0 连续编号，另有一张不带编号的站立帧。0 是近侧脚跟触地，6 是换到另一只脚；放平、经过、离地在中间。字段含义沿用 Codex 的说明：`x/y/w/h` 裁切框，`ax/ay` 脚底锚点，`face` 原图朝向，`waist` 腰线。图集是 250 色索引图。

## 素材来源

- 场景和人物底图：本机 CPU 运行开源模型 FLUX.2 klein 4B（Apache-2.0），原图在 `tools/raw/`。不是手绘，生成时没有联网发送项目内容。
- 归一到像素：`tools/pack.py`；`tools/street.py` 出街角和两块地面，并修补底图的接缝、补画角柱和招牌；`tools/fix_wall.py` 修墙上的剑。提示词在 `tools/jobs/`。
- 火焰、光尘、炊烟、热铁、配料板剑坯、铁砧近景、五档剑、图标、蜡封、围巾尾：代码绘制。
- 字体：Fusion Pixel 12px（OFL-1.1，许可在 `art/FusionPixel-OFL.txt`），只收录游戏用到的字。新增文案若用到新字，需要重做字体子集。
