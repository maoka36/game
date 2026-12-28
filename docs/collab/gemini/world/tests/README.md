# Gemini 摇杆大世界独立复测说明 (`docs/collab/gemini/world/tests/README.md`)

## 1. 一条命令复测全部测试组

先在仓库根目录启动开发服务器（任选空闲端口，例如 `5181`）：

```bash
npx vite --host --port 5181 --strictPort
```

### 1.0 P00 王都回访与人物行动总入口（L01–L15，4 组一键复测，无参数开真敌）

```bash
WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html" \
node docs/collab/gemini/world/tests/run-city-life-all.mjs
```

（内部串行执行 `check-city-life-b1..b4.mjs`，覆盖 `orderId+itemId+ledgerId` 单一事实查询与 `ROOMS.md` 两室输出、巡哨艾琳与三熟人对话、手记亲历回访与续单/合作后续、双人纯新档真敌正反向路线与两剑差异反馈及三视口无遮挡检测；任一失败返回非零退出码。）

### 1.1 王都连续性与第一章试做总入口（C01–C15，4 组一键复测，无参数开真敌）

```bash
WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html" \
node docs/collab/gemini/world/tests/run-continuity-all.mjs
```

（内部串行执行 Codex 11 项 `docs/collab/codex/continuity/continuity-check.mjs` + `check-continuity-b1..b3.mjs`，覆盖空键/坏档护档、字段修复与凭据对账、野外刷新冷却与两次自然重生、统一空间坐标与占位双段消费者热替换、三视口触控与 8 张连续截图/逐帧输入轨迹、双人无参真敌自由路线及高阶老档跳冷遇；任一失败返回非零退出码。）

### 1.2 第四轮返工与 S1/S2 补修总入口（R01–R24 + S1–S2，8 组一键复测，含普通开敌无参数入口）

```bash
WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html" \
node docs/collab/gemini/world/tests/run-rework-all.mjs
```

（内部按序执行 `docs/collab/codex/rework/order-check.mjs` 43/43 + `check-rework-b1..b6.mjs` + `check-save-durability.mjs`，其中 B2/B4/B5/B6 与 S1/S2 均使用**不带 `?noEnemies=1`** 的默认开真敌入口，结果写入 `evidence/rework-summary-report.json` 与 `evidence/rework-b6-report.json`，任一失败返回非零退出码。）

另可单独运行 Codex S1/S2 验收脚本：

```bash
WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html" \
node docs/collab/codex/save-durability/verify.mjs
```

### 1.3 第三轮锻造研究与配方发现套件（F01–F36，6 组一键复测）

另开终端执行（失败返回非零退出码，结果写入 `evidence/forge-summary-report.json`）：

```bash
WORLD_URL="http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1" \
node docs/collab/gemini/world/tests/run-forge-all.mjs
```

### 1.4 第二轮大世界 + 首轮差异 01–08 回归套件（W01–W48，9 组一键复测）

（`check-batch5.mjs` 与 `check-batch8.mjs` 已取消 `5180` 端口写死，自动从 `WORLD_URL` 保留 `origin + pathname` 并仅剥离 `noEnemies` 参数，支持任意空闲端口单服务复测；`cdp-touch.mjs` 已区分 `[URL_UNREACHABLE]`、`[APP_ERROR]`、`[ELEMENT_MISSING]` 诊断错误。）

```bash
WORLD_URL="http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1" \
PROTO_URL="http://127.0.0.1:5181/docs/collab/gemini/index.html" \
node docs/collab/gemini/world/tests/run-all.mjs
```

## 2. 单独复测主工程、地形基线与局部语法检查

```bash
# 主工程原有单元测试与正式构建（均未被原型改动）
npm test && npm run build

# 新入口 ESM 静态语法与纯计价规则（8例+未成形）检查
for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f" || exit 1; done
node -e "import('./docs/collab/gemini/world/src/pricing.js').then(m => console.log('evaluateFeatherOrder OK:', typeof m.evaluateFeatherOrder))"

# 导出全部 9 份可编辑 SVG（含 5 把中文命名羽锋剑）
node docs/collab/gemini/art/export-svgs.mjs
```

## 3. 分批脚本一览

