# 无名铁匠 · 七号铺接续

[当前版本](PROJECT_STATUS.md) · [程序定位](program/README.md) · [第二炉任务](p1-second/README.md)

**当前从 [8119c38](https://github.com/maoka36/game/tree/8119c3897b2d5d5761b033a851a3e10a08edbb23) 继续。** `codex/p1-chapter` 已实现[试玩路线](ROADMAP.md)中的同档双炉和第一章收尾。main 仍为 `401cdfa`。旧排期仅供查阅。

1. 运行 `npm run build:story`，打开 `dist/next-play/index.html`。首单、金狮、诺拉带路、梅芙供料、回铺再造、哈克签收、艾琳试剑、请柬和自由逛城使用同一个存档。手记能查收据，柜台可重看。内部版单独存档，沿用 28 句 Breeze 试音，录音和含声产物不入库。
2. 实测脚本 [chapter.py](https://github.com/maoka36/game/blob/8119c38/capital/tests/chapter.py)。桌面 Chromium 模拟 320×568 木柄净收 24 金，签收写盘失败后保留成剑，重试成功。390×844 皮缠柄净收 14 金。刷新与重看没有重复结算。844×390 分段核查河岸读档、退料、签收、章末和手记。五页构建、内部版构建、21 组 171 项测试通过。
3. 已接 Claude `claude/p1-second-scenes` 至 `756d925`，最后一批演出按段回归。下次先比对后续增量，关注艾琳举盾拔剑的手臂和剑鞘，现版近景临时组合现有素材。保留实际成品绑定与签收写盘顺序。请柬还没有授予会籍。
4. 请新玩家不听讲解走一遍。重点观察初次落锤、金狮动机、沿河过拱门、能否理解重量和净工钱。待手机真机核验触控、续档、音量和切后台。试音需复听布兰、芬恩、莱恩和艾拉，先保留芬恩 B 的自然语气方向。无需等待额度刷新。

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
