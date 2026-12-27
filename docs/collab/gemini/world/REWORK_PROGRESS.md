# Gemini 第三轮返工进度 · 让每一份料、每一把剑和每一笔钱都能对上 (`docs/collab/gemini/world/REWORK_PROGRESS.md`)

- **分支**：`gemini/forge-rework`（派工基线 `58df22b75bbbd4d5fddeaa3fedc844560442bab3`）
- **被测代码提交 SHA**：本地 `fb62402a9d9492568cf14ef6f555ee48ddab6d4f`（远端同步提交 `77b13936a5f1bf92d3cfb897c46ba0ef22e86620`）
- **唯一可玩入口**：仓库根目录运行 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`（普通试玩**不加** `?noEnemies=1`，保留 31 只真实野外敌人）
- **边界守则**：改动严格限于 `docs/collab/gemini/world/` 与 `AI_AGENT_HANDOFF.md`，`git diff --name-only 58df22b -- src tests package.json index.html docs/collab/feather.json docs/collab/world-routes.json docs/collab/gemini/index.html docs/collab/codex` 为空（0 个受保护文件变动）；正式存档 `forge-squad-v1` 与第一轮存档 `gemini_feather_proto_v1` 均未触碰；全部游戏数值仍属试玩模拟数据，**不代 Codex 签最终验收**。

## 六批 24 项返工实录（R01–R24）

| 批次 / 编号 | 状态 | 原复现现象 | 变更位置 | 可执行复测命令与实际结果 | 剩余 / 留待定案项 |
|---|---|---|---|---|---|
| **第一批 R01–R04** | ✅ 通过 | ① 基线 `order-check.mjs` 42/43 失败（`counter/featherSteel` 拒收 `needSteel`）；② 零黄金十金方与零锤压印可刷金 `80→660→1178→1696`；③ 收藏单 `buyerId`/`owner` 写为 `smith` 且已结清票仍带回炉前；④ 十格 `+` 加新料覆盖已加合金 | `src/forge-tx.js`（单一压印与去向事务层）、`src/pricing.js`、`src/forge-data.js`、`src/forge-rules.js`、`src/forge-overlay.js`、`src/counter-overlay.js`、`src/bag-overlay.js`、`src/state.js`、`tests/check-rework-b1.mjs`、`tests/check-forge-b1.mjs` | `node docs/collab/codex/rework/order-check.mjs` → **43/43 (exit 0)**；`check-rework-b1.mjs` → **PASS**（零黄金与零锤全拦截现金留 80；新档真采 4 钢 4 秘银炼 3 羽钢造 4铁3羽3秘 钢当量精确 2.0 柜台实收 138；商驿买够 10 金交付塞文 `sold:savin` 实收 540+40 且已结清票撤离炉前；两步寄售确认防连点）；`check-forge-b1.mjs` → **PASS** | — |
| **第二批 R05–R08** | ✅ 通过 | ① 野外击敌拾钱进了临时 `Forge`（60→70），玩家仍 80；② 矿洞采 4 秘银造完燕返后行囊里仍留着 4 秘银；③ 双满包时米拉铜扣消失、矿洞溢出矿无法在洞内拾取且读档满血、商驿满包扣 42 金却留驿站地上、买两批 84 金交一单复购却把 84 全算进本单成本；④ 新档仅知十铁剑就能授权芬恩打 1 钢 4 铁单 | `src/inventory.js`（仓库+行囊互斥单一事实源）、`src/state.js`、`src/forge-tx.js`、`src/forge-overlay.js`、`src/world-engine.js`、`src/renderer.js`、`src/explore-overlays.js`、`src/apprentice-overlay.js`、`src/ledger-overlay.js`、`src/bag-overlay.js`、`src/main.js`、`tests/check-rework-b2.mjs` | `check-rework-b2.mjs`（含不带 `?noEnemies=1` 开真敌实测）→ **PASS**（击敌 31→29 现金 80→92 领队保莱恩 atk=284；矿洞采 4 秘银造燕返后行囊秘银归 0；洞内塌石血量重载不回满；双满包米拉铜扣暂存待领、洞内溢出钢/秘银可见可拾；商驿满包随身拒扣 0 金、直运炉房仓不落地、两批 84 金 FIFO 单笔复购实算 42 金净赚 +68 金余二批 4 钢；芬恩新档锁熟方门槛、连点退料/验收各只生效一次） | — |
| **第三批 R09–R12** | ✅ 通过 | ① 木柄重剑/留脊/内折敲 6 锤纠偏开刃后重载，贴合从 55% 退回 25%、木柄变皮柄、开刃分丢失；② 错型档 `{"version":1,"bag":{"slots":null}}` 启动抛 `filter` 崩溃；③ 锁住第十格切十铁静默覆盖锁格且预设未存剑柄；④ 新档手记“钉草图”与单条线索直接泄露「燕返」/留脊/内折，首铁简易修理无实际效果，首次压印同时开淬火与开刃；⑤ 收锤页点放弃本炉后 `closeAll()` 误重存 `draftState` | `src/state.js`（`sanitizeWorldState` 与 `getWorldLoadNotice`）、`src/forge-overlay.js`（全状态 `draftState` 续打、失焦取消蓄力不离线降温、放弃本炉 `skipPersist`、锁格冲突三选确认、完整预设含柄、简易校刃实改旧剑、淬火→开刃两段式教学）、`src/forge-rules.js`、`src/notebook-overlay.js`（去全部开局泄题、独立单线索传闻、试刀下拉带炉次与工艺摘要）、`src/counter-overlay.js`（领新票清旧配料草稿）、`src/explore-overlays.js`、`src/main.js`、`tests/check-rework-b3.mjs`、`tests/check-forge-b2.mjs` | `check-rework-b3.mjs` → **PASS**（半炉 55% 木柄/留脊/内折/淬87/刃80 重载 100% 续打；失焦不结算蓄力；`bag.slots:null` 零崩溃并保住余额 250 与旧护臂；锁格切换弹三选保护与撤回；新档手记四页 0 泄题；简易修理实改旧剑贴合 78→84；淬火完成后再开精磨开刃）；`check-forge-b2.mjs` → **PASS** | — |
| **第四批 R13–R16** | ✅ 通过 | ① 艾拉穿戴 `sw-shelf-pref` 出店切大地图变“大石 / 攻 40 / 间隔 1.0”，西桥伤害按姓名写死；② 薄刃 `edgeAngleDeg` 在标准轻剑尖宽 `w[2]=6, hone=94` 时得 19° 错过 `≤18°` 维护惩罚边界；③ 地图人物绘制直调 `drawFeatherSwordCanvas` 未接统一剑型绘制，`world.css` 未实际消费 `--forge-*` 颜色，莉雅/布兰路上对话漏自定义名；④ 室内可隔柜台交互、莉雅 280px 瞬移上桥、面板可远程断绳、西桥通车误将河湾商驿标为已到访 | `src/forge-combat.js`、`src/forge-rules.js`、`src/world-engine.js`、`src/interiors.js`、`src/west-bridge-overlay.js`、`src/npc-overlays.js`、`src/art-theme.js`（v1.1 Canvas 武器渲染器与 CSS 别名同步）、`src/renderer.js`、`world.css`、`src/main.js`、`tests/check-rework-b4.mjs`、`tests/check-forge-b4.mjs` | `check-rework-b4.mjs`（含不带 `?noEnemies=1` 开真敌实测）→ **PASS**（艾拉出店/遭遇/重载全程保持 `艾拉 atk=284 interval=0.85`；同坯 12s/90s 对照与 3 人 × 3 剑 12s/90s 全表实测；Claude CSS 主题与 `swallow_return` Canvas 渲染器实调用；柜台背面拒交互、莉雅无 280px 瞬移、远程面板断绳拦截、通车后 `riverInn` 仅在 `heard` 实走到达才入 `visited`、布兰护车零莉雅磨损）；`check-forge-b4.mjs` → **PASS** | 断绳后败退现行规则：绳断后粮车继续驶过桥并按 `west-bridge-trip-1` 幂等发赏一次（防双发）；备选方案可改为“护车人败退则粮车停桥南待重护”，留待主创定案 |
| **第五批 R17–R20** | ✅ 通过 | ① 西桥通车后必须等到莉雅返修才留记录，NPC 下次见面无真实事件反应；② 铁炉互助会首单履约同时点亮工位/订金/大公会三开关且无可用功能与独立合作单；③ 普通开敌入口下 1 阶头领 `wolf_rider` 原刷点 `(520,2380)` 紧贴西桥粮车 `(550,2315)` 造成围观夹击 | `src/state.js`、`src/forge-data.js`（新增 `smallGuildDeposit` 订金续单与 `bigGuildCoop` 大公会合作试单）、`src/forge-tx.js`（`takeSmallGuildDeposit`/`refundSmallGuildDeposit` 独立流水+余款抵扣+退款；三段式 Tier 1→2→3）、`src/world-engine.js`（通车即刻入记；普通开敌下将 `wolf_rider` 顺移至西北林地 `(340,2560)` 并在桥战时约束游荡怪；仅在活动运动时自动写档消除空闲竞态）、`src/counter-overlay.js`、`src/npc-overlays.js`、`src/explore-overlays.js`、`src/notebook-overlay.js`、`tests/check-rework-b5.mjs`、`tests/check-forge-b5.mjs` | `check-rework-b5.mjs`（两条普通开敌无参数新档路线）→ **PASS**（Route A 首铁→风车→矿洞 4 秘银→首创命名「燕返/白羽·守誓」→交莉雅→西桥同剑通车即刻入记→返修引荐→试刀婉拒/首胜+60/复赛0→重载；Route B 先西桥→风车→修布兰→布兰护车通车→小公会三段真实成长：首单只开 Tier 1 订金→预收+35→取消退-35→重收+35→交剑抵扣实收 109 解锁 Tier 2→格雷文推辞再接大公会合作单→升 Tier 3 而个人评级保 D→护臂延后与手记钉自存草图重载/取下）；`check-forge-b5.mjs` → **PASS** | R19 试刀会保持原 `winThreshold=680` 未私改；默认入门钢剑在 12s/护甲 8 下可能凭出手数达标，仅记录待主创定平衡 |
| **第六批 R21–R24** | ✅ 通过 | ① W13–18 首跑偶发 `莱恩/艾拉` 炉印竞态（根因：空闲 0.6s 自动写档覆盖外部写档；且 `westCart.cleared` 后 `ropeCut` 仍为真导致持续触发写档）；② 过场横幅 `#claude-pres-banner` 在 `375×667` 遮挡弹窗关闭键 `#wf-close`，且 `skipAnim` 未清残留横幅；③ 旧脚本依赖无料负截零、260px 瞬移、三开关同开或直接改派生的 `materials` | `src/world-engine.js`（修复空闲写档与 `ropeCut && !cleared` 判定）、`src/art-theme.js`（横幅置顶收窄避让关闭键 + `skipAnim` 清残留）、`tests/check-rework-b6.mjs`、`tests/run-rework-all.mjs`、`tests/check-batch3.mjs`、`tests/check-batch4.mjs`、`tests/check-batch7.mjs`、`tests/check-batch8.mjs`、`tests/check-forge-b3.mjs`、`tests/check-forge-b6.mjs`、`tests/README.md`、`evidence/rework-b6-report.json`、`evidence/rework-summary-report.json` | 独立干净工作树 `/tmp/game-rework-verify`（被测代码 `fb62402`）全量实跑：**`npm test` 37/37**、**`npm run build` 0 错**、**`order-check.mjs` 43/43**、**`run-rework-all.mjs` 7/7（含普通开敌）**、**`run-forge-all.mjs` 6/6**、**`run-all.mjs` 9/9（含首轮 8/8）**、`check-batch3.mjs` 连跑 3/3 零失败；四视口实坐标命中 + 60fps 性能采样（移动 `16.5ms`、桥战 `16.53ms`、切场 `16.5ms`、`DOM delta 0`） | 真机 iOS/Android 触控手感、实体系统切后台与 B 站 Toy 容器尚未实测（已明确标注于 JSON 报告） |

