# Gemini 摇杆大世界独立复测说明 (`docs/collab/gemini/world/tests/README.md`)

## 1. 一条命令复测全部测试组

先在仓库根目录启动开发服务器（任选空闲端口，例如 `5181`）：

```bash
npx vite --host --port 5181 --strictPort
```

### 1.1 第三轮锻造研究与配方发现套件（F01–F36，6 组一键复测）

另开终端执行（失败返回非零退出码，结果写入 `evidence/forge-summary-report.json`）：

```bash
WORLD_URL="http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1" \
node docs/collab/gemini/world/tests/run-forge-all.mjs
```

### 1.2 第二轮大世界 + 首轮差异 01–08 回归套件（W01–W48，9 组一键复测）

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
