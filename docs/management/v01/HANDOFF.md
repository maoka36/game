# 无名铁匠 V0.1 · 新一轮从这里开始

[下载可玩包](https://github.com/maoka36/game/blob/0fd0a2ace28295a6819444343bb4d97ab1853bf3/releases/forge-v01-9ab0700.zip) · [游戏入口和路线](https://github.com/maoka36/game/tree/codex/v01-integration) · [剧情评议稿](https://github.com/maoka36/game/blob/ac9d61a7752b113b8a1054a2bec4d855ad2399c4/docs/剧情档案.md) · [复验依据](REVIEW.md)

**当前进度**　C01–C15 加首单修订已发布。源码 9ab0700f353209b3c75ddde767c9eaf93bd92a96，包与文档 0fd0a2ace28295a6819444343bb4d97ab1853bf3。游戏在 codex/v01-integration，管理在 codex/p00-handoff。未改 main、用户原工作树或协作者分支。初版留在 ac9d61a。修订版 50 项单测、15 条浏览器路线通过，详见[经营取舍](ECONOMY.md)与[两项后续交付](INCOMING.md)。尚未把后续交付接进修订包。

## 下次启动

1. 先读本页和集成分支 AGENTS.md、docs/IDEA.md 的本轮摘要、AI_AGENT_HANDOFF.md、docs/玩法设计.md、capital/README.md。讨论剧情再看 docs/剧情档案.md。用户称 Cloud 时指 Claude。中文简述可玩的变化。此处为旧版记录，现行排期见[第一章试玩路线](../ROADMAP.md)。
2. 检查工作区是否有未提交的内容。保留原工作树。从最新集成分支另开工作树继续。不要用旧图的试玩包代替集成验收。
3. 以本页提交号为下限读取协作者的实际增量。已取得 Gemini d088f5e 和 Claude 3d7b762，先看来件页，再做增量接入。无需重跑整个历史验收。
4. 每次改变交互都验证一条到交件为止的路线。影响存档或账目时再跑异常档、两种先后顺序和同行。推送前列清版本、结果、未过项与恢复办法。

```sh
git status -sb
git fetch origin
git ls-remote --heads origin codex/v01-integration codex/p00-handoff gemini/p00-city-life claude/a08-market-street grok/forge-balance
git log --oneline d088f5e..origin/gemini/p00-city-life
git diff --stat 3d7b762 origin/claude/a08-market-street
git diff --stat 017aa6e origin/grok/forge-balance
```

## 后续模块建议

| 先后 | 工作和完成条件 |
|---|---|
| 1 | 先接 Gemini 的回访顺序和横屏手记，保留集成版已发现材料筛选及实际街区坐标。再将 Claude 的表情事件接到实际游戏，排除样片控制按钮。两项分开提交和回归。 |
| 2 | 玩家找路与手感。让新玩家尝试从铺门找到后屋，记录首次迷路处、是否能回城、是否理解如何改料。真机重点看门槛松手、横屏卡片、输入法和系统切后台。 |
| 3 | 锻造的经营选择。以本版 84 金料值、98 或 108 金实收、纯铁寄售 69 金为样本，复核采购、修理、试错和每日现金流。Grok 的旧配比应基于 2e4bfc8 再算。先列反例再提具体调价，未得到主创反馈前保留现有价格。 |
| 4 | 城外视觉。统一北门外草坡、路牌、怪物和玩家的像素尺度。继续沿用连续步行，先做北门到岔路，把现有碰撞、战斗和掉落作为验收基准。 |
| 5 | 主创审阅剧情草案后再定轴销与剑单的先后和首章尾声的平静期。酒馆名由 Codex 负责，当前沿用铜壶酒馆。建议暂缓护甲首页、恋爱婚约和全地图铺量。 |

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
| gemini/p00-city-life · e376475 | L01–12 三批检查通过，集成基线。后续 d088f5e 单独核对。 |
| claude/p00-guild-halls · aca6bde | A06、A07 独立重建和样片测试。集成只取可运行部分。 |
| claude/a08-market-street · a549e3e | c369745 的正式街面、店铺和艾琳动作已接入。收尾提交补充测试与证据。没有把样片巡逻、临时存档和调试参数搬进游戏。 |
| grok/forge-balance · 017aa6e | quick 和 full 在旧基线复现。Codex 单独修正中间舍入，原阈值不变。 |
| codex/v01-integration · 6160efc | 商业街前的北门、布兰与实际回访版本，若要比较可另建隔离工作树。不能让更早版本写入市场的新存档。 |
| main · aca926a | 原有线上主分支未修改。历史清理仅在集成分支，见 docs/ARCHIVE.md。 |

## 构建与交付边界

按照 [集成复验](https://github.com/maoka36/game/blob/codex/v01-integration/capital/README.md) 运行。在项目根先 npm ci、npm test，最后 python3 capital/package.py。根 npm run build 是老原型，会清理 dist。开发页和静态服务都要进 /capital/。管理证据见 [构建](evidence/quote-build.txt)、[路线记录](evidence/quote-routes.json)、[配方复算](evidence/recipe-delta.json)。上一轮回归用 Linux 无头 Chromium 与 CDP 触控，未覆盖真机、B 站容器和真实留存。商业街的演示帧率只说明作者样片在本环境的表现。

| 产物 | 大小 | SHA-256 |
|---|---:|---|
| ZIP | 4,585,673 字节 | 7c6273100a4d964836abf45f3174c0957c084bab2ef26fd761ebcd6e8e9608d8 |
| index.html | 6,455,371 字节 | cc1eeabf315bd857d0662228a11f89bd3db7656cf1d6fc5d36928f070db84ff6 |

## 初版接续检查

[测试代码 def548a](https://github.com/maoka36/game/tree/def548a8bffd912b6e1576d1911992a78bc61e0a/capital/tests) 已推送。此提交只补测试和复验说明，未修改包体。干净环境 47 项单测、13 条运行路线、三种尺寸的纯触控交付、独立商业街测试与集成包短路段采样见 [验收记录](REVIEW.md)。下一次可以从协作者增量、真实玩家反馈或经营选择继续，避免重新整合相同素材。
