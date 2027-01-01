# 炉印与远征 · 七号铺

**第三把剑 · 当前版本**　[试玩路线、包体与核验](docs/第三把剑.md)。第一章后回铺看《先看左手》，挑一把想打的剑。也可以直接出城。先前版本见[引路版](docs/引路版.md)与[门前灯](docs/门前灯.md)。

**离线交付**　安装依赖后运行 `npm run package:story`，生成 `dist/next-play.zip`。解压打开七号铺目录内的 `index.html`。ZIP 达到 50,000,000 字节时打包失败，旧包保留。运行 `python capital/tests/package-story.py` 检查包内容、上限与断网启动。

**内部试配**　私有目录含 `cast.json` 和 `mix/*.mp3`。生成 `dist/next-play-voice.zip` 和独立的 `dist/listening/index.html`。试听页可听九场 83 段，包括布兰随成品变化的评语。私有音频与产物只留在本地。

```sh
npm run package:story -- --voice /path/to/audition
python capital/tests/package-story.py --voice
node capital/tests/listening/build.mjs /path/to/audition
python capital/tests/listening/verify.py /tmp/listening
```

| 单独看 | 构建 | 入口 |
|---|---|---|
| 七人侧脸和双主角持剑 | `node capital/tests/poses/build.mjs` | `dist/poses/index.html` |
| 九幕 30 镜与井灯两种做法 | `node capital/tests/matinee/build.mjs` | `dist/matinee/index.html` |

构建后用 Python Playwright 和 Chromium 检查。最后一行依赖下文「仅供分段测试」的分段页，使用全新浏览器上下文。

```sh
python capital/tests/poses/verify.py /tmp/poses
python capital/tests/matinee/verify.py --auto --screens /tmp/screen 568x320 320x568 844x390 390x844
python capital/tests/lamp.py http://127.0.0.1:5180/chapters.html /tmp/lamp
```

**前版 · 第三声**　[试玩路线与验收记录](docs/第三声.md)。先看侧脸和动作，进七号铺试剑。通车后可以重看沿途六幕，尾声再交一张长期单，新人会带铁燕回来。想只看演出，运行 `node capital/tests/matinee/build.mjs`，打开 `dist/matinee/index.html`。[试映复测](capital/tests/matinee/README.md)

玩家在铁匠街开铺，亲手锻剑，沿街找订单，再去看客人怎样使用自己打的剑。

**上一版 · 炉火归途**　[六段试玩、配方与剩余计划](docs/炉火归途.md)。第一炉可以下拉入水，白汽变细时松手。出城走西桥、矿井与四处营火。回铺研制新剑、制作防具，或去柜台看回访与供货榜。普通连玩版沿用原存档，请避免在同一来源同时运行两个正篇。

**前版 · 听风试剑**　开场点「声音设置」，进城后点齿轮。出北门拔剑靠近敌人，修好风车后看「手记 → 沿路见闻」。在七号铺铁砧旁打开「剑架 → 试挥 · 木桩」，可以拿两把剑接连试。详见[音效、剑型、旅途事件与后续计划](docs/听风试剑.md)。

**第一次试玩选「七号铺到北境」**。打开 `dist/next-play/index.html`。序章与第一章有两次完整新造和交付。看到请柬后点「继续开店」，能接散客单、逛街坊或出北门。第二至十章和尾声是可玩的短任务原型。

- 点「给第一位客人开门」，跟着画面提示熔炼、锻打、开刃、落柄。布兰要新造双手重剑，艾琳举盾，用单手巡防剑。
- 走动时按住地面拖动，或用方向键。靠近人和门时点下方金色按钮。「手记」可以切换主线和街坊，看做过的事、订单与签收记录。「地图」可以选地标。
- 想试自由锻造，回七号铺找柜台，往上走到铁砧。想出城，先找右上方停转的风车。铸完钟舌别急着退出，柜台有个抱箱子的新人。

[北境路线、经营条件与验收范围（含剧透）](docs/北境连玩.md) · [程序目录与职责](docs/程序索引.md) · [剧情档案](docs/剧情档案.md) · [独立第二炉验收](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/p1-second/review/README.md) · [当前任务](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/PROJECT_STATUS.md)

**听锻造音效**　[录音来源和许可](docs/collab/gemini/audio/SOURCES.md)。　直接进第二炉，轻点和长按落锤，再试回炉、淬火与开刃。共用的声音开关在锻造界面右上角。页面首次交互后启用浏览器音频，音效已包含在页面内。

