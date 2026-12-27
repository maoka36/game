# 像素铁匠铺：怎么接、怎么改

**当前接手入口**　[人物补帧、两块街道素材规格和界面验收](street/README.md) 。

打开 [index.html](index.html) 直接玩。它是 Gemini 的真实游戏加这套像素画面，没有改 `docs/collab/gemini/` 里的任何文件。

重新打包：

```bash
node docs/collab/claude/pixel/build.mjs [world 目录] [输出文件]
```

## 文件

| 文件 | 作用 | 接入方式 |
| --- | --- | --- |
| `pixel-shop.js` | 铺内画面、镜头、遮挡、光和火 | `installPixelShop({ WorldRenderer, WorldEngine, INTERIORS, mutateWorld }, { shop, people, meta })`，要在游戏主程序启动前调用 |
| `shop-scene.js` | 地面、障碍、遮挡轮廓、互动点、站位 | 换背景图只改这里 |
| `pixel-forge.js` | 锻打画面 | `installPixelForge()`，启动前调用。读取游戏下的绘图指令，再用像素重画 |
| `pixel-sword.js` | 五档剑、燕返剑型 | `registerPixelSwords(window.__CLAUDE_ART_HOOKS__)` |
| `pixel-card.js` | 接单演出 | `registerPixelCard(window.__CLAUDE_ART_HOOKS__, { bg, fg, order })` |
| `pixel-ui.css`、`pixel-icons.js` | 界面皮肤、像素图标 | 样式覆盖；图标替换界面文字里的系统表情 |
| `main.js` | 仅供演示：内存存档、起始站位、默认只看店内，?street=1 允许出门 | 正式接入时不要带 |

## 规格

- 背景 448×560，角色约 92–116 像素高，画面按整数倍放大。手机上 1 个美术像素约等于 1.3–1.7 个界面像素。
- 铺子的坐标系换成了背景图像素。旧存档里站在墙里的位置，会被移到门口。
- 走动速度、碰撞形状随新场景重做，属于画面侧改动；订单、锻打、结算规则没有动。

## 素材来源

- 场景和人物底图：本机 CPU 运行开源模型 FLUX.2 klein 4B（Apache-2.0），原图在 `tools/raw/`。不是手绘，生成时没有联网发送项目内容。
- 归一到像素：`tools/pack.py`（抠底、缩小、限色、硬边、描边、打图集）；`tools/fix_wall.py` 修墙上的剑。提示词在 `tools/jobs/`。
- 火焰、光尘、热铁、铁砧近景、五档剑、图标、蜡封：代码绘制。
- 字体：Fusion Pixel 12px（OFL-1.1，许可在 `art/FusionPixel-OFL.txt`），只收录游戏用到的字。新增文案若用到新字，需要重做字体子集。
