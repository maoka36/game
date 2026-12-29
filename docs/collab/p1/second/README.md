# 第一章后半 · 街灯的第一份委托

共同代码基线 `1559239b12e9fd2192cb0fe2b238d2d81cb45ee8`，来自 codex/p1-next-play，含 Claude 7c9956e、Gemini becd6f1、集市修正 b86f9b0。各分支已从此处建立，直接在分配分支开发，不必等待彼此，不要从 main 或上轮分支重建。

| 负责人 | 分支 | 任务入口 |
|---|---|---|
| Claude | claude/p1-second-scenes | docs/collab/p1/second/claude/START.md |
| Gemini | gemini/p1-second-forge | docs/collab/p1/second/gemini/START.md |
| Grok | grok/p1-second-check | docs/collab/p1/second/grok/START.md |
| Codex | codex/p1-next-play | 主线衔接、存档与集成验收 |

上表入口在对应分支。先按 AGENTS.md 读摘要，历史草案与本轮冲突时按本轮交付。一次只推进一个可验证的小步骤，每步在自己目录的 PROGRESS.md 写改动、命令、结果和未测项，提交并推送自己的分支。最终回报仓库可查的 SHA、启动方式、截图或复现路径、剩余风险。不要改 main、覆盖他人提交或上传 node_modules、整包 dist、个人存档。共用创意和交接档案由 Codex 汇总，工作中有新提案写入自己的记录。

## 连玩版当前走到哪里

仓库根目录安装依赖用 npm ci。运行 `node capital/next-blade/build.mjs --play` 后，通过本地静态服务器打开 dist/next-play/index.html。存档键 forge_next_play_v1。省略 --play 是 Claude 旧的分段审阅页，内存数据不代表玩家进度。npm run build 的 dist/capital 是原入口，存档键 forge_world_v01。三者务必区分。验收只用独立测试环境。

七号铺新掌柜为布兰新造双手重剑，收 15 金。空订单钩让玩家意识到明天没有生意。申请金狮批单被拒，路过喷泉遇诺拉，经绿灯侧门到街灯公会。梅芙只信一次，承诺给一把剑的料，哈克验过才请入会。当前连玩版在推料后停止，尚未发料或结算。不要恢复旧运钢单、担保、重铸刻痕、无后果选项，不扩地图。

本轮希望玩家能回答四个问题。谁出料？为什么这次用单手剑？不合格能怎么改？剑最后交给了谁？目标顺序为接试单、回铺听芬恩点拨、亲手新造、哈克验收、艾琳巡逻试用、梅芙兑现邀请。章末落在艾琳用得满意，铺里有了下一张订单的盼头。入会权益、后续订单奖励、最终定价仍待主创确认。

## 数值与交接边界

- 核对 docs/collab/gemini/world/src 下的 forge-data.js、forge-rules.js、patrol-supply.js 和 forge-tx.js。订单 ORDER_SLIPS.smallGuildBatch，ID order-small-guild-01。哈克是验收人，艾琳是使用者。剧情称街灯公会，数据旧称铁炉互助会。显示文案由 Codex 协调，不改存档 ID。
- 第二炉为单手巡防剑，验收重量 9–15，钢至少 1，合金按现有规则折算。艾琳舒适区 11–15 与交货区间有区别。首轮演示按现行客料 8 铁 2 钢，木柄优先。基线客料木柄净工钱 24 金、皮柄 14 金，自料木柄合格示例 108 金。核对实算，不硬编码结果，不承诺尚未实现的属性。重心、暴击、盔甲不进入本段教学。
- Codex 独占 capital/next-blade 下现有入口、主线脚本、主存档迁移、镜头触发与打包。Claude 在新子目录写独立演出模块。Gemini 写可调用的教学与试单逻辑。Grok 只交独立核算。不得靠硬写剧情完成标志或造收据来演示连玩成功。
- 交接时共享事实字段为 orderId、itemId、grip、weight、handle、paidGold、receiptNo；提供方只传已存在的值，不用假值补齐。验剑与收款分别看真实判定、成功收据。镜头可跳过，跳过和重看不加钱、不发料、不消耗物品。各模块先用独立测试入口跑，正式连线和跨模块冲突由 Codex 处理。
