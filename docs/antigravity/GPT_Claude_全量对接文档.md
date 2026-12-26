# GPT / Claude 全量零遗漏对接文档

> [!TIP]
> 已同时在你的游戏工程根目录写入了同名永久交接文件：[AI_AGENT_HANDOFF.md](https://github.com/maoka36/game/blob/main/AI_AGENT_HANDOFF.md)。
> - 如果你用 **Claude Code / Codex 本地命令行**克隆并打开 `https://github.com/maoka36/game`，直接对它说：**“先完整读 `CLAUDE.md`、`docs/玩法设计.md` 和 `AI_AGENT_HANDOFF.md`”** 即可无缝接手。
> - 如果你用 **网页版 ChatGPT / Claude**，直接复制下方第 0 节的提示词连同本文档全文发给它即可。

---

## 0. 一键复制给网页版 GPT / Claude 的开场提示词

```text
你现在接手协助开发我的网页游戏项目《铁匠铺与讨伐小队》（TypeScript + Vite + Canvas 2D + 参数化 SVG + WebAudio 零外部音频依赖，云端仓库 https://github.com/maoka36/game）。

请严格遵守以下项目铁律：
1. docs/玩法设计.md 是玩法与数值的唯一依据；所有数值只能写在 src/sim/data.ts，改一处必须同步另一处（含“决定记录”）。
2. src/sim/ 纯逻辑与数值，不依赖任何 DOM/画面；src/ui/ 负责界面与 Canvas 小游戏；src/platform.ts 是存档/SDK 唯一出口。
3. 新增或重做大块系统前先与我确认方案，正式美术放在最后做，沟通简洁并讲清逻辑链。

当前代码已完成「地区一 7 关可通关 Demo」+「第 1 阶段：概率锻造、品级阶梯、炸炉进废料桶与炉火保底系统」（3 个测试文件共 33 项 Vitest 测试全绿，tsc --noEmit && vite build 零错误）。
请完整阅读下方的交接文档，掌握前序 Agent 已调用的工具、已落地的全部代码与公式细节、已诊断的 UI/引导痛点，以及我新提出的两个大进化方向（① 拟真现实锻刀五步交互重制；② 无固定关卡的横版可操作大地图“搜打撤”+网格背包升级+回城铁匠铺经营），然后按我的指令继续推进。
```

---

## 1. 快速复现与验收命令

```bash
cd game  # 克隆 https://github.com/maoka36/game.git 后的仓库根目录
npm install          # 安装依赖
npm run dev          # 启动本地开发服务 (http://localhost:5173/)
npm test             # 运行 3 个测试文件共 33 项自动化测试与数值模拟
npm run build        # tsc --noEmit 严格类型检查 + vite build 静态打包至 dist/
git status -s        # 查看当前未提交的 9 个变更文件 (+442 / -60 行)
```

---

## 2. 本轮会话调用的全部工具与操作明细

1. **`list_plugin_accounts` & `search_marketplace`**：检索官方 GitHub 插件（`antigravity-plugins-official/plugin/github`），引导安装并验证 GitHub OAuth2 账号 `maoka36` 授权连接（含 `gh` CLI 与 `repo, read:org, gist, workflow` 权限）。
2. **`read_file`**：完整读取 GitHub 插件 `SKILL.md`、项目规范 `CLAUDE.md`、`package.json`、`docs/玩法设计.md`、全部核心代码（`src/platform.ts`、`src/sim/data.ts`、`src/sim/craft.ts`、`src/sim/state.ts`、`src/sim/battle.ts`、`src/ui/app.ts`、`src/ui/art.ts`、`src/ui/reveal.ts`、`src/ui/sound.ts`、`src/ui/style.css`、`src/ui/games/index.ts`、`src/ui/games/mini.ts`、`src/ui/games/metal.ts`、`src/ui/games/other.ts`）、全部测试（`tests/bot.ts`、`tests/rules.test.ts`、`tests/region1.test.ts`、`tests/region2.test.ts`）、实机截图及历史 `CODEX_HANDOFF.md` 模板。
3. **`run_command` & `manage_task`**：
   - 调用插件 `gh` 检查 `maoka36/game` 分支与提交历史，确认 `main`（提交 `143d1be`）工作区仅含铁匠铺游戏（旧原型《妖怪夜市》仅在历史提交 `0e98446`）；
   - 执行 `gh repo clone maoka36/game -- --branch main --single-branch` 克隆至本地；
   - 执行 `npm install && npm test`（初始 27 项测试通过）；
   - 以守护进程启动 `npm run dev`（`http://localhost:5173/`）；
   - 改动后执行 `npm test && npm run build`（33 项测试全过，零类型错误）；
   - 调用 Vite `ssrLoadModule('/tests/bot.ts')` 跑 `62 / 72 / 80 / 88 / 94` 五档手艺 × 每档 16 局全流程通关与产出分布模拟；
   - 执行 `git status -s && git diff --stat` 核对工作区变更。
4. **`invoke_subagent` & `send_message`（`browser` 子智能体，`flash` 模型）**：
   - 实机打开 `http://localhost:5173/` 巡检 `铺子 / 打造 / 讨伐 / 小队` 四页布局与控制台报错（0 报错）；
   - 概率锻造上线后实机测试 `打造` 页空锅与 `填满` 轻铁状态，发现并修复了预览漏显炸炉率（百分比相加 98%）与抽屉拉手紧贴 `.odds-line` 两个视觉细节，并点 `清空` 保持原存档干净。
5. **`ask_question`**：与用户对齐拍定「手艺定概率 + 炸炉进废料桶 + 炉火保底」及「前中后期品级阶梯推进」方案。
6. **`edit_file`、`write_file`、`update_focus`、`update_steps`**：完成全部源码修改、设计文档第 7 版同步、融合新玩法方案文档与本交接文档生成。

---

## 3. 已完成并实装的代码与公式明细（第 1 阶段）

- **[docs/玩法设计.md](https://github.com/maoka36/game/blob/main/docs/%E7%8E%A9%E6%B3%95%E8%AE%BE%E8%AE%A1.md)**：升级至第 7 版，同步第 9 节概率锻造/上限/炸炉/保底、第 12 节 5 档手艺模拟表、第 13 节废料桶炸炉来源、第 16 节决定记录。
- **[src/sim/data.ts](https://github.com/maoka36/game/blob/main/src/sim/data.ts)**：新增 `FORGE_ODDS`（`centers:[48,66,81,94,106]`, `sigma:8.5`, `stepOffset:{3:-28,4:-12,5:0}`, `qualityStep:3.5`, `failZeroAt:90`, `failMidAt:75`, `failMidRate:0.1`, `failSlopeLow:0.011`, `failMax:0.5`, `crackFail:0.15`, `qualityFail:[0.04,0,-0.02,-0.04,-0.06]`, `failStreakMult:0.4`, `failStreakSafe:2`, `pityFail:10`, `pityCommon:5`, `pityMax:25`, `scrapGain:3`, `rareQuality:2.5`）。
- **[src/sim/craft.ts](https://github.com/maoka36/game/blob/main/src/sim/craft.ts)**：新增 `avgQualityOf`、`forgeOdds`（严格满足 `fail + sum(grades) === 1`，含工序/星级/成色决定的 `maxGrade` 天花板与免炸保护）、`rollForgeOutcome`，扩展 `forge(spec, uid, forcedGrade?)`。
- **[src/sim/state.ts](https://github.com/maoka36/game/blob/main/src/sim/state.ts)**：存档新增 `forgePity`、`failStreak`（向后兼容旧存档）；新增 `oddsOf`、`forgeRoll`（炸炉不扣晶石、自动 `scrap + 3`、涨保底、触发 `charity()` 防卡死；成胚命中高品清零保底、命中凡品 `+5` 保底）；升级 `retighten`（只升不降并多给一次无炸炉升品判定）。
- **[src/ui/reveal.ts](https://github.com/maoka36/game/blob/main/src/ui/reveal.ts) / [src/ui/app.ts](https://github.com/maoka36/game/blob/main/src/ui/app.ts) / [src/ui/style.css](https://github.com/maoka36/game/blob/main/src/ui/style.css)**：配料页新增 `.odds-line` 上限/概率/保底条；出炉新增 `.rv-odds` 明示概率条、跳色轮盘与 `.rv-lucky`「欧气暴击！」标签；新增 `revealFail` 炸炉震屏烟火演出与废料桶/保底收益卡片。
- **[tests/rules.test.ts](https://github.com/maoka36/game/blob/main/tests/rules.test.ts)**：新增 `describe('概率锻造')` 6 条单元测试（含 5 万次摇奖统计误差 `<1%` 校验），全套 **33 项测试全绿**。

---

## 4. 已整理但尚未改代码的新增玩法与打磨清单

1. **原版 UI 与新手引导痛点清单**（第 4 节详见工程内 [AI_AGENT_HANDOFF.md](https://github.com/maoka36/game/blob/main/AI_AGENT_HANDOFF.md)）：`铺子` 首屏隐藏满屏未解锁灰锁项、首把剑装完引导去 `讨伐`、点击 `废料桶` 弹说明、配料拖拽与抽屉渐进开放、小游戏实时分数 HUD 与 `?` 暂停式图解帮助。
2. **两大全新玩法进化蓝图**（完整设计详见 [锻刀x搜打撤_融合设计方案.md](https://github.com/maoka36/game/blob/main/docs/antigravity/%E9%94%BB%E5%88%80x%E6%90%9C%E6%89%93%E6%92%A4_%E8%9E%8D%E5%90%88%E8%AE%BE%E8%AE%A1%E6%96%B9%E6%A1%88.md)、专项方案 [新地图系统详细方案.md](https://github.com/maoka36/game/blob/main/docs/antigravity/%E6%96%B0%E5%9C%B0%E5%9B%BE%E7%B3%BB%E7%BB%9F%E8%AF%A6%E7%BB%86%E6%96%B9%E6%A1%88.md) 与工程内 [AI_AGENT_HANDOFF.md](https://github.com/maoka36/game/blob/main/AI_AGENT_HANDOFF.md#L186-L310)）：
   - **进化方向一：五步拟真现实「锻刀」交互重制**（铁钳过火三段匀烧 → 趁热轻重锤砧上延展塑形+回火 → 垂直入油抗浪稳姿防弯+钢锉溜刃试硬 → 贴弧走刀控温防烧刃退火 → 敲合护手+交叉缠柄+目钉峰值铆死）。
   - **进化方向二：无固定关卡的横版可操作大地图「搜 · 打 · 撤」+ 网格背包 + 回城铁匠铺经营**（已输出完整专项可执行方案）：
     - **世界坐标与五大区块（`4800 × 1800` 单张连通地图）**：`0 圈 石头古城安全区（x:0~1100，铺子+门前木桩/重甲试刀场+集市+委托板+武馆切磋小人+东城门结算线）` → `1 圈 近郊草甸（x:1100~2200，1号马车3秒撤离）` → `2 圈北 断桥流寇街营（x:2000~3300, y:150~850，人形刀匪/持盾兵/头目，主爆金币与手柄装具）` & `2 圈南 青石荒废矿道（x:2000~3400, y:950~1700，硬壳石甲虫+大型富矿脉+2号矿车撤离，主爆精钢/秘银/黑曜钢/兽骨）` → `3 圈 熔岩裂谷禁区（x:3400~4800，耐久双倍消耗，游荡熔岩巨像 Boss + 天然水晶簇 + 900伤试刀巨石 + 3号烽火台8秒防守撤离）`。
     - **操控与武器映射**：键鼠 `WASD + 普攻/0.4s蓄力重劈破盾破矿/翻滚垫步` & 触屏 `虚拟摇杆 + 三动作键`；武器重量/攻速/暴击（40ms顿帧）/耐久（归零卷刃减半，回城自动修满）直接映射为动作手感。
     - **网格背包与撤离战损**：初始 `8 普通格 + 1 贴身安全格`（可花金币升级至 `24 + 3 格`；同成色矿叠 5，水晶/奇物独立占 1 格）；安全撤离 100% 入库，野外倒下**自制主装备与安全格 100% 保全**，普通格散料遗失 60% 并折算 `2~5` 份废铁入废料桶。
     - **代码模块拆分与里程碑**：新增纯逻辑 `src/sim/backpack.ts`、`src/sim/world.ts` 与画面层 `src/ui/worldview.ts`，按 **M1（主城+近郊+矿道+背包搜打撤 MVP）→ M2（流寇营+熔岩区+随机任务）→ M3（五步拟真锻刀合流）** 推进。

---

## 5. 竖屏单手拼数值 vs 横屏微动作评估、概念图集与独立微原型（2026-12-27 增量同步）

- **主工程代码状态**：严格按用户要求**未修改 `src/` 等任何正式程序代码**。
- **新增调用工具**：`read_file`（读 `generative_ui/SKILL.md` 并核验生成图）、3× `invoke_subagent`（`image-generator` 生成大地图与竖/横屏实机概念图）、`write_file`（输出双模式独立 HTML 可玩微原型与概念图集）、`edit_file`（同步更新交接文档）。
- **新增可视与可玩交付物**：
  1. 图集文档：[新地图与双模式视觉概念图集.md](https://github.com/maoka36/game/blob/main/docs/antigravity/%E6%96%B0%E5%9C%B0%E5%9B%BE%E4%B8%8E%E5%8F%8C%E6%A8%A1%E5%BC%8F%E8%A7%86%E8%A7%89%E6%A6%82%E5%BF%B5%E5%9B%BE%E9%9B%86.md)（含无缝四圈层大地图全貌图、9:16 竖屏单手站撸拼数值实机图、16:9 横屏微动作劈砍实机图）。
  2. 独立可玩微原型：[竖屏单手_新地图搜打撤微原型.html](https://github.com/maoka36/game/blob/main/docs/antigravity/%E7%AB%96%E5%B1%8F%E5%8D%95%E6%89%8B_%E6%96%B0%E5%9C%B0%E5%9B%BE%E6%90%9C%E6%89%93%E6%92%A4%E5%BE%AE%E5%8E%9F%E5%9E%8B.html)（顶部支持一键切换「竖屏单手·靠近自动站撸拼数值+小兵偶爆成品好刀+8+1背包撤离」与「横屏双手·走位挥砍重劈」）。
- **方案评估结论**：优先推荐 **「竖屏单手 · 单摇杆走地图 + 靠近自动站撸拼数值 + 残血拉走撤离」**——单手无门槛契合 B站 Toy 竖屏，且“站撸拼硬数值”最能放大“回城赌一把高数值神刀再去碾压”的核心循环，不会被走位无伤磨怪稀释装备价值。

---

## 6. 已正式代码落地：五阶中世纪动漫大地图 + 竖屏单手拖拽行囊 + 冒险者公会生态（2026-12-27 全量同步）

- **构建与测试状态**：`npm test` **4 个测试文件共 37 项测试全绿**（新增 [tests/world.test.ts](https://github.com/maoka36/game/blob/main/tests/world.test.ts)）；`npm run build` 零错误通过；`http://localhost:5173/` 已完成两轮实机浏览器截图验收。
- **本阶段调用工具**：2× `search_web`（调研《葬送的芙莉莲》《轰隆隆佣兵团》2.5D 赛璐珞中世纪动漫地图层次与配色规范）、`write_file` / `edit_file`、`run_command`、`send_message`（`browser` 子智能体实机核验）+ `read_file`（人工复核实机截图并精修 `0.76x` 广场广角构图、侧向持剑姿态与弹层 `✕` 按钮）、`update_steps`、`update_focus`。
- **新增与升级模块清单**（完整参数表与细节见工程内 [AI_AGENT_HANDOFF.md](https://github.com/maoka36/game/blob/main/AI_AGENT_HANDOFF.md) 第 8 节及 [docs/玩法设计.md](https://github.com/maoka36/game/blob/main/docs/%E7%8E%A9%E6%B3%95%E8%AE%BE%E8%AE%A1.md) 第 8 版）：
  1. **五阶材料与无缝生态圈**（[src/sim/data.ts](https://github.com/maoka36/game/blob/main/src/sim/data.ts)）：打通 ★1~★5 共 15 种锻材递进（轻铁/精钢 → 秘银/黑曜/水晶/兽骨 → 赤金/红宝石/龙鳞 → 星银/月光石/凤羽/陨铁 → 龙心钢）；构建 `2200×3800` 南北连通世界（`0阶晨曦王都` → `1阶翠风草甸·风车溪村` → `2阶西断桥古道·河湾商驿` & `3阶东青石矿脉·萤火矿工营` → `4阶北烬火裂谷·灰烬前哨堡`），每区配齐 `普通 → 精英 → 区域首领` 三层怪物、矿脉、当地商贩、快驿马车与 8 环解锁委托。
  2. **单手可拖拽网格行囊**（[src/sim/backpack.ts](https://github.com/maoka36/game/blob/main/src/sim/backpack.ts)、[src/ui/worldview.ts](https://github.com/maoka36/game/blob/main/src/ui/worldview.ts)）：全部交互位于竖屏下半区单手拇指范围，支持拖拽/轻点将野生爆出的高阶装备直接穿戴、将珍宝锁入 `🔒贴身安全格`（力竭倒下 100% 不掉）、或拖入 `💰出售/♻️拆废铁` 槽，底部配全宽任意处可拖摇杆垫（靠近自动站撸拼数值，拉开丝滑脱战）。
  3. **冒险者公会与小队经济**（[src/sim/state.ts](https://github.com/maoka36/game/blob/main/src/sim/state.ts)、[src/sim/world.ts](https://github.com/maoka36/game/blob/main/src/sim/world.ts)、[src/ui/app.ts](https://github.com/maoka36/game/blob/main/src/ui/app.ts)）：支持把多余次级材料打成装备卖给其他冒险团（苍狼/白羽/铁壁/绯红）求购单赚高额金币与公会声望，晋升 `铜牌 → 银牌 → 金牌 → 白金 → 王牌`（全队攻血最高 `+36%`），并招募【小燕】与圣盾骑士【艾琳】3 人编队同屏站撸。
  4. **赛璐珞中世纪动漫画风引擎**（[src/ui/anime.ts](https://github.com/maoka36/game/blob/main/src/ui/anime.ts)）：预烘焙高细节地表（同心圆喷泉石板广场、溪流双桥、吉卜力层次树影、熔岩裂隙）+ Y 轴景深排序半木建筑与二头身动漫精灵。

---

## 7. Codex 四轮独立产出评审、主工程 Bug 复核与合流路线图（2026-12-27 增量同步）

- **主工程代码状态**：Codex 与本轮评审均**未改动 `src/` 与 `tests/` 主代码**（`npm test` 维持 37/37 全绿），等待用户拍板合流顺序。
- **本轮调用工具**：`read_file`（精读 [AI_AGENT_HANDOFF.md](https://github.com/maoka36/game/blob/main/AI_AGENT_HANDOFF.md) 第 9~12 节、[docs/IDEA.md](https://github.com/maoka36/game/blob/main/docs/IDEA.md)、[docs/B站Toy发布与运营规则.md](https://github.com/maoka36/game/blob/main/docs/B%E7%AB%99Toy%E5%8F%91%E5%B8%83%E4%B8%8E%E8%BF%90%E8%90%A5%E8%A7%84%E5%88%99.md) 及 Codex 输出目录全部 7 张概念/实机截图）、`manage_task`（清理 macOS `~/Documents` 权限阻塞 shell 任务，确认统一使用 `read_file` 直读）、`update_focus`、`write_file` / `edit_file`（双端同步交接文档）。
- **最值得直接合流进主游戏的 4 大亮点**：
  1. **「营业执照选男女主 + 24 预设名盖章开店」**（`铁匠街七号.html`）：完美规避 B 站 Toy“禁止自建昵称/自由输入涉审”红线，开店仪式感极强。
  2. **「卖出的剑真出现在野外熟客手里」经营因果闭环**（`西桥交剑.png`）：看 4 行小票打定制剑 → 西桥亲眼见游侠/护车员拿**同一把剑**护住麦车 → 解锁西桥马车与原料折扣。
  3. **同系列武器五品剪影递进 + 手绘羊皮卷全图**（`羽锋五品.png`、`北境古地图.png`）：凡/良/精/神/传护手与剑刃轮廓逐级进化，地图小人手持也能一眼认出。
  4. **画风成本拍板结论**（对比 `双主角三种画风.png` 与 `莱恩与艾拉-3D动漫风概念图.png`）：全实时 3D 换装在 Toy 网页端（`<=50MB`）成本过重；**最优选为「2D 日系赛璐珞（莱恩 & 艾拉护目镜铁匠造型）」**，与现有 `anime.ts` 底盘同源且武器辨识度最高。
- **经源码复核确认必修复的 5 项主工程技术问题（列为 P0）**：
  1. `state.ts:equipFromSlot` 背包换装未从 `s.items` 移除旧刀，导致双份归属重复结算；
  2. `backpack.ts:putInBag` 满包部分叠放时吞掉地面剩余掉落数量；
  3. `worldview.ts` 背包扩至 12~20 格后拖拽 `touch-action:none` 与内层滚动冲突（改为每页 8 格页签翻页）；
  4. `app.ts` / `world.ts` 野外战斗中可随时秒传回城或切底部页签逃课，以及越级怪站撸门槛偏低；
  5. `anime.ts:getTerrainCanvas` 单张 `2200×3800` 地表占约 `31.9 MiB` 内存，需改为 `512×512` 视口分块 LRU 缓存（`< 9 MiB`）。
- **推荐三步合流顺序**：① P0 修完背包/撤离/分块内存底盘 → ② P1 接入营业执照男女主选名 + 2D 日系赛璐珞新主角与五品武器外观 → ③ P2 落地第一章《西桥第一车麦》活世界订单闭环与看小票三段锻打。

---

## 8. 双方全量交付物云端归档与路径云端化（2026-12-27 增量同步）

- **云端统一入口**：[https://github.com/maoka36/game](https://github.com/maoka36/game)（`main` 分支）。
- **新增云端归档目录**：
  - **[docs/codex/](https://github.com/maoka36/game/tree/main/docs/codex)**：完整收录 Codex 四轮全部 12 份交付物（`铁匠街七号.html`、Toy 本地测试包 `.zip`、`双主角画风试绘.html`、`炉印与远征.html`、`试玩记录.html` 及 7 张概念/实机 PNG；其中 `炉印与远征.html` 改为相对引用同目录高清 PNG，`试玩记录.html` 保留全量报告与图注并精简内嵌 Base64 体积）。
  - **[docs/antigravity/](https://github.com/maoka36/game/tree/main/docs/antigravity)**：完整收录 Antigravity 全部设计方案、对接文档、双模式可玩微原型 `竖屏单手_新地图搜打撤微原型.html` 及 `assets/` 下 7 张概念图与实机截图。
- **全仓路径云端化**：仓库内所有交接与设计文档（`AI_AGENT_HANDOFF.md`、`docs/IDEA.md`、`docs/antigravity/*.md`）中的所有本机绝对路径已 100% 替换为 GitHub 云端路径，经全仓检索 0 残留；任何云端 AI（ChatGPT / Claude / Codex）可直接凭云端仓库链接无缝接手。

---

## 9. 永久交接同步规则（已写入 `CLAUDE.md`）

每次执行操作、调用工具、更新方案或修改代码后，均必须一字不漏地同步写入工程根目录 [AI_AGENT_HANDOFF.md](https://github.com/maoka36/game/blob/main/AI_AGENT_HANDOFF.md) 及本文档（全部使用云端路径）；面向用户的对话回复保持极简亮点概括。