## 1. R14 试刀对照实测表（原型模拟数据 · 种子 `104729` · 护甲 `6`）

### 同坯不同手法（2 钢 8 铁 · 凡品皮柄 · 掌柜）
- **12s**：粗磨 `867 伤（2 暴，修 5 金）` vs 精淬薄刃 `1018 伤（5 暴，修 10 金）`
- **90s**：粗磨 `5186 伤（余耐 0，钝击 39，修 22 金）` vs 精淬薄刃 `5283 伤（余耐 0，钝击 53，修 37 金）`

### 三人 × 三剑（`w11 秘银轻剑` / `w11 燕返` / `w16 重型钢剑`，满耐久起跑）

| 持剑人 | 样剑 | 12s 实测（出手 / 总伤 / 暴击 / 余耐） | 90s 实测（出手 / 总伤 / 钝击 / 修费） | 料本 |
|---|---|---|---|---|
| **莉雅** | 秘银轻剑 (w11) | 15 击 / 1050 伤 / 5 暴 / 余耐 60.0 | 118 击 / 5722 伤 / 钝 60 / 修 31 金 | 148 金 |
| **莉雅** | 燕返 (w11) | **15 击 / 1296 伤 / 8 暴** / 余耐 51.8 | 118 击 / 6174 伤 / 钝 73 / **修 78 金** | 224 金 |
| **莉雅** | 重型钢剑 (w16) | 10 击 / 711 伤 / 1 暴 / 余耐 116.0（超重降速） | 78 击 / 5484 伤 / 钝 0 / 修 24 金 | 132 金 |
| **布兰** | 秘银轻剑 (w11) | 12 击 / 871 伤 / 3 暴 / 余耐 64.2 | 96 击 / 5381 伤 / 钝 38 / 修 31 金 | 148 金 |
| **布兰** | 燕返 (w11) | 12 击 / 1051 伤 / 5 暴 / 余耐 57.0 | 96 击 / 5732 伤 / 钝 51 / 修 78 金 | 224 金 |
| **布兰** | 重型钢剑 (w16) | 11 击 / 837 伤 / 1 暴 / 余耐 114.6 | **85 击 / 6397 伤 / 钝 0 / 修 26 金** | 132 金 |
| **掌柜** | 秘银轻剑 (w11) | 14 击 / 1031 伤 / 5 暴 / 余耐 61.4 | 105 击 / 5453 伤 / 钝 47 / 修 31 金 | 148 金 |
| **掌柜** | 燕返 (w11) | **14 击 / 1231 伤 / 7 暴** / 余耐 53.5 | 105 击 / 5859 伤 / 钝 60 / 修 78 金 | 224 金 |
| **掌柜** | 重型钢剑 (w16) | 13 击 / 981 伤 / 2 暴 / 余耐 111.8 | **100 击 / 6976 伤 / 钝 7 / 修 29 金** | 132 金 |

