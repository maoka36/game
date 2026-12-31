# 炉印与远征 · 七号铺

玩家在铁匠街开铺，亲手锻剑，沿街找订单，再去看客人怎样使用自己打的剑。

**第一次试玩选「序章与第一章连玩」**。打开 `dist/next-play/index.html`，从七号铺开张一直玩到梅芙送来入会请柬。两把剑共用同一份进度。保留了独立第二炉，方便单测锻造。

- 点「给第一位客人开门」。沿着画面提示熔炼、锻打、开刃、落柄。布兰要的是新造双手重剑。
- 走动时按住地面拖动，或用方向键。靠近人和门时，点下方金色按钮。用「手记」回顾线索，用「地图」看街区和目的地。任务签可以收起。
- 梅芙出料后自己走回七号铺，靠近铁砧。给举盾的艾琳做单手巡防剑。签收后出门看她试剑，章末能继续逛城、回柜台重看。当前范围到收到请柬为止。

[程序目录与职责](docs/程序索引.md) · [剧情档案](docs/剧情档案.md) · [独立第二炉验收](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/p1-second/review/README.md) · [当前任务](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/PROJECT_STATUS.md)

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
| 序章与第一章连玩 | `npm run build:story` | [next-play](http://127.0.0.1:5180/next-play/) | 同档双炉、哈克签收、艾琳试剑、请柬与章末 |
| 试打第二把剑 | `npm run build:second` | [second-play](http://127.0.0.1:5180/second-play/) | 独立开局，锻造至哈克签收，可重玩 |
| 玩原城内经营版 | `npm run build` | [capital](http://127.0.0.1:5180/capital/) | 旧任务、自由接单、街坊和回访 |
| 审阅剧情镜头 | `npm run build:scenes` | [next-blade](http://127.0.0.1:5180/next-blade/) | 内存样片，刷新清空 |
| 测试第二炉交易 | `npm run build:bench` | [second-forge](http://127.0.0.1:5180/second-forge/) | 含换装、写入失败和重复提交测试 |

本地页面仅在上述服务器运行时可用。也可以直接取 `dist/<页面名>/index.html` 单文件。要稳定续玩，请使用同一浏览器、地址和端口。直接打开本地文件时，存档能力由浏览器决定。

## 复测第一章

安装 Python Playwright 和 Chromium，先按上面的方法构建并启动本地服务。测试只使用新建的浏览器上下文，截图写入 `dist/verification`。默认跳过可跳的演出，`--watch` 观看完整演出，`--fail` 模拟一次签收写入失败再重试。

```sh
python capital/tests/chapter.py http://127.0.0.1:5180/next-play/index.html --size 320x568 --fail
python capital/tests/chapter.py http://127.0.0.1:5180/next-play/index.html --size 390x844 --handle leather --watch
```

## 修改和交付

- 原城内版热更新用 `npm run dev -- --host 127.0.0.1`。访问根路径会转到城内版。其他入口修改后，重跑对应构建再刷新。
- `npm test` 运行逻辑回归。`npm run build:all` 检查 TypeScript、生成五个单文件和 `dist/build-inputs.json`。每个页面单独列出源码、模板、贴图和字体，查文件用途时先搜这份清单。
- 仓库根目录的 [index.html](index.html) 是上次发布的单页。常规构建只写入 `dist`。只有准备更新原城内发布页时才执行 `npm run demo:refresh`。
- `docs/collab/gemini/` 内包含运行代码、数据和素材。清理资料时保留这些依赖。[原城内试玩与历史链接](https://github.com/maoka36/game/blob/d0f0abf/README.md) · [原型归档](docs/ARCHIVE.md)
