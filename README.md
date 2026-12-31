# 炉印与远征 · 七号铺

玩家在铁匠街开铺，亲手锻剑，沿街找订单，再去看客人怎样使用自己打的剑。

**第一次试玩先选「序章与第一章」**。从给布兰新造双手重剑开始，走到街灯后屋，梅芙把一炉材料推过来。想接着试打单手巡防剑，请另开「第二炉」。两页各自存档，尚未自动衔接。

[程序目录与职责](docs/程序索引.md) · [剧情档案](docs/剧情档案.md) · [验收证据](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/p1-second/review/README.md) · [当前任务](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/PROJECT_STATUS.md)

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
| 序章与第一章连玩 | `npm run build:story` | [next-play](http://127.0.0.1:5180/next-play/) | 首炉、金狮、喷泉、侧门到梅芙递料 |
| 试打第二把剑 | `npm run build:second` | [second-play](http://127.0.0.1:5180/second-play/) | 独立开局，锻造至哈克签收，可重玩 |
| 玩原城内经营版 | `npm run build` | [capital](http://127.0.0.1:5180/capital/) | 旧任务、自由接单、街坊和回访 |
| 审阅剧情镜头 | `npm run build:scenes` | [next-blade](http://127.0.0.1:5180/next-blade/) | 内存样片，刷新清空 |
| 测试第二炉交易 | `npm run build:bench` | [second-forge](http://127.0.0.1:5180/second-forge/) | 含换装、写入失败和重复提交测试 |

本地页面仅在上述服务器运行时可用。也可以直接取 `dist/<页面名>/index.html` 单文件。要稳定续玩，请使用同一浏览器、地址和端口。直接打开本地文件时，存档能力由浏览器决定。

## 修改和交付

- 原城内版热更新用 `npm run dev -- --host 127.0.0.1`。访问根路径会转到城内版。其他入口修改后，重跑对应构建再刷新。
- `npm test` 运行逻辑回归。`npm run build:all` 检查 TypeScript、生成五个单文件和 `dist/build-inputs.json`。每个页面单独列出源码、模板、贴图和字体，查文件用途时先搜这份清单。
- 仓库根目录的 [index.html](index.html) 是上次发布的单页。常规构建只写入 `dist`。只有准备更新原城内发布页时才执行 `npm run demo:refresh`。
- `docs/collab/gemini/` 内包含运行代码、数据和素材。清理资料时保留这些依赖。[原城内试玩与历史链接](https://github.com/maoka36/game/blob/d0f0abf/README.md) · [原型归档](docs/ARCHIVE.md)