## 2. R21 旧脚本合法前置说明（保留全部有效断言，零弱化反例）

- `check-batch3.mjs`：R02 禁止 0 锤未成形坯压印为可售成品，改为断言 `#wf-do-stamp` 禁用（`evaluateFeatherOrder` 单测继续保留 `unformed` vs `tooHeavy` 校验）；为 W18 6 钢重剑补充合法仓库精钢准备并真实锻打至 `fit ≥ 65%`。同步修复空闲写档竞态后连续实跑 3/3 通过。
- `check-batch4.mjs`：R16 移除莉雅 280px 瞬移后，Session A 改为等待莉雅真正步行到 `atBridge`；Session B 锻打 6 钢重剑前补充合法仓库精钢准备。
- `check-batch7.mjs`：先以开局 4 钢合法打两把 2 钢剑（既掌握 `standard_steel_sword` 满足 R08 学徒门槛，又使精钢真实归 0 验证 W40 缺精钢提示），待米拉+商队真实进钢后再打 6 钢重剑给掌柜佩戴。
- `check-batch8.mjs`：授权学徒前在柜台先领白羽纸票合法解锁 `standard_steel_sword` 熟方（满足 R08）。
- `check-forge-b1.mjs` / `b2.mjs` / `b3.mjs` / `b4.mjs` / `b5.mjs` / `b6.mjs`：分别适配 R02 寄售二次确认、R02 锻打达 `≥65%` 成形、R05 互斥仓库夹具写入 `warehouseMaterials`、R18 小公会两阶段订金履约解锁大公会邀请，以及 R15 `__CLAUDE_ART_HOOKS__.version = '1.1'`。

