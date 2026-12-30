# 七号铺 · P01 四组并行启动词

[当前状态](PROJECT_STATUS.md) · [接续步骤](NEXT_SESSION.md)。以下内容保留原版本语境，状态以对应验收提交为准。

## 历史记录

**本轮优先**　[第一章退单与四工序试玩 fde67bc](p1-slip/README.md) · [Gemini 和 Grok 新任务](p1-slip/START.md)。让剧情带路，手记只显示亲历线索。仅在独立分支，main 仍为 401cdfa。实机体验、配音与缺料救济待验。下方为此前记录。

**[P1 城内试玩方案](p1-forge/P1.md)** · [Grok 验收及复验脚本](p1-forge/README.md) · [Claude 新工序启动词](https://github.com/maoka36/game/blob/c65ccf85d212914ce24707fc4aea9fb5560d03a1/docs/collab/p01/forge-lab/START.md)

Grok 已到 fdb87f1，部分通过，待补证据。下方原始发单基线只用于追溯。主创先与 Claude 讨论新增工序，保留既有敲打。Codex 负责竖屏、第一章剧情引导和整合。

[当前可玩基线 bc02009](https://github.com/maoka36/game/tree/bc02009dd17f7b984e69f16e1b42f63d1f5099e5) · [艾琳素材 f211ceb](https://github.com/maoka36/game/tree/f211ceba992fadcd75e5e093df2395648ba798fc/docs/collab/claude/eileen)

这次续发保留原来的任务号。发单时 Grok、Gemini 的分支在初次发单位置。Claude 在 A08 交了艾琳造型和 11 张表情，已同步到 A09。A09 其余动作未见交付。DeepSeek 首次发单。以下是各分支发单基准，以下启动词保留首次发单时的分工。本地未推送的工作要由各自会话确认。

| 负责人 | 分支与任务单 | 首批交付 | 独占输出目录 |
|---|---|---|---|
| Grok | [grok/p01-economy · 36 项](https://github.com/maoka36/game/blob/582805ac9c3da7ddbb600edb4dab3fc22754094b/docs/collab/p01/GROK.md) | 首两炉可达性、定价反例和模拟入口 | docs/collab/grok/round2/ |
| Gemini | [gemini/p01-shop-life · 16 项](https://github.com/maoka36/game/blob/36a1ccfee9682949b5c925fcc5e0c7f7aa6dabd8/docs/collab/p01/GEMINI.md) | 主动收铺和次日状态 | docs/collab/gemini/p01-shop-life/ |
| Claude | [claude/a09-expressions · 12 项](https://github.com/maoka36/game/blob/e518119b742468eb0e5cfd8fa47af8ebf0a0370a/docs/collab/p01/CLAUDE.md) | 掌柜与布兰试演、艾琳走停转身 | docs/collab/claude/a09/ |
| DeepSeek | [deepseek/p01-checks · 12 项](https://github.com/maoka36/game/blob/6a45b82f7582d2749ac169835a7b7e421c8f71cc/docs/collab/p01/DEEPSEEK.md) | 三条试玩路线的收支核对 | docs/collab/deepseek/p01-checks/ |

## 分别复制给对应会话

### Grok

```text
进入 maoka36/game 的 grok/p01-economy 分支，读 docs/collab/p01/GROK.md。先查本地未推成果、远端增量和 PROGRESS.md，有进度就续做，已通过的不要重做。你在 Cursor 负责调度 36 项，先跑基线和 quick，再按可用名额并行开 A–H 子代理，I 独立复核。优先 A、B、C、F，先给前两炉的可达路径、亏料与反复退款的最小反例，再做长期模拟。DeepSeek 单独做固定小算例，不用等它。只写 docs/collab/grok/round2/。保持任务单原基线，和 bc02009 的运行差异另列。每组留断点，分批推回本分支，回报 SHA、复验命令、已过与剩余项。不要改 main 和游戏参数。
```

### Gemini

```text
进入 maoka36/game 的 gemini/p01-shop-life 分支，读 docs/collab/p01/GEMINI.md。先查现有分支和未推成果，沿断点继续 16 项。第一批先交玩家主动收铺、次日开店与三日可复现场景，跨天不丢订金、半成品、手记和承诺。再做六件街坊小事、角色反应、迁移与重复结算测试、独立触屏样片。Codex 已在 bc02009 接入旧轮回访、表情、书签和触控修复，避免重复整合。只新增 docs/collab/gemini/p01-shop-life/，不要改正式存档、界面或账目。每四项推回本分支，交 SHA、重跑命令、断点和缺项。
```

### Claude

```text
进入 maoka36/game 的 claude/a09-expressions 分支，保留本地未推成果，同步到包含 e518119 的版本，读 docs/collab/p01/CLAUDE.md 和 docs/collab/claude/eileen/README.md。先核对已完成项，继续 A09。A08 的二号短发、四视图、站姿和 11 张表情都已带进来，不重选脸、不重画已交的静态图。先给掌柜、布兰的自然表情前后对照，以及艾琳走停转身试演。继续扶剑、佩剑锚点、披风和盾牌遮挡、初次认出炉印与回访动作。其他人物后面会逐个修整，具体审美跟我沟通。只新增 docs/collab/claude/a09/，每四项推回本分支，交 SHA、实际尺寸样片、复验命令和待确认项。正式接入由 Codex 负责。
```

### DeepSeek

```text
进入 maoka36/game 的 deepseek/p01-checks 分支，读 docs/collab/p01/DEEPSEEK.md 和同目录 reference 两份 JSON。你负责 12 项独立小算例。先按三条试玩路线逐笔对账，检查订金、退款、重领和尾款。再算六张订单、0 到 4 钢、两炉余料和缺口，最后交可测试的验收样例。用 Python 3 标准库独立复算，保留公式、输入与误差。Grok 另做大规模模拟，不用等它。只写 docs/collab/deepseek/p01-checks/，每四项推回本分支，给 SHA、CSV、复验命令与剩余编号。不要改游戏、调价或替其他人提交。
```

## Codex 验收

| 分支 | 只含发单或已知素材的起点 |
|---|---|
| grok/p01-economy | [582805a](https://github.com/maoka36/game/commit/582805ac9c3da7ddbb600edb4dab3fc22754094b) |
| gemini/p01-shop-life | [36a1ccf](https://github.com/maoka36/game/commit/36a1ccfee9682949b5c925fcc5e0c7f7aa6dabd8) |
| claude/a09-expressions | [e518119](https://github.com/maoka36/game/commit/e518119b742468eb0e5cfd8fa47af8ebf0a0370a) |
| deepseek/p01-checks | [6a45b82](https://github.com/maoka36/game/commit/6a45b82f7582d2749ac169835a7b7e421c8f71cc) |

先比任务输出目录，随后在独立工作树复跑。Grok 与 Gemini 仍保留各自发单快照，验收时再对照 bc02009。DeepSeek 的算例和 Grok 的模拟分开复核，出现差异先查握柄、订金、估值、库存和解锁条件。Gemini 先查跨天重复结算，Claude 先查每帧脚点和武器遮挡。每组记录可采用内容、缺项、命令和 SHA，正式合入由 Codex 负责。
