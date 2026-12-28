# 无名铁匠 · 下次从这里开始

**[P01 三张新任务单与接续进度](P01.md)**

**[当前工作、版本、恢复与下一步](v01/HANDOFF.md)**　·　[验收与证据](v01/REVIEW.md)　·　[可玩包](https://github.com/maoka36/game/blob/0fd0a2ace28295a6819444343bb4d97ab1853bf3/releases/forge-v01-9ab0700.zip)

**[最近两批交付和下一步](v01/INCOMING.md)**　·　[两笔生意与六张订单](v01/ECONOMY.md)

V0.1 修订包已推送。源码 9ab0700，发布 0fd0a2a，集成只在 codex/v01-integration。50 项单测、15 条浏览器复测和 277 份账目快照通过。先比对实际远端和已检查的 Gemini d088f5e、Claude 3d7b762、Grok 017aa6e。新到的巡哨与表情还未接进修订包，注意手记文件冲突和街区坐标。下方仅留历史，不重复发布任务。

## P00 历史交接

> **本轮 C01 已完成**　[固定版本和入口](v01/C01.md)。C02 正在复核 24d58a8，C03 在隔离副本验第六、七轮。第一次独立检查有邻怪卷入，后续核实按刷新点计时。集成分支计划用 codex/v01-integration。下方保留出单时点。

**先看[任务与完整启动词](TASK_BOARD.md)。** 本分支 `codex/p00-handoff` 存放接续档案。用户报 19% 后已完成 Gemini 上轮交接和独立包启动检查。下次按用户额度做 C01 与 C02，优先固定验收 24d58a8，不把后续 L 系列开发掺进来。[上轮报告](https://github.com/maoka36/game/blob/24d58a8de96c93366249ab941bce0687c528e125/docs/collab/gemini/world/CONTINUITY_PROGRESS.md) · [独立试玩包](https://github.com/maoka36/game/blob/24d58a8de96c93366249ab941bce0687c528e125/docs/collab/gemini/world/world-continuity-preview.zip) · [新任务](https://github.com/maoka36/game/blob/1bb2a2db0cbc1278978dc884b80ed8d5d9b23859/docs/collab/p00/GEMINI.md)

## Grok 独立研究

已在 `grok/forge-balance` 发布 [X01–X06](https://github.com/maoka36/game/blob/bb5b752244cbd1d4407e28f408f0df6125016cb1/docs/collab/grok/round1/README.md)，提交 `bb5b752244cbd1d4407e28f408f0df6125016cb1`。主创自行配置权限。启动词见任务板。交付后单独检查基线、quick、full 的命令结果、可复算数据和反例，先审再决定 C08 采用哪些变化。不要整分支并入游戏。

## 交接顺序

1. 第七轮进度快照 49f8118 已有两室正式底图与格雷文、梅芙首帧。剩余动作、陈设特写和最终整圈复测以 A07 最终交付为准。Gemini cb41ffb 已提交 L01–08 的显示、巡逻与回访代码。以上均未由 Codex 完整验收。 [A08](https://github.com/maoka36/game/blob/d6d0f02000f0e9fabeb1d421aaf9bb8f3e516850/docs/collab/p00/CLAUDE_A08.md) 已排队，任务版本 `d6d0f02000f0e9fabeb1d421aaf9bb8f3e516850`。先在 `claude/p00-guild-halls` 完成 A07。A08 分支 `claude/a08-market-street` 从过程快照出单，Claude 开工前仅在新分支包含 A07 最终 SHA。分别保留两轮验收基线。启动词见任务板。
2. Gemini 上轮最终交付 `24d58a8de96c93366249ab941bce0687c528e125`（报告受测代码 `0cdfac7`）。已合入新任务分支 `gemini/p00-city-life` 的 `1bb2a2db0cbc1278978dc884b80ed8d5d9b23859`。L01–16 已在进行。新分支相对交付版只增任务单和共用表。启动词见任务板。
3. Codex 根据当时的额度从 [C01](ROADMAP.md) 核对远端、工作区、各自最终 SHA 和运行入口。先看 [问题表](KNOWN_ISSUES.md)，可用时在隔离副本建立验收基线。若一组未交，先做独立模块。没有收到交付时不评价通过或退回。C02 与 C03 分开报告，C04 清理与 C05 整合分支尚未开始。

## 下次验收的定位点

- Gemini 上轮从最终交付的 `docs/collab/gemini/world/index.html` 启动，在仓库根目录用 Vite 服务。读同一 SHA 的启动说明、交付记录和 `docs/collab/GEMINI_WORLD_CONTINUITY.md`。使用独立浏览器数据目录，按说明跑独立检查与 `tests/run-continuity-all.mjs`，记录命令、退出码、版本、触摸或注入方式。L 系列是后续单独验收对象。
- Claude 第六轮从 `docs/collab/claude/royal/play/index.html` 起步，参考同目录 `check.mjs`、`test.cjs` 和上级 README。第七轮看 `docs/collab/claude/halls/` 的新入口、`rooms.json` 和录屏。分别记录可走范围和未接入的功能。
- 验收固定 SHA，避免开发中途推送改变结果。小游戏主工程的 build 不能证明独立王都样片可玩。运行环境不可用时保留未测标记。

每次暂停前把当前分支、受测版本、最后通过的小项、证据、未通过项和下一步更新到此。不要在档案分支直接做整合。 [进度](PROJECT_STATUS.md) · [调度规则](DECISIONS.md) · [两间屋子的共用点位](../collab/p00/ROOMS.md)
