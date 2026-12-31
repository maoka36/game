# 第一章第二炉 · 并行开发

**七号铺到北境**　[游戏源码 781f487](https://github.com/maoka36/game/tree/781f487a526800f0c13eef66dac0e97e1a7cdd18) · [北境路线和验证范围](https://github.com/maoka36/game/blob/781f487a526800f0c13eef66dac0e97e1a7cdd18/docs/北境连玩.md) · [构建与回归](https://github.com/maoka36/game/blob/781f487a526800f0c13eef66dac0e97e1a7cdd18/README.md)。分支 `codex/p1-chapter`，主入口 `dist/next-play/index.html`。保留 main 的城内发布版。Claude 4ea8803 已验并取运行依赖。之前的第二炉拆分单已结束。

**此前查收**　[Gemini 修正、Grok 复算与玩家单文件](review/README.md)。验收分支 codex/p1-second-review 已到 d0f0abf，Claude 随后推送了 F 进度 `44c9740`。接票和芬恩示范已分段试跑，仍需补头像并完成整路复核。见[接续步骤](../NEXT_SESSION.md)。

**上轮已验**　[城内版四条路线和小屏修正](check/README.md)。集成分支更新至 8c854b3。下列三份任务的原基线仍是 1559239，合并时保留两次柜台修正。

三份任务共同代码基线 1559239。Codex 保留连玩入口、主线和存档，上轮 becd6f1 已核验，随后对接交易和镜头。先确认接单不受旧担保链和库存阻塞，验剑失败能返工，收款成功才播签收。最后连走梅芙、芬恩、哈克和艾琳，核对刷新、跳过、重播与存档。待主创确认后续会籍、奖励和发布。

## Claude · 梅芙递料、芬恩教学演出、哈克验剑、艾琳试用与章末动画

[最新执行单及分镜编号对照](CLAUDE.md) · [原任务书 0a017bb](https://github.com/maoka36/game/blob/claude/p1-second-scenes/docs/collab/p1/second/claude/START.md)

> 在 maoka36/game 继续已有分支 claude/p1-second-scenes。保留在途工作。运行 `git fetch origin codex/p00-handoff`，再用 `git show FETCH_HEAD:docs/management/p1-second/CLAUDE.md` 阅读执行单。对照本分支 docs/collab/p1/second/claude/START.md。按本轮编号先交 F，接梅芙桌上现有的票，让玩家走回铺，在铁砧边看芬恩举盾示范单手用剑。推送可玩短样和竖屏录像后继续 G 哈克验剑、H 艾琳试用与第一章收尾。保留精细像素风格，表演与构图由你导演。分段回报 SHA、独立预览、三尺寸证据及未测项。主线、交易、锻造界面、录音由 Codex 协调整合，不动 main。

## 已验收的历史派单

以下两份保留作追溯。Gemini 和 Grok 本轮已验，详见[验收记录](review/README.md)，无需重派。

### Gemini · 连玩试单供料、第二炉教学与交付防重

[任务书 2fba3c7](https://github.com/maoka36/game/blob/gemini/p1-second-forge/docs/collab/p1/second/gemini/START.md)

> 在 maoka36/game 切到已有分支 gemini/p1-second-forge，读取 docs/collab/p1/second/gemini/START.md 和同级上层 README.md，按任务书直接开发。先复现供料冲突并交接口和测试，再做手机教学与交易实走。保留普通模式规则。 分段提交并推送本分支，回报 SHA、验证证据和未测项。不要改 main。

### Grok · 供料资格、重量边界、工钱与新手误操作

[任务书 bcdea33](https://github.com/maoka36/game/blob/grok/p1-second-check/docs/collab/p1/second/grok/START.md)

> 在 maoka36/game 切到已有分支 grok/p1-second-check，读取 docs/collab/p1/second/grok/START.md 和同级上层 README.md，按任务书直接开发。仅做定向复算，先交接单和净收入结论。提供可复跑脚本，不改游戏，不做大规模扫描。 分段提交并推送本分支，回报 SHA、验证证据和未测项。不要改 main。
