# P00 · 并行任务与启动词

[接续指南](NEXT_SESSION.md) · [进度](PROJECT_STATUS.md) · [模块表](ROADMAP.md) · [两室约定](../collab/p00/ROOMS.md)

| 负责人 | 范围 | 状态 | 出单版本 |
|---|---|---|---|
| Claude | A07.01–12，两座公会室内、过门、人物动作、陈设 | 可立即独立开始，尚无执行回执 | [256d937](https://github.com/maoka36/game/blob/256d937e6759aa5dbe2fea3bbf37433cf2e7022f/docs/collab/p00/CLAUDE.md) |
| Gemini | 上轮 C01–C16，王都与存档 | 主创确认仍在进行，沿用原单 | [原分支](https://github.com/maoka36/game/tree/gemini/world-continuity) |
| Gemini | 下轮 L01–16，玩家的剑在巡防队手里 | 排队，上一轮收尾推送后再开始 | [964b20d](https://github.com/maoka36/game/blob/964b20ddc838b7b96f2b549f3a9d8257e0825b55/docs/collab/p00/GEMINI.md) |
| Codex | P00 任务发布与接续档案 | 已发布两份任务并读回核对，下一段从 C01 接续 | 本分支 |

发布到 GitHub 只表示外部工作区可读，不代表模型自动收到消息、开始执行或验收通过。两位协作者使用各自的云端会话。发出后核对回报的工作分支。

## Claude · 现在发

> 请在 maoka36/game 的 claude/p00-guild-halls 分支工作并推回该分支。先读 docs/collab/p00/CLAUDE.md 和同目录 ROOMS.md，按第七轮 A07.01–12 连续完成。继承第六轮精细像素王都，优先做两座能自由进出的公会和自然过门，再做人物表演与陈设变化。具体美术你发挥。分批提交，交可玩入口、连帧、点位数据、测试结果和最终 SHA。无需等待 Gemini。

## Gemini · 可以先排队，上轮完成后执行

> 继续完成手里的 gemini/world-continuity，不要提前切分支。上轮推送并记下最终 SHA 后，在 maoka36/game 取回 gemini/p00-city-life，读 docs/collab/p00/GEMINI.md 和同目录 ROOMS.md。按照接续步骤把上轮最终成果带入新分支，确认包含该 SHA 后开始 L01–L16。做出交剑后在街上遇见艾琳、在后屋查到同一件作品的真实回访。只在新分支交下轮成果，分批提交并推送，给试玩路径、测试结果和最终 SHA，无需等待 Claude。

## 交回时核实

- 各自保存受测 SHA、最终远端 SHA、入口、可复现步骤、实际环境、未测项和边界。提交报告与代码分开时都要记下。
- Gemini 拿最新上轮交付与新任务分支比祖先关系。Claude 用第六轮样片作对照。共用文档只有一份约定，两个工作分支不互相合并。
- Gemini 侧核对一把剑的买家、持用人、订单、收据、物品和账本。Claude 侧核对两室各自进出、前景遮挡、慢走转身、实际尺寸及两组替换件。Codex 后续用一致场景做端到端验收。
