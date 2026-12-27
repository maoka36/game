# Gemini 第二轮独立试玩进度 · 铁匠亲自走到西桥 (`docs/collab/gemini/world/PROGRESS.md`)

- **分支**：`gemini/world-exploration`（基线 `146f9b5`）
- **唯一可玩入口**：仓库根运行 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`（默认正常带敌人；自动化路网隔离测试可加 `?noEnemies=1`）
- **首轮兼容入口**：`/docs/collab/gemini/index.html`（已全量修复首轮复核差异 `01–08` 并补齐 9 份可编辑 SVG）
- **存档隔离**：新入口只读写 `gemini_world_v1`，绝不写入主游戏 `forge-squad-v1` 或首轮 `gemini_feather_proto_v1`，绝不调用 `localStorage.clear()`

## 1. 八批 48 项（W01–W48）实测进度表

| 批次 / 编号 | 状态 | 入口 / 复现步骤 | 实测数据与证据 | 阻塞 / 备注 |
|---|---|---|---|---|
| **第一批 W01–W06** | ✅ 通过 | 选艾拉盖章 → 铺内推摇杆向南推门到王都 `(895,3430)` → 北门/草甸 → 西桥粮车 `(550,2340)` → 步行过桥到河湾商驿 → 原路回铺 | `check-batch1.mjs` 全绿：B1/B2/B3 阻挡精确通过，J1 全程 18 路点 196 次真实 CDP 触控采样通过，零报错；证据：`evidence/j1-touch-trace.json`、`b1-shop-ella.png`、`b1-west-cart.png` | 无阻塞；已验 `touchCancel` 清零与二次进入续玩 |
| **第二批 W07–W12** | ✅ 通过 | 选苏菲 → 验竖屏地图占比 ≥80% → 铺内修布兰断剑(+15金只付一次/挂招牌/离店/同行) → 走入公会找诺拉叫对名字并出回门口 `(1310,3430)` → 验拔剑/收剑 | `check-batch2.mjs` 全绿，零报错；证据：`evidence/b2-guild-nora.png` | 无阻塞；朝向+隔墙可达交互与莉雅离镜路径推进 |
| **第三批 W13–W18** | ✅ 通过 | `evaluateFeatherOrder` 8 例+未成形区分 → 铁砧试坯/三段锻打/回炉/纠偏/压印 → 五品试看片不改真品 → 夹具切艾拉卖莱恩手打轻剑仍保留 `莱恩·燕羽炉印` → 连点重载不重付 → 打六钢四铁重剑交布兰 | `check-batch3.mjs` 全绿，零报错；已导出 9 份可编辑 SVG (`art/svg/` + `art/export-svgs.mjs`)；证据：`evidence/b3-forge-anvil.png` | 无阻塞；覆盖首轮 #05/#06/#07 约束 |
| **第四批 W19–W24** | ✅ 通过 | 双会话：① 莉雅路线（未通车禁止提前修护手 #04 → 跟莉雅到桥 → 割绳前读档 → 驱狼与途中离场 → 刀锋割绳 → 过桥中读档续行通车 +45 金只付一次 → 通车后读档 → 回店三锤修护手且重载不重复）；② 布兰冲突路线（莉雅已买剑但由携重皮剑布兰护车通桥） | `check-batch4.mjs` 全绿，零报错；布兰路线记录 `escortActual=bran` + 确切重皮剑/炉印(#03/#06) 且不误触莉雅维修(#04)；账本 `80+15+138+45=278` 精确守恒；证据：`evidence/b4-west-bridge-battle.png` | 无阻塞；补料估值 `92→84`、车辙与往返商队已生效 |
| **第五批 W25–W30** | ✅ 通过 | 未接单直走侧路木箱 → 羊皮图点地名只设方向不传送 → 风车村米拉首次铜扣提示安全格、修水槽转动+65金+6钢只发一次 → 未通西桥走东木桥到矿营采露头 → 进青石矿洞采左稳/右险两脉、洞内重载原坐标、回矿营不触发王都入库 → 实触跑完 J2/J3/J4 与带敌人实走 | `check-batch5.mjs` 全绿，零报错；证据：`evidence/j2-touch-trace.json`、`j3-touch-trace.json`、`j4-touch-trace.json`、`b5-mine-cave.png`、`b5-parchment-map.png` | 无阻塞；J3 验证二次见车仍为同一辆车 (`tripNo=1`) |
| **第六批 W31–W36** | ✅ 通过 | 8 格分页行囊：第 12 格秘银与安全格铜扣经拖出/取消/双指中断后连续重拖互换（不走人、清浮层）→ 缩 8 格先拒绝防丢物 → 安全转存缩容再扩 12 重载各一 → 满包 4/5+3 装 1 留地 2 离镜返场不增殖 → 售货架剑 +72 同步统一流水账本 → 旧入口 `run-all.mjs` 全 8 组含 `#01–#08` 回归 | `check-batch6.mjs` 全绿 + 首轮 `docs/collab/gemini/tests/run-all.mjs` 8/8 全绿，零报错；证据：`evidence/b6-bag-paged.png`、`b6-ledger.png` | 无阻塞；首轮差异 `01–08` 在新旧两入口均已回归通过 |
| **第七批 W37–W42** | ✅ 通过 | 自打第二把六钢四铁皮柄重剑并自佩出城 → 先通西桥再访风车村乱序完成 → 河湾商驿实付采购精钢 ×4（-42 金、商队班次 1→2）→ 米拉溪村复购交货（+110 金，核对实付 vs 自采估值）→ 进公会格雷文乱序补记 D→C→B → 学徒芬恩缺料说明/授权/取消退料/重载不重扣/须出北门再回店验收（+58 金） | `check-batch7.mjs` 全绿，零报错；账本 `final gold=331` 精确守恒，招牌/车辙/风车/商队/学徒 4+ 处世界变化均可见；证据：`evidence/b7-mira-reorder.png` | 无阻塞；不覆盖正式游戏勋章 |
| **第八批 W43–W48** | ✅ 通过 | `gemini_world_v1` 正常续玩/坏 JSON 降级/禁用 `localStorage` 纯内存试玩（比对 `forge-squad-v1` 与 `gemini_feather_proto_v1` 字节未改）→ 4 视口（`320×568`/`375×667`/`390×844`/`844×390`）实坐标触控与减弱闪光/跳过动画 → 带敌人 12 次切场景+4 次切后台帧耗时/泄漏审计 → 总脚本 `world/tests/run-all.mjs` 9/9 全跑 + 主项目 `npm test` & `npm run build` | `check-batch8.mjs` 与总脚本 `world/tests/run-all.mjs` 全绿；主工程 4 文件 37/37 全绿、生产构建零错；证据：`evidence/b8-viewport-320.png`、`b8-landscape-844x390.png`、`perf-and-ledger-report.json`、`summary-report.json` | 未上 iOS/Android 真机或 B 站 Toy 容器（已显式标注） |

