# 《炉印与远征》补修单 · 保住原档，记住每一剑的磨损

从 `maoka36/game` 的 `gemini/save-durability` 最新提交直接开工。该分支继承 Gemini 六批交回版本 `e301e746d8ca8e7e198fd206b310d3a9cc2ec8a3`，已补入任务单、独立检查和旧版试玩包。禁止把工作区退回到这个基线。先看当前分支、未提交工作和最新差异。已有同名分支时先核对历史，必要时使用独立工作树，保留别人的改动。

这次只修 S1、S2，补上自动化和交回记录。两项连续完成，按项提交，常规推送本分支。不要重做 R01–R24。保留摇杆大世界、铁匠手记、锻造手法、交易与公会进度。精细像素风由 Claude 并行制作，保留 v1.1 美术接口和现有交互，不做美术或平衡重设。Codex 负责整合验收。

## 直接复现

工作范围为 `docs/collab/gemini/world/` 的原型实现、测试和必要交接。下文的 `src/` 与 `tests/` 均相对这个目录。根项目只读作依赖，保留主游戏、正式存档 `forge-squad-v1`、旧入口、共享数据、锁文件、Codex 检查和对照包。不要切换或推送 main、历史分支、Claude 分支，不强推、不合并、不部署。项目协作记录遵循根目录说明。

使用 Node 24 和本机 Chrome 或 Chromium。仓库根目录安装依赖并启动服务。

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5180 --strictPort
```

另开终端回到仓库根目录。macOS 使用默认 Chrome 即可，Linux 可设 `export CHROME_BIN=/usr/bin/chromium`，按实际路径调整。检查使用新建的临时浏览器目录。普通试玩和这两个用例均保持敌人开启。

```sh
export WORLD_URL=http://127.0.0.1:5180/docs/collab/gemini/world/index.html
node docs/collab/codex/save-durability/verify.mjs
```

原版退出码应为 1，输出具体数值见 [baseline.json](codex/save-durability/baseline.json)。若输出 `error` 或缺少两个用例，优先排查启动、端口及页面异常。修完后同一检查必须两项为 true 并退出 0。请在原型测试目录增加独立回归，接入现有测试入口，保留所有有效断言。

## S1　临时试玩保护原档

**复现**　在隔离环境向原型键 `gemini_world_v1` 写入原文 `{"version":123,"gold":711,"named":"test"}`。进游戏时原文尚在，界面提示临时进度。点击营业执照盖章后，同键变成版本 1、80 金。刷新后仍丢失。旧检查只覆盖启动和其他键。

**目标**　不认识的版本和无法安全解析的原文都要保留。让玩家能盖章、走动、锻打和看提示，临时状态不得写回原键。提示说明本次临时进度能否保存。可靠方案是对状态读写统一设保护，临时进度只在内存中运行。不能只屏蔽首次盖章或一处定时器。不得自动删除、重置、改写原文或以备份替代保留原键。没有明确的玩家重置动作时，退出、刷新和重新进入后原文逐字相同。无需新增清档功能。

**定位与自测**　查 `src/state.js` 中的 `loadWorldState`、`saveWorldState`、`mutateWorld`、`recordCash` 与重置路径。用不兼容版本、损坏 JSON、不可用存储和写入异常分开验证。另验首次开局和正常 v1 档照常保存，`bag.slots=null` 的可修复旧档保留余额、作品和进度。用一个独立哨兵键确认其他数据不变。触发移动超过自动存档周期、一次真实经济变化、刷新重进。不要把试玩成功和保护原档混为同一个断言。

## S2　野外伤害和磨损落到同一把剑

**复现**　新档正常开业，行囊装备 `sw-shelf-pref`。独立脚本将测试引擎定位到野外 (960, 2860)，真实出手后耐久由 68 降到 67，原地保存并重建引擎回到 68。该用例属于引擎定位，另做一次玩家摇杆出门实战并刷新页面的测试，不新增玩家传送入口。

**目标**　按实际物品 ID 同步耐久。野外磨损后，物品、领队和读档结果相符，示例为 68 → 67 → 67。保留现有地区消耗、钝刃、实际回城磨修和西桥护车规则。旧剑没有耐久字段时合理初始化，已为 0 的剑不能回满。穿脱、换剑、进出非维修场所、读档和切换持有人都不能凭空修好或转移损耗。只扣实际出手者的剑，同一击不能重复扣。保持经济、攻击、暴击与掉落算法不变。

**定位与自测**　查原型 `src/world-engine.js` 的 `syncEquippedStats`、`stepOverworld`、西桥结算和保存时机。根项目 `src/sim/world.ts` 在攻击时改领队 `wdur`，原型读的是作品 `currentDurability`。处理站定攻击、战后立即刷新、耐久为零、无武器、换两把剑、莉雅持剑但布兰护车、返回确有磨修的据点等情形。保留补丁 77b1393 的空闲保护，避免每帧写档。通车后静止 6 秒无持续写入，继续移动能保存，45 金赏金与记忆各一次。

## 交付

按 S1、S2 分开记录失败前和修复后结果。新档普通路线、注入测试档和引擎定位分别标明，未测真机就如实写。测试会重写证据，在干净副本运行，不提交临时档案、截图堆、缓存或依赖。保留失败日志，修复后再全测。以下命令在同一候选提交、同一服务下串行运行，检查每条退出码。

```sh
npm test
npm run build
node docs/collab/codex/rework/order-check.mjs
node docs/collab/codex/save-durability/verify.mjs
tests=docs/collab/gemini/world/tests
export WORLD_URL=http://127.0.0.1:5180/docs/collab/gemini/world/index.html
node "$tests/run-rework-all.mjs"
export WORLD_URL='http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1'
export PROTO_URL=http://127.0.0.1:5180/docs/collab/gemini/index.html
node "$tests/run-forge-all.mjs"
node "$tests/run-all.mjs"
```

在 `docs/collab/gemini/world/SAVE_DURABILITY_PROGRESS.md` 写清原因、改动、关键实测数值、平台、命令、退出码、剩余问题与接口变化。回报分支、最终远端完整 SHA、受测代码 SHA 和最短试玩路线。仅收到离线源码包时可直接解压工作，无法推送就交可应用补丁和新增文件，说明限制，不虚报上线或验收。旧版 [试玩包](https://github.com/maoka36/game/blob/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/collab/codex/save-durability/world-e301e74.zip) 仅供对照。构建说明见[包体说明](codex/save-durability/README.md)。