| 脚本 | 覆盖编号 | 实测内容 |
|---|---|---|
| `run-city-life-all.mjs` | L01–L15 | P00 王都回访总入口：串行运行 `check-city-life-b1..b4.mjs`（默认无参数开真敌入口，失败返回非零退出码） |
| `check-city-life-b1.mjs` | L01–L04 | 纯 Node 只读事实单测：`orderId+itemId+ledgerId` 校验、`ROOMS.md` 两室状态与空白/交件样本、同号不同剑碰号免疫、断链/冲突/布尔残标降级、续单不替换首单之剑及重复读取零突变 |
| `check-city-life-b2.mjs` | L05–L08 | 城防巡哨艾琳实走与停靠、未交件普通招呼、对话暂停与关闭续走、出入店铺/切后台/重载连续、三视口双指取消与静止 0 写档 |
| `check-city-life-b3.mjs` | L09–L12 | 交剑后未见艾琳零剧透、面见艾琳幂等单条手记回访、指南开关不传送、后屋挂签双向核对、订金续单在手/退还/结清与大公会合作状态区分、4 处重载节点与 `cityLife` 单键小增量及 0 静止写档 |
| `check-city-life-b4.mjs` | L13–L15 | 双人纯新档无参真敌路线（正向艾拉打重12木柄剑→艾琳→后屋挂签→格雷文→重载→续单；反向莱恩自探暂缓→未交件问艾琳→草甸活敌→打重14皮柄高钢剑→先查挂签→重载→再问艾琳验两剑不同手感→格雷文/诺拉不虚构经历）+ 三视口无遮挡检测与占位截图/轨迹导出 |
| `run-continuity-all.mjs` | C01–C15 | 王都连续性总入口：串行运行 Codex 11 项 `continuity-check.mjs` + `check-continuity-b1..b3.mjs`（全部使用默认无参数开真敌入口，失败返回非零退出码） |
| `check-continuity-b1.mjs` | C01–C04 | 空键/空白/截断/未知版本护档、写入失败显式提示、4 组空字段修复与布兰/西桥/莉雅凭据对账、冲突档保护、野外双刷新/室内往返冷却连续、双刷新点独立、杀前未拾取/拾后重载防增殖与两次自然重生、空闲 0 写档 |
| `check-continuity-b2.mjs` | C05–C08, C14 | `anchors.json` 576×576 精确往返变换、占位双邻段消费者热注册/卸载/重装零重置、门柱前后遮挡与石墙隔墙防误点、有界 LRU 缓存驱逐/过期请求丢弃/坏图与尺寸不符降级、三视口（`320×568`/`390×844`/`844×390`）触控、8 张前进/折返占位截图与逐帧输入轨迹 |
| `check-continuity-b3.mjs` | C09–C13 | 两条全新无参真敌自由路线（Route A 艾拉修剑→格雷文→诺拉→暂缓梅芙→重载→真实锻造交小公会收据并验证门头铁徽变化；Route B 莱恩先探小巷→出北门击杀重载冷却→回城选另一种答复→自由去北境岔口）+ 独立隔离的 B 级老档跳过冷遇检验 |
| `run-rework-all.mjs` | R01–R24, S1–S2 | 返工与补修总入口：串行运行 `order-check.mjs`（43/43）、`check-rework-b1..b6.mjs` 与 `check-save-durability.mjs`（含普通开敌实测） |
| `check-save-durability.mjs` | S1–S2 | 异常版本/损坏 JSON 临时试玩逐字护档、`SecurityError`/`QuotaExceededError` 降级、普通新档/可修复 `bag.slots:null` 正常写档；普通开真敌实走磨损跨重载保留与王都安全区修复、两剑切换不串写、0 耐久钝剑不自动回满、空手 `Infinity`、火山双倍损耗、布兰护车 0 莉雅磨损及 6.2 秒空闲 0 写档保护 |
| `check-rework-b1.mjs` | R01–R04 | 零黄金与零锤压印拦截、原子压印与两步寄售确认、精确有理数羽钢 138 金柜台实收、商驿买够 10 金交付塞文 `sold:savin`（580 金）与结清票撤离炉前 |
| `check-rework-b2.mjs` | R05–R08 | 开真敌野外击敌拾钱/矿/剑同步入账、仓库+行囊互斥消耗（矿洞 4 秘银造燕返归 0）、双满包铜扣待领与洞内溢出拾取/血量重载保留、商驿满包拒扣与两批 84 金 FIFO 单笔 42 金成本、芬恩熟方门槛与防连点 |
| `check-rework-b3.mjs` | R09–R12 | 半炉 55% 全状态（柄/留脊/内折/淬火/开刃）重载续打、失焦取消蓄力不离线降温、`bag.slots:null` 错型档零崩溃保资产、锁格冲突三选与撤回、新档四页零泄题、简易校刃实改旧剑、淬火→开刃两段式教学 |
| `check-rework-b4.mjs` | R13–R16 | 开真敌艾拉穿戴 `sw-shelf-pref` 出店/遭遇/重载统一战斗数值、同坯对照与 3 人 × 3 剑（12s/90s）全表、Claude CSS 主题实消费与 `swallow_return` Canvas 渲染器实调用、室内柜台背面 LOS 拦截、莉雅无瞬移、面板远程断绳拦截、过桥不误标河湾已到访、布兰护车零莉雅磨损 |
| `check-rework-b5.mjs` | R17–R20 | 双路线普通开敌新档完整端到端（Route A 莉雅燕返通车即刻入记→返修引荐→试刀；Route B 先西桥→布兰护车→铁炉互助会三段真实订金预收/退款/抵扣/大公会推辞与接单→停下权利与手记钉草图） |
| `check-rework-b6.mjs` | R22 | 四视口（`320×568`/`375×667`/`390×844`/`844×390`）真坐标触控（纸票/铁砧/手记/行囊滑出+双指+取消/设置暂停/切后台恢复）、`reduceFlash` 与 `skipAnim` 实效、开真敌 J1–J4 回放样本与移动/桥战/切场帧耗时及零 DOM 泄漏采样 |
| `check-forge-b1.mjs` | F01–F06 | 新手单剑入口（隐藏盔甲/附魔/锁表）、四行可折叠牛皮纸小票、十格配料实时预览/撤回/换轻提示、重剑下限 `tooLight`、公会寄售/自佩/货架单归属、触屏回城 |
| `check-forge-b2.mjs` | F07–F12 | 轻剑/破甲剑独立轮廓、点按轻修 vs 蓄力重锤、帮助停表与回炉/纠偏、重16不可无损变12、淬火/开刃与单条下一锤提示、单一暴击表、同坯两剑固定序列试刀 |
| `check-forge-b3.mjs` | F13–F18 | 12 材/11 样例/8 合金表、`starChimeSteel` 仅查表不开放、老档补领铜料、三条合金熔炼守恒、十格锁位与手记预设、白羽三种截然不同达标解、铁剑 vs 秘银维修费差 |
| `check-forge-b4.mjs` | F19–F24 | 无前置线索独立锻出「燕返」+ 事后补听线索、两条不同原理配方通过与负例拒绝、关发光可辨独有反翼轮廓、复打不重奖与品级/评级分离、预设词起名换掌柜跨重载不丢、三人试刀差异 |
| `check-forge-b5.mjs` | F25–F30 | 全界面零好感数字、格雷文公会试刀会拒绝/落败给线索/首胜+60金/再胜不重奖、小公会三阶段成长、城卫护臂延迟+三锤自然解锁防具、学徒仅打熟方禁偷做隐藏剑、五分流水账本、出门钉目标跨重载保留 |
| `check-forge-b6.mjs` | F31–F34 | Claude 美术对接契约 `window.__CLAUDE_ART_HOOKS__` 与 3 处可跳过非阻塞表现接口、四视口（`320×568`/`375×667`/`390×844`/`844×390`）四键底栏与触屏越界/切后台恢复、旧第二轮存档升级迁移/锻造中途草稿恢复/坏档降级/不改其余键 |
| `check-batch1.mjs` | W01–W06 | 选角执照、可走动铁匠铺、真实 `WorldSim` B1–B3 阻挡、`touchCancel` 清零、实机触控 J1 全程轨迹 |
| `check-batch2.mjs` | W07–W12 | 竖屏地图占比 ≥80%、朝向与隔墙交互、公会诺拉称呼、布兰首单+15金/挂牌/离店/同行、拔剑收剑 |
| `check-batch3.mjs` | W13–W18 | `evaluateFeatherOrder` 8例+未成形、铁砧三段锻打、五品试看片不改真品、换掌柜夹具炉印不变、连点重载不重付、布兰重剑 |
| `check-batch4.mjs` | W19–W24 | 西桥双会话（莉雅/布兰冲突路线）、实景驱狼与途中离场、刀锋割绳与车轮过桥、三处读档、回店三锤修护手门禁 |
| `check-batch5.mjs` | W25–W30 | 侧路木箱、风车村米拉铜扣安全格与修水槽、东木桥与青石矿洞（含洞内重载与不触发王都入库）、羊皮图不传送、实触 J2/J3/J4 与带敌人实走 |
| `check-batch6.mjs` | W31–W36 | 8 格分页与缩容防丢物、拖出/取消/双指中断后连续重拖不走人、4/5+3 满包地面留 2 持久不增殖、统一流水账本 +72 |
| `check-batch7.mjs` | W37–W42 | 公会 D→C→B 乱序补记、河湾商驿商队实付采购 -42 金、溪村复购 +110 金、学徒芬恩缺料/取消/重载/须出城代班、第二把剑自佩与四处世界变化 |
| `check-batch8.mjs` | W43–W47 | 专用存档续玩/坏数据降级/禁用存储纯内存试玩（比对其余键未改）、四视口实坐标触控与减弱闪光/跳过动画、12 次切场景与切后台帧耗时/泄漏审计 |
| `../../tests/run-all.mjs` | W36 | 首轮独立入口全 8 组回归（含开店批次与首轮差异 01–08 逐项断言） |

## 4. 平台与未验项声明

- 全部浏览器实测均在桌面无头 Chromium 通过 Chrome DevTools Protocol (`Input.dispatchTouchEvent`) 模拟触屏完成；**未在 iOS/Android 真机或 B 站 Toy 容器实测**。