## 2. 组件接入表（W48 交付清单）

| 模块路径 | 职责 | 直接依赖 | 替换模拟数据的位置 | 接入风险与注意事项 |
|---|---|---|---|---|
| `world/src/state.js` | 单一进度快照 (`gemini_world_v1`)、单归属 `items` 注册表、统一现金流水 `recordCash()` 与守恒校验 | 无外部依赖 | `createDefaultWorldState()` 内初始金币(80)、初始材料与现货剑；后续替换为正式存档适配层 | 正式接入时切勿同时触发旧版回城自动入库与手工入库，须保留 `refId` 幂等防重付 |
| `world/src/pricing.js` | 白羽订单唯一计价入口 `evaluateFeatherOrder(order, item)`（含 `unformed` 与 `tooHeavy` 区分） | 无（纯函数） | 后续可直接用 Claude 独立规则包 `evaluate(order, item)` 替换导出函数 | 务必保持 `formed === false` 返回 `unformed` 而非 `tooHeavy` |
| `world/src/joystick.js` | 360° 虚拟浮现摇杆（触屏/指针/WASD，支持 `touchcancel`/`blur`/`visibilitychange` 清零） | 无（纯 DOM） | 无需替换 | 真机多指边缘手势与 iOS Safari 橡皮筋滚动需上真机二次实测 |
| `world/src/interiors.js` | 可走动室内与矿洞布局（铁匠铺/公会/青石矿洞）及轴分离 AABB 碰撞与防弹回门点 | 无（纯数据与几何） | 室内坐标与 NPC 锚点可按正式美术比例微调 | 门点 `entrySpawn` 与 `exitPoint` 须保留 ≥30px 缓冲并配合 `doorCooldown` 防反复弹回 |
| `world/src/world-engine.js` | 包装真实 `src/sim/world.ts` (`WorldSim` + `Forge` + `newSave`)、西桥实景狼群与护送、NPC 路径与朝向隔墙交互 | `src/sim/{state,world,data}.ts`、`state.js`、`interiors.js` | 桥狼血量/赏金(+45)、NPC 路径坐标可接入正式剧情表 | 复用 `WorldSim` 时须经 `syncEquippedStats()` 映射掌柜属性，切勿生造未知 `HEROES` ID |
| `world/src/renderer.js` | 统一 2.5D 赛璐珞渲染器（复用 `getTerrainCanvas`/`WORLD_PROPS`/`drawProp`/`drawOutpostAuras` 及 `drawSmithCanvas`） | `src/ui/anime.ts`、`../../art/characters.js`、`world-engine.js` | 建筑招牌/旋转风车/车辙/商队视觉挂钩正式进度字段 | 单一 `<canvas>` + 单一 RAF 循环，接入主程序时注意复用同一个离屏 `terrain` 画布避免重复分配 |
| `world/src/forge-overlay.js` | 铁砧近景三段锻打（轻/重坯、冷却/帮助停表、回炉、纠偏、冻结原炉印、非变性五品试看片） | `state.js`、`pricing.js`、`../../art/weapons.js`、`../../scenes/forge-bench.js` | `BILLETS` 配方与品级阈值可替换为正式 `FORGE_ODDS` | 试看片必须只改本地 `previewReelGrade`，严禁写回真实成品 |
| `world/src/counter-overlay.js` | 柜台白羽交剑、连点幂等收据与受门禁保护的莉雅三锤回访修护手 | `state.js`、`pricing.js`、`../../art/weapons.js` | 订单列表可扩展为多顾客轮换小票 | 回访维修必须同时校验 `cleared && escortActual === 'lea' && escortWeaponId === deliveredItemId` |
| `world/src/west-bridge-overlay.js` | 西桥受困第 1 车麦查看、在场护送人选择、实时开战与通车记录 | `state.js`、`world-engine.js` | 车次赏金(+45)与补料估值(92→84)为试玩数值 | 严禁加入玩家侧强切护送人按钮；护送归因只写实际参战割绳者 |
| `world/src/explore-overlays.js` | 侧路木箱、风车溪村米拉（铜扣安全格/修水槽/复购）、矿营露头与矿洞双巷、灰烬前哨篝火、河湾商驿商队采购与到站马车、满包留地拾取 `addMaterialWithOverflow` | `state.js` | 采购价(42)、复购价(110)、矿脉产出均为试玩数值 | `addMaterialWithOverflow` 与 `pickupGroundDropByUid` 保证满包余量留地守恒，可作为正式背包 `putInBag` 迁移参考 |
| `world/src/map-overlay.js` | 北境羊皮图（真实坐标定位、未探/听说/盖印/车辙、点地名只设指南方向、到站才可乘车） | `state.js` | 地标坐标已直接对齐 `world-routes.json` | 切勿开放远程点击传送 |
| `world/src/bag-overlay.js` & `ledger-overlay.js` | 8 格分页行囊、常驻安全格、安全缩容防丢物、持久监听防幽灵重拖、统一收支总账本 | `state.js`、`../../art/weapons.js` | 售出行商价(72)与补料估值(92→84)可接正式经济表 | 拖拽事件务必在 `pointerup`/`pointercancel`/`blur`/双指/切页时全量解绑并清理浮层 |
| `world/src/apprentice-overlay.js` | 学徒芬恩备料代班（缺料说明、取消全额退料、须实走出北门回店验收、防挂机刷金） | `state.js` | 配方消耗(1钢4铁)与验收金(58)可接正式学徒表 | 仅留一次单班验证，分店/房产/商会暂留扩展点未实装 |

## 3. 局部检查命令与未验项

- **局部语法与纯计价检查**：
  `for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f" || exit 1; done`
- **一键全量回归（9 组含首轮 01–08）**：
  `WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1" PROTO_URL="http://127.0.0.1:5180/docs/collab/gemini/index.html" node docs/collab/gemini/world/tests/run-all.mjs`
- **未验项**：尚未在物理 iOS / Android 真机或 B 站 Toy 宿主容器内实测触控手感、刘海安全区与宿主存储限制。
