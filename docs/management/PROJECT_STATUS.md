# 七号铺 · 开发进度

[源码目录与文件清单](program/README.md) · [第二炉验收](p1-second/review/README.md) · [接续步骤](NEXT_SESSION.md)

| 版本或交付 | 用途 | 进度 |
| --- | --- | --- |
| [游戏源码 795b1ad](https://github.com/maoka36/game/tree/795b1adb00d0e5dba3f4d2894d1baa826a63058a) | 引路版 · 主线任务签与绕行、锻造称重、双主角口型、拔收剑、巡防交接、独立试听 | 五入口与 416 项通过。正篇与试配分开，实机和新声线待反馈。[核验](https://github.com/maoka36/game/blob/795b1adb00d0e5dba3f4d2894d1baa826a63058a/docs/引路版.md) |
| [游戏源码 77a9f7a](https://github.com/maoka36/game/tree/77a9f7a569bf5a6644298db29631267a07d8be15) | 门前灯 · 七人试看片、转身握剑、过门、室内护具与夜班三镜 | 五入口、360 项通过，两路线至再开店。[玩法、验收与计划](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/docs/门前灯.md)。待手机实测 |
| [游戏源码 dfa6cb0](https://github.com/maoka36/game/tree/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7) | 第三声 · 人物动作、六幕回看、护具、试剑、共餐和铁燕 | 五入口、341 项通过，双路线至尾声，[玩法、验收与计划](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/docs/第三声.md)。手机实机待验 |
| [游戏源码 1a98e6b](https://github.com/maoka36/game/tree/1a98e6b92c46691ecabbfb853ad832c69402677a) | 炉火归途 · 提剑研制、救援、营火护具、柜台与晚饭 | 五入口、307 项通过，双路线至尾声，[玩法、验收与计划](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/docs/炉火归途.md)。实体机体验待确认 |
| [游戏源码 f1ea34c](https://github.com/maoka36/game/tree/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5) | 听风试剑 · 动作和声音、剑架试挥、沿路见闻 | 五入口、271 项自动化测试，双路线至尾声，[试玩、范围和计划](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/docs/听风试剑.md)。待真机回访 |
| [游戏源码 781f487](https://github.com/maoka36/game/tree/781f487a526800f0c13eef66dac0e97e1a7cdd18) | 北境连玩、像素城外、锻造与经营 | Claude 核至 4ea8803，226 项测试和五入口通过，[北境路线和验证范围](https://github.com/maoka36/game/blob/781f487a526800f0c13eef66dac0e97e1a7cdd18/docs/北境连玩.md) |
| [8119c38](https://github.com/maoka36/game/tree/8119c3897b2d5d5761b033a851a3e10a08edbb23) | `codex/p1-chapter` 第一章连玩 | 171 项测试通过，竖屏两种握柄从新档到收章，横屏分段复测。[实测范围](NEXT_SESSION.md) |
| [f63fe17](https://github.com/maoka36/game/tree/f63fe17) | [重做实录音效](https://github.com/maoka36/game/blob/f63fe17/docs/collab/gemini/audio/SOURCES.md) | 167 项测试、第二炉与断网解码通过，待主创试听 |
| [7646134](https://github.com/maoka36/game/tree/7646134) | 锻造、剧情和城内拟音 | 166 项测试、五页构建与启动通过，第二炉竖屏通过，实体机听感待回访 |
| [4c0a6f0](https://github.com/maoka36/game/tree/4c0a6f0) | 已整理源码与构建 | 五页可启动，产物与 d0f0abf 一致 |
| 8c854b3 | 连玩与城内柜台修复 | 序章到梅芙递料，尚未接第二炉 |
| d0f0abf | Gemini 136c635 与修正 | 独立试单通过，含新造、收款和失败重试 |
| Grok 7e97524 | 定向核算 | 37 个样本复核一致 |
| [Claude 44c9740](https://github.com/maoka36/game/commit/44c9740760a568de9813f6d3134b8bb613b74131) | F 阶段进度 | 390×844 分段试跑接票与芬恩示范，芬恩头像空白。全程回铺及 G、H 待验 |
| 本地 392e396 | 第三轮配音试玩 | 28 条配音分段匹配，未定声。录音不在共享分支 |
| main 401cdfa | 已发布城内版 | 本轮保持不变 |

第一章后已经能自由锻造、入会、约见街坊或出城。短任务通到第十章铸钟、尾声与循环经营。手机尺寸为浏览器模拟，下一步见[接续](NEXT_SESSION.md)。

## 历次进度快照

**[P1 双分支验收](p1-cg/README.md)**　Claude 90b05bb 三尺寸样片可评议。Gemini d847ecd 普通、客供及艾琳与剑架双向核对均已复跑。外测前需修出炉失去按钮、交易半写入及客料剑锁死。没有合并游戏分支。

**[P1 四工序验收](p1-grok/README.md)**　Grok 23a23d8 部分通过。已复跑两种种子共 24 万条手法、10 万条存档序列和 43,758 种配比。阻断外测的问题为出炉交剑卡住与存档中断后的交易错账。Claude 试拍任务在 claude/p1-next-blade。下方为历史进度。

**[当前试玩 401cdfa · 复验和截图](p01-merge/README.md)**　游戏分支 main、codex/v01-integration 和 codex/p01-city-merge 一致。Gemini 到 a4ca403，Claude 表情到 1c2da44，锻造小样到 aa14518，已整合。后续只查这些提交之后的增量。

先由主创选定是否将新工序加入首炉。艾拉三号还需补行走和手部动作，真机需覆盖切后台。Grok 与 DeepSeek 维持各自原验收状态。

## 之前的记录

**[P1 城内试玩方案](p1-forge/P1.md)** · [Grok 验收及复验脚本](p1-forge/README.md) · [Claude 新工序启动词](https://github.com/maoka36/game/blob/c65ccf85d212914ce24707fc4aea9fb5560d03a1/docs/collab/p01/forge-lab/START.md)

Grok 已到 fdb87f1，部分通过，待补证据。下方原始发单基线只用于追溯。主创先与 Claude 讨论新增工序，保留既有敲打。Codex 负责竖屏、第一章剧情引导和整合。

**[历史试玩 bc02009](seven-shop/README.md)** · [四组启动词和验收起点](P01_START.md) · [历史验收](P01.md)

main 和 codex/v01-integration 同步到 bc02009。先查 Grok fdb87f1、Gemini 36a1ccf、Claude e518119、DeepSeek 6a45b82 之后各自输出目录的新增提交，按组复验。A08 的 f211ceb 已带入 A09，艾琳二号短发已选。主创会陆续修整其他人物。巡逻动作和正式替换待回访。真机重点看竖屏贴墙、转屏和后台恢复。

## 先前记录

当前阶段 **P00 并行准备**。本分支 `codex/p00-handoff` 是管理档案，基于出单时的玩法工作快照，仅记录任务与决定。切勿把它当作正式整合版本或整分支合入 main。

| 去哪里看 | 用途 |
|---|---|
| [下一轮入口](NEXT_SESSION.md) | 继续时读这一页 |
| [任务和启动词](TASK_BOARD.md) | 两个独立工作区的读取入口与先后顺序 |
| [路线图](ROADMAP.md) | Codex C01–C15 各模块的完成条件 |
| [决定](DECISIONS.md) | 已确认方向、暂定方案与分工 |
| [问题表](KNOWN_ISSUES.md) | 需在验收或整合时核实的地方 |

### 出单快照

- Gemini `gemini/world-continuity` 在出单时为 `f6f6297adc281f19b584a776c4a4d84a2e655fc2`。已有王都街区、第一章、存读保护相关提交。该快照仅作出单记录，最终交付见下。
- Claude `claude/art-direction` 当前参考为 `eee038a59496d6ee317d0e01722aa970c7702139`。第六轮王都样片、街区 JSON 和连帧已看过，静态通路曾核对。此前尚未由 Codex 在可用浏览器中完整试玩。
- 下一轮独立任务与相同的 ROOMS.md 已在 GitHub 逐文件读回，两个任务分支相较出单基线各仅新增两份 Markdown。旧工作分支、main、游戏代码、存档和资源均未由 P00 修改。没有在 P00 运行游戏测试。

### 本阶段结果

Claude 与 Gemini 已独立推进。两室共用交接表把点位和显示状态分开，Claude 可以先画，Gemini 可以先用占位场景验证。Codex 后续承担存档兼容、地图衔接、整合与实机验收。

### Gemini 上轮交付与最小启动检查

[上轮报告](https://github.com/maoka36/game/blob/24d58a8de96c93366249ab941bce0687c528e125/docs/collab/gemini/world/CONTINUITY_PROGRESS.md) · [独立试玩包](https://github.com/maoka36/game/blob/24d58a8de96c93366249ab941bce0687c528e125/docs/collab/gemini/world/world-continuity-preview.zip) · [新任务](https://github.com/maoka36/game/blob/1bb2a2db0cbc1278978dc884b80ed8d5d9b23859/docs/collab/p00/GEMINI.md)

- 用户报 19% 并确认上轮完成。原分支交付 `24d58a8de96c93366249ab941bce0687c528e125` 与 Gemini 报告的受测版本 `0cdfac780cbc599abe05a4faaac598e41772fa29` 相差一次提交，只有报告、交接、测试说明与 ZIP。Gemini 自报十阶段回归通过，Codex 未复跑全套。
- Gemini 新任务分支 `1bb2a2db0cbc1278978dc884b80ed8d5d9b23859` 已包含完整交付和原任务单历史。GitHub 对比相较上轮只新增 GEMINI.md 与 ROOMS.md。两个分支不必再次合并。未启动外部模型。
- 下载原包并校验 Git 对象、ZIP 完整性、文件列表和 SHA-256 `3a96f416d84bb543dd5929b0ca4ddb45a0760fdde2805e26568ab77cb16e7afd`。在隔离浏览器用 Chromium 390×844 触摸模拟，通过本机 HTTP 子目录打开、盖章、刷新后保持开业、画布可见。该检查独立运行退出码 0，无页面异常。另测 file:// 被当前浏览器策略阻止，未确认直接双击、真机或平台适配。
- 后续独立验收查旧档保护、交剑账本、实际走到西桥与东矿、重载冷却和两次重生。报告指出野外相邻敌人偶尔一同被击杀。固定同一版本，分别记录单杀和双杀结果，避免把偶发双杀误记成读档复活。

### 第八轮排期

第七轮进度快照 49f8118 已有两室正式底图与格雷文、梅芙首帧。剩余动作、陈设特写和最终整圈复测以 A07 最终交付为准。Gemini cb41ffb 已提交 L01–08 的显示、巡逻与回访代码。以上均未由 Codex 完整验收。 [A08](https://github.com/maoka36/game/blob/d6d0f02000f0e9fabeb1d421aaf9bb8f3e516850/docs/collab/p00/CLAUDE_A08.md) 仅增加任务文档，逐字回读一致。两处商业街停步点只用于演示，正式巡逻当前仍是三处。正式路线与新街的对应待 Codex 整合。第七轮未交付前，保留当前作业和原分支。没有自动唤起外部模型。

### Grok 第一轮

[X01–X06](https://github.com/maoka36/game/blob/bb5b752244cbd1d4407e28f408f0df6125016cb1/docs/collab/grok/round1/README.md) 在 grok/forge-balance 以 24d58a8de96c93366249ab941bce0687c528e125 为冻结基线。已核对远端与本地检查输入一致，Node 24 自检通过。共 9 种当前可用料，3 种可炼合金已包含在内。11 张样剑、8 个白羽旧例、6 种订单和 5 个角色为研究输入。43,758 是十格不区分顺序的组合数，尚未收到 Grok 全量结果。仅发布任务，未代主创设置权限或启动外部模型。