## 3. 最短正常新档试玩路线（不带 `?noEnemies=1`，普通开敌）

1. 启动 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`，选角盖章（默认 80 金，仓 13 铁 2 钢 + 随身 5 铁 2 钢）。
2. 在铺内走至**铁砧**打第一把十铁剑（敲成形并压印 → 解锁淬火与自由配料），在行囊兵器架佩戴现货精品剑出门；可在铺内顺手三锤修好**布兰**断剑（+15 金、挂店名招牌）。
3. 推摇杆出铺北行过北城门（野外 31 只真实敌人自动遇战拾金入账），东行至**风车溪村**找米拉修水槽（+65 金、+6 精钢、+4 铜、磨坊叶片转起），继续向东过东木桥进**青石矿洞右巷**采 4 钢 4 秘银。
4. 返铺开炉配 `3 铁 + 3 钢 + 4 秘银`、勾**受力处留脊**+**护手内折**、选皮柄，敲成形并完成**淬火**（解锁**精磨开刃**）与**开刃**，起名压印发现隐藏剑型「**燕返**」（实扣行囊 4 秘银归零）。
5. 柜台将同一把「燕返」交付**莉雅**（+138 金、首用人记为莉雅、结清票撤离炉前）；出城至**西石桥**与莉雅同剑驱狼断绳护送第 1 车麦通车（+45 金、即刻入手记，河湾商驿仅标听闻、实走过桥才标到访）。
6. 回铺替莉雅三锤返修护手获白羽引荐 → 进**冒险者公会**找格雷文参加试刀会（可婉拒、首胜 +60 金一次）、找诺拉延后或三锤修护臂解锁防具；柜台可依次体验**铁炉互助会**首批单（Tier 1 开通订金）→ 预收/退还/抵扣 35 金订金续单（Tier 2 开启大公会合作）→ 格雷文/柜台推辞或接下大公会合作试单（Tier 3）。

## 4. 干净副本复测命令与实际结果（R23）

在独立临时工作树（被测代码 `fb62402a9d9492568cf14ef6f555ee48ddab6d4f`，macOS `darwin 24.5.0 arm64` · Node `v24.22.3` · Headless Chrome CDP）执行：

```bash
npm run dev -- --host 127.0.0.1 --port 5180 --strictPort
```

```bash
npm test                                                                                           # 4/4 files, 37/37 passed
npm run build                                                                                      # tsc + vite build OK (95ms)
for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f" || exit 1; done
node docs/collab/codex/rework/order-check.mjs                                                      # 43/43, failures: [] (exit 0)
WORLD_URL='http://127.0.0.1:5180/docs/collab/gemini/world/index.html' \
  node docs/collab/gemini/world/tests/run-rework-all.mjs                                           # 7/7 passed (含普通开敌双路线)
