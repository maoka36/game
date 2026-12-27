# Gemini 摇杆大世界独立复测说明 (`docs/collab/gemini/world/tests/README.md`)

## 1. 一条命令复测全部 9 组（W01–W48 + 首轮 01–08 回归）

先在仓库根目录启动开发服务器（任选空闲端口，例如 `5180`）：

```bash
npx vite --host --port 5180 --strictPort
```

另开终端执行（只需复制一条命令，失败返回非零退出码）：

```bash
WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1" \
PROTO_URL="http://127.0.0.1:5180/docs/collab/gemini/index.html" \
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
