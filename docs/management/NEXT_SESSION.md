# 下次从这里继续 · P00 → Codex C01

**先看[任务与完整启动词](TASK_BOARD.md)。** 本分支 `codex/p00-handoff` 存放接续档案。两个外部任务包已发布并逐文件回读，尚无启动或验收结论。31% 这一轮以并行准备为范围。用户下次报告额度并启动时再进入相应模块。

## 交接顺序

1. Claude 读取 `claude/p00-guild-halls` 的 [A07](https://github.com/maoka36/game/blob/claude/p00-guild-halls/docs/collab/p00/CLAUDE.md)，可立即工作。出单 `256d937e6759aa5dbe2fea3bbf37433cf2e7022f`。
2. Gemini 保持 `gemini/world-continuity` 上轮工作。正常收尾后取回 `gemini/p00-city-life` 的 [L01–16](https://github.com/maoka36/game/blob/gemini/p00-city-life/docs/collab/p00/GEMINI.md)。出单 `964b20ddc838b7b96f2b549f3a9d8257e0825b55`。新单出得早，上轮还在提交，开工前要确认最终上轮 SHA 已被新任务分支包含。不要以出单基线替代最终交付，勿给上轮追加任务。
3. Codex 根据当时的额度从 [C01](ROADMAP.md) 核对远端、工作区、各自最终 SHA 和运行入口。先看 [问题表](KNOWN_ISSUES.md)，可用时在隔离副本建立验收基线。若一组未交，先做独立模块。没有收到交付时不评价通过或退回。C02 与 C03 分开报告，C04 清理与 C05 整合分支尚未开始。

## 下次验收的定位点

- Gemini 上轮从最终交付的 `docs/collab/gemini/world/index.html` 启动，在仓库根目录用 Vite 服务。读同一 SHA 的启动说明、交付记录和 `docs/collab/GEMINI_WORLD_CONTINUITY.md`。使用独立浏览器数据目录，按说明跑独立检查与 `tests/run-continuity-all.mjs`，记录命令、退出码、版本、触摸或注入方式。L 系列是后续单独验收对象。
- Claude 第六轮从 `docs/collab/claude/royal/play/index.html` 起步，参考同目录 `check.mjs`、`test.cjs` 和上级 README。第七轮看 `docs/collab/claude/halls/` 的新入口、`rooms.json` 和录屏。分别记录可走范围和未接入的功能。
- 验收固定 SHA，避免开发中途推送改变结果。小游戏主工程的 build 不能证明独立王都样片可玩。运行环境不可用时保留未测标记。

每次暂停前把当前分支、受测版本、最后通过的小项、证据、未通过项和下一步更新到此。不要在档案分支直接做整合。 [进度](PROJECT_STATUS.md) · [调度规则](DECISIONS.md) · [两间屋子的共用点位](../collab/p00/ROOMS.md)