WORLD_URL='http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1' \
  node docs/collab/gemini/world/tests/run-forge-all.mjs                                            # 6/6 passed
WORLD_URL='http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1' \
  PROTO_URL='http://127.0.0.1:5180/docs/collab/gemini/index.html' \
  node docs/collab/gemini/world/tests/run-all.mjs                                                  # 9/9 passed (含首轮 8/8)
```

## 5. 给 Claude 的美术接口差异（v1.0 → v1.1）

详见 [CLAUDE_ART_HANDOFF.md](CLAUDE_ART_HANDOFF.md)：
1. `window.__CLAUDE_ART_HOOKS__.version` 升至 `'1.1'`；
2. **新增大地图/室内统一 Canvas 武器绘制挂钩**：`registerCanvasWeaponRenderer(patternId, drawFn)`、`listCanvasWeaponRenderers()`、`drawWeaponUnifiedCanvas(ctx, item, opts)`（原点在握柄、刀尖朝 `-Y`，已接入掌柜/莉雅/布兰全部地图与室内绘制，并内置 `swallow_return` 反双翼轮廓）；
3. **样式变量实接消费**：`world.css` 中 `.parchment` / `.sheet-head h2` / `.btn-teal` / `.btn-crimson` / `.npill.on` 已直接消费 `--forge-paper-bg` / `--forge-ink` / `--forge-accent` / `--forge-seal` / `--forge-font-display`，`applyArtTheme()` 同步更新旧变量别名。
