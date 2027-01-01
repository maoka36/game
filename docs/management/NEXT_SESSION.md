# 无名铁匠 · 七号铺接续

**引路版 · 当前版本**　[游戏源码 795b1ad](https://github.com/maoka36/game/tree/795b1adb00d0e5dba3f4d2894d1baa826a63058a) · [试玩与复测](https://github.com/maoka36/game/blob/795b1adb00d0e5dba3f4d2894d1baa826a63058a/docs/引路版.md) · [构建入口](https://github.com/maoka36/game/blob/795b1adb00d0e5dba3f4d2894d1baa826a63058a/README.md)

1. 从 codex/p1-chapter 的固定提交接续，读 AGENTS、创意档案、交接记录和玩法设计。继续保留 main、旧试玩和玩家的正篇存档。
2. 五入口和 416 项测试通过。优先看低帧率反向拔剑、艾琳盾沿试剑、跟丢诺拉、面包房小巷回程和野外手选标记。独立人物页支持逐帧查看。按 README 用各自测试存档复核第一炉、第二炉、北境和尾声。
3. 试配含 9 人 67 句。试听页支持 8 个片段与两种重量。私人声源和试配构建不进 Git。确认哈克与艾琳声线后再扩录，未经确认保留当前试配。继续收集实体手机触控、过场音频中断与主线迷路反馈。

**上一版 · 门前灯**　[游戏源码 77a9f7a](https://github.com/maoka36/game/tree/77a9f7a569bf5a6644298db29631267a07d8be15) · [玩法、验收与计划](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/docs/门前灯.md) · [复测](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/README.md) · [程序索引](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

1. 从上方固定提交继续，读源码的 AGENTS、创意档案、交接、玩法设计和门前灯记录。保留旧试玩、正式存档和 main。
2. 运行 npm run build:all 与 npm test。试映和人物页分别运行 node capital/tests/matinee/build.mjs 和 node capital/tests/poses/build.mjs。用验收包 seeds 制作分段页，按 README 运行 lamp.py、diary.py、review-touch.py。
3. 优先跟进实机反馈、声音中断和门槛构图。后续提案包括粮车回访与长期经营测试，先查旧档，再做新演出。

**前版 · 第三声**　[游戏源码 dfa6cb0](https://github.com/maoka36/game/tree/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7) · [玩法、验收与计划](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/docs/第三声.md) · [复测](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/README.md) · [程序索引](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

1. 从上方固定版本继续，先读源码仓库的创意档案、交接和玩法设计。试映另运行 `node capital/tests/matinee/build.mjs`。回访侧脸与脚步，特别看持剑、转向和门框遮挡。
2. 用验收包 seeds 构建分段页。review-touch.py 走六入口、日常、燕尾钩，diary.py 测另一张回单与回看。cart-escort.py 复测护车和过桥时刷新。
3. 后续优先手机外放、音频中断和旧存档，再看室内护具、日常委托与人物出场。请保留玩家正在体验的文件。

**上一版 · 炉火归途**　[游戏源码 1a98e6b](https://github.com/maoka36/game/tree/1a98e6b92c46691ecabbfb853ad832c69402677a) · [玩法、验收与计划](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/docs/炉火归途.md) · [复测](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/README.md) · [程序索引](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

1. 从 `dist/next-play/index.html` 新档，确认布兰的重剑、提剑时机、诺拉进门后提示和哈克验单。木柄注入一次签收失败再试为 119 金，尾声 456 金。试配皮缠柄为 109 金，尾声 446 金。
2. 需要定位后段时解压验收包的 seeds，按游戏 README 运行 review-scenes.py 和 review-touch.py。西桥、矿井、制甲、饭桌、剑架、风车溪进度各自独立，分段内为测试关系、材料和样剑。
3. 跟进玩家手机反馈、外放与来电恢复、故事过渡。再按玩法文档补动作、长期平衡、护具外观与日程。游戏的 docs/剧情档案.md 记录 24·317 的揭示次序。

**上一版 · 听风试剑**　[游戏源码 f1ea34c](https://github.com/maoka36/game/tree/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5) · [试玩、范围和计划](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/docs/听风试剑.md) · [复测](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/README.md) · [程序索引](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

1. 从 `dist/next-play/index.html` 验收剧情，第一章后选「继续开店」。铁砧旁「剑架 → 试挥 · 木桩」对比双手和单手剑。出北门拔剑，停下等敌人进入攻击范围。修风车后「手记 → 沿路见闻」选药袋。旧档无须清空。
2. 新增 `capital/tests/sound.py`。四种窗口确认声音设置可用，刷新保留音量并测开场出声。再按 README 跑两条签收路线和 `--north`。本轮浏览器见闻定位和完整连玩分开测，木柄重试尾声 456 金，皮缠柄 446 金。
3. 接续优先真机后台恢复、脚步和配乐音量、近敌首击方向、按步速与滑动移动时机。再精修西桥和矿井的危机与回铺后的后果。暂未动主分支，内部试配与外测分开。

[当前版本](PROJECT_STATUS.md) · [程序定位](program/README.md) · [第二炉任务](p1-second/README.md)

**上一版 · 七号铺到北境**　[游戏源码 781f487](https://github.com/maoka36/game/tree/781f487a526800f0c13eef66dac0e97e1a7cdd18) · [北境路线和验证范围](https://github.com/maoka36/game/blob/781f487a526800f0c13eef66dac0e97e1a7cdd18/docs/北境连玩.md) · [构建与回归](https://github.com/maoka36/game/blob/781f487a526800f0c13eef66dac0e97e1a7cdd18/README.md)。分支 `codex/p1-chapter`，主入口 `dist/next-play/index.html`。保留 main 的城内发布版。

1. 从游戏分支构建，收到请柬点「继续开店」。普通剧情档沿用 `forge_next_play_v1`。内部试配和快进体验使用各自的档，不能混读。
2. 运行 README 的 `chapter.py --north`。新档 320×568 模拟签收写入失败，木柄拿 24 金。走过风车、西桥、矿井、灰烬前哨，选商驿联署，回铺铸钟收 245 金。尾声带新人试刀，读档保留 456 金。城外美术合入后另跑 390×844 皮缠柄，签收净收 14 金，尾声重载 446 金。最后的手记与屋角导航改动另做专项复测。运费取决于西桥，英雄和剑的签收记录只写一次。
3. 对照试另一条路。先在柜台接白羽，靠近铁砧开炉，交给莉雅。查看当时谁护送首车、是否带回同一件物品。另测街灯领单与金狮联保、试刀和店铺供货。
4. 下一轮先核实机触控、后台切回、音效解锁与章节衔接，然后再调整经营节奏与章后演出。未定声，录音不入库。章后为可玩短任务，成套防具、魔法装备、婚后生活和更大的世界仍待制作。

## 历史接续记录

**本轮优先**　[第一章退单与四工序试玩 fde67bc](p1-slip/README.md) · [Gemini 和 Grok 新任务](p1-slip/START.md)。让剧情带路，手记只显示亲历线索。仅在独立分支，main 仍为 401cdfa。实机体验、配音与缺料救济待验。下方为此前记录。

**[当前试玩 401cdfa · 复验和截图](p01-merge/README.md)**　游戏分支 main、codex/v01-integration 和 codex/p01-city-merge 一致。Gemini 到 a4ca403，Claude 表情到 1c2da44，锻造小样到 aa14518，已整合。后续只查这些提交之后的增量。

先由主创选定是否将新工序加入首炉。艾拉三号还需补行走和手部动作，真机需覆盖切后台。Grok 与 DeepSeek 维持各自原验收状态。

## 之前的记录

**[P1 城内试玩方案](p1-forge/P1.md)** · [Grok 验收及复验脚本](p1-forge/README.md) · [Claude 新工序启动词](https://github.com/maoka36/game/blob/c65ccf85d212914ce24707fc4aea9fb5560d03a1/docs/collab/p01/forge-lab/START.md)

Grok 已到 fdb87f1，部分通过，待补证据。下方原始发单基线只用于追溯。主创先与 Claude 讨论新增工序，保留既有敲打。Codex 负责竖屏、第一章剧情引导和整合。

**[历史试玩 bc02009](seven-shop/README.md)** · [四组启动词和验收起点](P01_START.md) · [历史验收](P01.md)

main 和 codex/v01-integration 同步到 bc02009。先查 Grok fdb87f1、Gemini 36a1ccf、Claude e518119、DeepSeek 6a45b82 之后各自输出目录的新增提交，按组复验。A08 的 f211ceb 已带入 A09，艾琳二号短发已选。主创会陆续修整其他人物。巡逻动作和正式替换待回访。真机重点看竖屏贴墙、转屏和后台恢复。

## P01 历史包

**[P01 的任务、进度和接续顺序](P01.md)** · [下载旧版试玩包](https://github.com/maoka36/game/blob/cf418793c90bdbed80d60e7f5eabc25568f6954e/releases/forge-v01-db5df24.zip) · [运行证据](p01/routes.json)

已完成首炉、交易、回访和表现层整合。源码 [db5df24](https://github.com/maoka36/game/tree/db5df24a39f7a21e641b67ebbbe6833cb1b93106)，发布 [cf41879](https://github.com/maoka36/game/commit/cf418793c90bdbed80d60e7f5eabc25568f6954e)。59 项单测通过。解压包已通过 17 条浏览器路线，305 个截图点的现金与流水一致。另有 1280×800 桌面键盘测试。

管理归 codex/p00-handoff，游戏归 codex/v01-integration。主线、外部协作者分支和用户原工作区分开。下次从三张任务单的提交开始查增量。上次已经合入 Gemini 的 L13–16 选定内容和 Claude 的表情贴图，避免重复接入。上轮 [9ab0700 版历史](v01/HANDOFF.md) 保留作回退。

## P00 历史交接

> **本轮 C01 已完成**　[固定版本和入口](v01/C01.md)。C02 正在复核 24d58a8，C03 在隔离副本验第六、七轮。第一次独立检查有邻怪卷入，后续核实按刷新点计时。集成分支计划用 codex/v01-integration。下方保留出单时点。

**先看[任务与完整启动词](TASK_BOARD.md)。** 本分支 `codex/p00-handoff` 存放接续档案。用户报 19% 后已完成 Gemini 上轮交接和独立包启动检查。当时计划做 C01 与 C02，优先固定验收 24d58a8，不把后续 L 系列开发掺进来。[上轮报告](https://github.com/maoka36/game/blob/24d58a8de96c93366249ab941bce0687c528e125/docs/collab/gemini/world/CONTINUITY_PROGRESS.md) · [独立试玩包](https://github.com/maoka36/game/blob/24d58a8de96c93366249ab941bce0687c528e125/docs/collab/gemini/world/world-continuity-preview.zip) · [新任务](https://github.com/maoka36/game/blob/1bb2a2db0cbc1278978dc884b80ed8d5d9b23859/docs/collab/p00/GEMINI.md)

## Grok 独立研究

已在 `grok/forge-balance` 发布 [X01–X06](https://github.com/maoka36/game/blob/bb5b752244cbd1d4407e28f408f0df6125016cb1/docs/collab/grok/round1/README.md)，提交 `bb5b752244cbd1d4407e28f408f0df6125016cb1`。主创自行配置权限。启动词见任务板。交付后单独检查基线、quick、full 的命令结果、可复算数据和反例，先审再决定 C08 采用哪些变化。不要整分支并入游戏。

## 交接顺序

1. 第七轮进度快照 49f8118 已有两室正式底图与格雷文、梅芙首帧。剩余动作、陈设特写和最终整圈复测以 A07 最终交付为准。Gemini cb41ffb 已提交 L01–08 的显示、巡逻与回访代码。以上均未由 Codex 完整验收。 [A08](https://github.com/maoka36/game/blob/d6d0f02000f0e9fabeb1d421aaf9bb8f3e516850/docs/collab/p00/CLAUDE_A08.md) 已排队，任务版本 `d6d0f02000f0e9fabeb1d421aaf9bb8f3e516850`。先在 `claude/p00-guild-halls` 完成 A07。A08 分支 `claude/a08-market-street` 从过程快照出单，Claude 开工前仅在新分支包含 A07 最终 SHA。分别保留两轮验收基线。启动词见任务板。
2. Gemini 上轮最终交付 `24d58a8de96c93366249ab941bce0687c528e125`（报告受测代码 `0cdfac7`）。已合入新任务分支 `gemini/p00-city-life` 的 `1bb2a2db0cbc1278978dc884b80ed8d5d9b23859`。L01–16 已在进行。新分支相对交付版只增任务单和共用表。启动词见任务板。
3. Codex 从 [C01](ROADMAP.md) 核对远端、工作区、各自最终 SHA 和运行入口。先看 [问题表](KNOWN_ISSUES.md)，可用时在隔离副本建立验收基线。若一组未交，先做独立模块。没有收到交付时不评价通过或退回。C02 与 C03 分开报告，C04 清理与 C05 整合分支尚未开始。

## 下次验收的定位点

- Gemini 上轮从最终交付的 `docs/collab/gemini/world/index.html` 启动，在仓库根目录用 Vite 服务。读同一 SHA 的启动说明、交付记录和 `docs/collab/GEMINI_WORLD_CONTINUITY.md`。使用独立浏览器数据目录，按说明跑独立检查与 `tests/run-continuity-all.mjs`，记录命令、退出码、版本、触摸或注入方式。L 系列是后续单独验收对象。
- Claude 第六轮从 `docs/collab/claude/royal/play/index.html` 起步，参考同目录 `check.mjs`、`test.cjs` 和上级 README。第七轮看 `docs/collab/claude/halls/` 的新入口、`rooms.json` 和录屏。分别记录可走范围和未接入的功能。
- 验收固定 SHA，避免开发中途推送改变结果。小游戏主工程的 build 不能证明独立王都样片可玩。运行环境不可用时保留未测标记。

每次暂停前把当前分支、受测版本、最后通过的小项、证据、未通过项和下一步更新到此。不要在档案分支直接做整合。 [进度](PROJECT_STATUS.md) · [调度规则](DECISIONS.md) · [两间屋子的共用点位](../collab/p00/ROOMS.md)