## 启动

使用 Node.js 24 和 npm。在源码根目录执行以下命令。已有匹配依赖时可跳过安装。

```sh
npm ci
npm run build:all
npm run preview -- --host 127.0.0.1 --port 5180 --strictPort
```

| 想做什么 | 单独构建 | 本地页面 | 进度 |
| --- | --- | --- | --- |
| 七号铺到北境 | `npm run build:story` | [next-play](http://127.0.0.1:5180/next-play/) | 双炉、街坊、经营、出城、矿井、北境与尾声 |
| 试打第二把剑 | `npm run build:second` | [second-play](http://127.0.0.1:5180/second-play/) | 独立开局，锻造至哈克签收，可重玩 |
| 玩原城内经营版 | `npm run build` | [capital](http://127.0.0.1:5180/capital/) | 旧任务、自由接单、街坊和回访 |
| 审阅剧情镜头 | `npm run build:scenes` | [next-blade](http://127.0.0.1:5180/next-blade/) | 内存样片，刷新清空 |
| 测试第二炉交易 | `npm run build:bench` | [second-forge](http://127.0.0.1:5180/second-forge/) | 含换装、写入失败和重复提交测试 |

本地页面仅在上述服务器运行时可用。也可以直接取 `dist/<页面名>/index.html` 单文件。要稳定续玩，请使用同一浏览器、地址和端口。直接打开本地文件时，存档能力由浏览器决定。

## 复测剧情与经营

安装 Python Playwright 和 Chromium，先按上面的方法构建并启动本地服务。测试只使用新建的浏览器上下文，截图写入 `dist/verification`。默认跳过可跳的演出，`--watch` 观看完整演出，`--fail` 模拟一次签收写入失败再重试。`--north` 继续走西桥、矿井和北境，检查铸钟收款和尾声读档。

```sh
python capital/tests/first-heat.py http://127.0.0.1:5180/next-play/index.html /tmp/seven-heat
python capital/tests/sound.py http://127.0.0.1:5180/next-play/index.html
python capital/tests/chapter.py http://127.0.0.1:5180/next-play/index.html --size 320x568 --fail --north
python capital/tests/chapter.py http://127.0.0.1:5180/next-play/index.html --size 390x844 --handle leather --watch
```

**仅供分段测试**　构建正篇后，准备保存有四份测试进度的 `seeds` 目录，文件名见 [review-scenes.py](capital/tests/review-scenes.py)，运行 `python capital/tests/review-scenes.py /path/to/seeds dist/chapters.html`。打开本地预览的 `/chapters.html`。测试进度含预备的材料、关系与试用库存，七个场景分别使用 `forge_third_1_*` 存档。勿用个人存档制作对外样本。运行 `python capital/tests/review-touch.py http://127.0.0.1:5180/chapters.html /tmp/hearth-review` 检查入口、签收、喝汤与存档隔离。

分段页还支持第三炉换单与交付、手记回放和两种西桥读档时机的复测。以下各次运行都新建空白浏览器上下文。

```sh
python capital/tests/third-sword.py http://127.0.0.1:5180/chapters.html /tmp/third-sword
python capital/tests/diary.py http://127.0.0.1:5180/chapters.html /tmp/seven-diary
python capital/tests/cart-escort.py http://127.0.0.1:5180/chapters.html /tmp/seven-cart
python capital/tests/cart-escort.py http://127.0.0.1:5180/chapters.html /tmp/seven-resume --early-reload
```

## 修改和交付

- 原城内版热更新用 `npm run dev -- --host 127.0.0.1`。访问根路径会转到城内版。其他入口修改后，重跑对应构建再刷新。
- `npm test` 运行逻辑回归。`npm run build:all` 检查 TypeScript、生成五个单文件和 `dist/build-inputs.json`。每个页面单独列出源码、模板、贴图和字体，查文件用途时先搜这份清单。
- 仓库根目录的 [index.html](index.html) 是上次发布的单页。常规构建只写入 `dist`。只有准备更新原城内发布页时才执行 `npm run demo:refresh`。
- `docs/collab/gemini/` 内包含运行代码、数据和素材。清理资料时保留这些依赖。[原城内试玩与历史链接](https://github.com/maoka36/game/blob/d0f0abf/README.md) · [原型归档](docs/ARCHIVE.md)
