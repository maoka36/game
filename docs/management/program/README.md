# 程序整理 · 4c0a6f0

[源码快照](https://github.com/maoka36/game/tree/4c0a6f0) · [按功能找文件](https://github.com/maoka36/game/blob/4c0a6f0/docs/程序索引.md) · [启动方式](https://github.com/maoka36/game/blob/4c0a6f0/README.md) · [逐项清单](files.csv)

文件清单每行对应该版本的一份 Git 跟踪文件。页面列按本次全量构建的实际输入标记。空白表示未计入该页，文件仍可能用于测试、独立样例、素材生成或历史取证。用途按路径与构建引用归类。

| 页面 | 构建命令 | 输入数 | 存档 |
| --- | --- | ---: | --- |
| 城内版 | npm run build | 191 | forge_world_v01 |
| 剧情连玩 | npm run build:story | 210 | forge_next_play_v1 |
| 分镜审阅 | npm run build:scenes | 211 | 仅内存 |
| 第二炉试玩 | npm run build:second | 45 | forge_second_play_v1 |
| 第二炉验收 | npm run build:bench | 45 | forge_second_demo_v1 |

543 个文件中，五个入口共引用 221 个不同文件，含 139 份页面代码、34 份模板数据与样式、48 份素材及许可。其中 52 个在 docs 下，存档、成交、教学和部分资源从 docs/collab/gemini 引用。保留原来的路径以兼容协作分支。

## 变更与验证

- 三处重复的单页构建步骤移到 capital/build-page.mjs。旧脚本与参数保留。npm run build:all 依次完成类型检查和五页构建，写出 dist/build-inputs.json，检查玩家入口有没有混入分镜沙箱或交易调试模块。
- 对照 d0f0abf，五个单页、dist/index.html 和字体许可逐字节一致。旧命令、全量命令、城内版打包与 163 项自动测试通过。
- 在 Chromium 的 390×844 视口下逐一启动五页，未捕获页面异常或错误 HTTP 响应。两类调试钩子只出现在对应的验收入口。此次验证覆盖构建与启动，完整交剑回归见[上轮记录](../p1-second/review/README.md)。
- 玩家包只收 next-play、second-play、capital 三个 HTML。内部验收保留 next-blade 和 second-forge。根目录 index.html 为历史发布页，本轮没有更新 main。

完整源码 ZIP 中的 543 份仓库文件已与源码逐份比对。另将 ZIP 解压到临时目录，复用本机已安装依赖，重跑 163 项测试与全量构建，构建清单和全部七个对照文件一致。玩家包的三个单页也与构建目录逐份比对。未在空机器上重新下载安装依赖。
