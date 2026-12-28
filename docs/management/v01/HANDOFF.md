# 无名铁匠 V0.1 · 新一轮从这里开始

[下载可玩包](https://github.com/maoka36/game/blob/ac9d61a7752b113b8a1054a2bec4d855ad2399c4/releases/forge-v01-2e4bfc8.zip) · [游戏入口和路线](https://github.com/maoka36/game/tree/codex/v01-integration) · [剧情评议稿](https://github.com/maoka36/game/blob/ac9d61a7752b113b8a1054a2bec4d855ad2399c4/docs/剧情档案.md) · [复验依据](REVIEW.md)

**当前进度**　C01–C15 的首个可玩版本已打包。源码 `2e4bfc84e66a7d0b33500c54eba8221695b7817a`，包与文档 `ac9d61a7752b113b8a1054a2bec4d855ad2399c4`。游戏在 codex/v01-integration，管理在 codex/p00-handoff。请勿从本管理分支的游戏文件启动试玩。未合 main，未推到三位协作者分支。

## 下次启动

1. 先读本页和集成分支 AGENTS.md、docs/IDEA.md 的本轮摘要、AI_AGENT_HANDOFF.md、docs/玩法设计.md、capital/README.md。讨论剧情再看 docs/剧情档案.md。用户称 Cloud 时指 Claude。中文简述可玩的变化。按当前可用额度逐段提交，断点记录到本页。额度不能从 Git 推断。
2. 检查工作区是否有未提交的内容。保留原工作树。从最新集成分支另开工作树继续。不要用旧图的试玩包代替集成验收。
3. 以本页提交号为下限读取协作者的实际增量。优先检查 Gemini L13–16 是否有新提交。若未更新，直接从下面第 2 项继续。无需重跑整个历史验收。
4. 每次改变交互都验证一条到交件为止的路线。影响存档或账目时再跑异常档、两种先后顺序和同行。推送前列清版本、结果、未过项与恢复办法。

```sh
git status -sb
git fetch origin
git ls-remote --heads origin codex/v01-integration codex/p00-handoff gemini/p00-city-life claude/a08-market-street grok/forge-balance
git log --oneline e376475..origin/gemini/p00-city-life
git diff --stat a549e3e origin/claude/a08-market-street
git diff --stat 017aa6e origin/grok/forge-balance
```

## 后续模块建议

| 先后 | 工作和完成条件 |
|---|---|
| 1 | Gemini L13–16 独立验收，确认其新鲜存档的两条路线、回访梅芙和格雷文、证据编号、图层和账目。若没有新推送，只登记状态。Codex 的实测不代签 Gemini 尚未交回的项目。 |
| 2 | 玩家找路与手感。让新玩家尝试从铺门找到后屋，记录首次迷路处、是否能回城、是否理解如何改料。真机重点看门槛松手、横屏卡片、输入法和系统切后台。 |
| 3 | 锻造的经营选择。以本版 84 金料值、98 或 108 金实收、纯铁寄售 69 金为样本，复核采购、修理、试错和每日现金流。Grok 的旧配比应基于 2e4bfc8 再算。先列反例再提具体调价，未得到主创反馈前保留现有价格。 |
| 4 | 城外视觉。统一北门外草坡、路牌、怪物和玩家的像素尺度。继续沿用连续步行，先做北门到岔路，把现有碰撞、战斗和掉落作为验收基准。 |
| 5 | 主创审阅剧情草案后再定轴销与剑单的先后、铜壶酒馆名称、首章尾声的平静期。建议暂缓护甲首页、恋爱婚约和全地图铺量。 |

## 这一版能玩什么

- **五个室内连着同一条街。** 自家铁匠铺、金狮大厅、街灯后屋、面包房前店、铜壶酒馆。可先入公会受挫，听诺拉指路，也能先找小灯、暂缓后再回来。面包房的前门和后门在同一条路的不同位置。
- **一把剑改变几个地方。** 接巡防单，配料、锻打、纠偏、中途刷新、压印、上架、交剑。交付由订单、物品、流水、买方与使用者共同核对。后屋挂签和广场巡哨可任意顺序回访。面包师傅和酒馆掌柜会提起这件事。面包只体现为对白，没有额外奖励。
- **未达标作品另有去向。** 白羽单要求精钢。十份轻铁也可成形，能佩戴或寄售。三段工艺仍影响成形。没有把高稀有材料、护甲和后期预设直接铺满首屏。
- **北门可出城。** 布兰修剑后可邀同行。世界锚点和像素街面分开，读档不把商业街的位置截断到野外。城外主角与北门前景已接，地形、敌人和部分据点仍是旧原型。东门没有开放。
- **存档归属。** 本版浏览器键为 forge_world_v01。旧地图 gemini_world_v1 与根原型 forge-squad-v1 均独立。损坏或未来版本先临时游玩，不覆盖坏档。不同浏览器或站点不互通，尚未进行旧版自动迁移。

## 固定输入和恢复点

| 分支 | 已核对内容 |
|---|---|
| gemini/world-continuity · 24d58a8 | C16 验收。原始结果、补跑和旧图连续性失败过程保留。 |
| gemini/p00-city-life · e376475 | L01–12 三批检查通过，集成基线。未收到 L13–16 后续 SHA。 |
| claude/p00-guild-halls · aca6bde | A06、A07 独立重建和样片测试。集成只取可运行部分。 |
| claude/a08-market-street · a549e3e | c369745 的正式街面、店铺和艾琳动作已接入。收尾提交补充测试与证据。没有把样片巡逻、临时存档和调试参数搬进游戏。 |
| grok/forge-balance · 017aa6e | quick 和 full 在旧基线复现。Codex 单独修正中间舍入，原阈值不变。 |
| codex/v01-integration · 6160efc | 商业街前的北门、布兰与实际回访版本，若要比较可另建隔离工作树。不能让更早版本写入市场的新存档。 |
| main · aca926a | 原有线上主分支未修改。历史清理仅在集成分支，见 docs/ARCHIVE.md。 |

## 构建与交付边界

按照 [集成复验](https://github.com/maoka36/game/blob/codex/v01-integration/capital/README.md) 运行。在项目根先 npm ci、npm test，最后 python3 capital/package.py。根 npm run build 是老原型，会清理 dist。开发页和静态服务都要进 /capital/。管理证据见 [构建](evidence/build.txt)、[路线记录](evidence/routes.json)、[配方复算](evidence/recipe-delta.json)。上一轮回归用 Linux 无头 Chromium 与 CDP 触控，未覆盖真机、B 站容器和真实留存。商业街的演示帧率只说明作者样片在本环境的表现。

| 产物 | 大小 | SHA-256 |
|---|---:|---|
| ZIP | 4,585,007 字节 | 81f530b3b222152e083ca8717462c83c544b1f580a7cfb4108e202d464d42901 |
| index.html | 6,453,968 字节 | 9602a43380ea064a09bbe21379c86253c58765cb4ba2382ee1ae87c6a1ccb898 |

## 最后一次接续检查

[测试代码 def548a](https://github.com/maoka36/game/tree/def548a8bffd912b6e1576d1911992a78bc61e0a/capital/tests) 已推送。此提交只补测试和复验说明，未修改包体。干净环境 47 项单测、13 条运行路线、三种尺寸的纯触控交付、独立商业街测试与集成包短路段采样见 [验收记录](REVIEW.md)。下一次可以从协作者增量、真实玩家反馈或经营选择继续，避免重新整合相同素材。
