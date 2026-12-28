# 《炉印与远征》P00 王都回访与人物行动交付记录（L01–L16）

> **边界与定位声明**
> - **仓库与分支**：`maoka36/game` · `gemini/p00-city-life`
> - **上轮 `gemini/world-continuity` 最终 SHA**：`24d58a8de96c93366249ab941bce0687c528e125`（原上轮分支保持零改动）
> - **本轮合并基线 SHA**：`1bb2a2db0cbc1278978dc884b80ed8d5d9b23859`（已核对同时继承 `964b20d` 与 `24d58a8`，`behind_by: 0`）
> - **通过全部回归的受测代码 SHA**：
>   - 远端：`b0635ef5a8bf3612c23db0de2c48fc5e55df34d6`（本地一致代码树：`e224a5298baf9c5bc4d96c6e22800a610484a3be`）
> - **改动边界**：仅修改 `docs/collab/gemini/world/` 下独立原型源码、测试、轻量证据与协作文档，以及 `AI_AGENT_HANDOFF.md` 末尾新增交付节。主工程 `src/`、`tests/`、`package.json`、`package-lock.json`、`index.html`、首轮入口、`docs/collab/feather.json`、`docs/collab/world-routes.json`、`docs/collab/codex/`、`docs/collab/p00/`、正式存档 `forge-squad-v1`、`gemini_feather_proto_v1`、Claude 目录与历史 ZIP 均 **零改动**。
> - **美术与平台声明**：本轮艾琳巡哨骑士、王都占位陈设及 `evidence/city-life-*.png` 均为 **Gemini 占位稿（非 Claude 终稿精细像素美术）**；全部浏览器测试均在 **macOS 桌面无头 Chromium（CDP `Input.dispatchTouchEvent` 模拟触控）** 完成，**未在实体 iOS/Android 手机或 B 站 Toy 容器实测**；本记录不代 Codex 签最终验收。

---

## 1. L01–L16 逐项落地摘要

| 批次 | 编号 | 核心实现与核验要点 | 涉及文件 |
|---|---|---|---|
| **Batch 1** | **L01–L04** | 核对 `order-small-guild-01`（签收人 `hark`、执用人 `eileen`）实事；新增纯只读模块 `src/city-life-facts.js` 以 `orderId + itemId + ledgerId` + 买家/持用人/出售归属三重校验（免疫 `receiptNo` 碰号与仅布尔残标，断链/冲突保守降级，零状态突变）；按 `ROOMS.md` 输出 `royal-hall/register`（`plain \| pencilled`）与 `lamp-backroom/rack`（`empty \| delivered`）及空白/交件样本，挂载至 `window.__CLAUDE_ART_HOOKS__` 与占位街区绘制；新增 `tests/check-city-life-b1.mjs` 全覆盖 11 大类边界 | `src/city-life-facts.js`, `src/state.js`, `src/art-theme.js`, `src/scene-registry.js`, `src/renderer.js`, `src/main.js`, `tests/check-city-life-b1.mjs` |
| **Batch 2** | **L05–L08** | 新增数据驱动巡哨 `src/city-patrol.js`（艾琳 3 个开阔停靠点 `(1060,3310) ↔ (1175,3315) ↔ (1220,3220)`，不堵门不穿墙、受 `isSightBlocked` 隔墙拦截、对话暂停并面向玩家、关窗续走、纯模拟时钟 0 静止写档）；交件前普通招呼，交件后 `renderer.js` 以 `drawWeaponUnifiedCanvas` 真绘所交之剑并挂腰间标识，主动交谈按实录重量/握柄/工艺输出针对性手感反馈；更新梅芙（后屋只读挂签检视）、格雷文（区分候补簿 `plain`/`pencilled`/老档且不虚构经历）、诺拉（仅提亲历之事）；新增 `tests/check-city-life-b2.mjs` | `src/city-patrol.js`, `src/world-engine.js`, `src/renderer.js`, `src/chapter1-overlays.js`, `src/npc-overlays.js`, `src/main.js`, `tests/check-city-life-b2.mjs` |
| **Batch 3** | **L09–L12** | 首次面见佩剑艾琳后才向既有手记写入 1 条幂等回访（签收人哈克/执用人艾琳/作品/炉印/原收据，无提前剧透、无第二任务面板、多次询问/重载不重复）；支持先艾琳后后屋或先后屋后艾琳双向核对，手记与地图均提供可随时关闭的不传送指南；接入 `order-small-guild-deposit-01`（订金在手/退还取消/结清）与 `order-big-guild-coop-01`（引荐/暂辞/接受/结清），后屋可见续单变化且永不替换首单之剑；实测单键 `gemini_world_v1`、`cityLife` 增量仅 `286 B`、静止 0 写档；新增 `tests/check-city-life-b3.mjs`（含 4 处重载节点） | `src/notebook-overlay.js`, `src/map-overlay.js`, `tests/check-city-life-b3.mjs` |
| **Batch 4** | **L13–L16** | 新增双人纯新档无参数真敌正反向路线测试 `tests/check-city-life-b4.mjs`（正向艾拉：格雷文→诺拉→梅芙→打制重12木柄剑→艾琳→后屋挂签→格雷文→重载→真实订金续单；反向莱恩：绕行自探暂缓→未交件问艾琳→出北门打真敌→打制重14皮柄高钢剑→先查后屋挂签→切后台重载→再问艾琳验两剑差异反馈→核对格雷文/诺拉不虚构经历 + 三视口无遮挡检测）；修复横屏 `844×390` 手记滚动区裁切并优化艾琳巡哨至喷泉北侧开阔大道；新增 `tests/run-city-life-all.mjs`、Codex 一页接入说明 [CODEX_CITY_LIFE_HANDOFF.md](CODEX_CITY_LIFE_HANDOFF.md) 与独立试玩包 `world-city-life-preview.zip` | `tests/check-city-life-b4.mjs`, `tests/run-city-life-all.mjs`, `evidence/city-life-*.png`, `evidence/city-life-trace.json`, `CODEX_CITY_LIFE_HANDOFF.md`, `CITY_LIFE_PROGRESS.md`, `world-city-life-preview.zip` |

---

## 2. 两把不同合格剑实测差异反馈（L06 / L13 / L14 实录）

来自两次独立全新无参数开真敌试玩（原始记录见 `evidence/city-life-trace.json`）：
- **Route A（艾拉 · `order-small-guild-01`）**：`2 钢 + 8 铁` · 重 `12` · 木柄 · `晨炉·短锋`（`sw-forged-my6ml3k4-7e0`，收据 `OD-5566`，流水 `led-2`）
  - 艾琳反馈（`balanced + wood`）：“哈克队长签收配发下来的正是你打的这把「晨炉·短锋」（炉印 艾拉·燕羽炉印）。分量压在 12，配着城防盾格挡再反手削击正好趁手，木柄握着干爽不黏手，下雨天巡街也省得打理。”
- **Route B（莱恩 · `order-small-guild-01`）**：`4 钢 + 6 铁` · 重 `14` · 皮缠柄 · `夜航·破甲`（`sw-forged-my6mmfcn-nlz`，收据 `OD-7288`，流水 `led-3`）
  - 艾琳反馈（`sturdy + leather + high_steel`）：“哈克队长签收配发下来的正是你打的这把「夜航·破甲」（炉印 莱恩·燕羽炉印）。重 14 的厚实身板压得住冲撞，夜里守门握着心里踏实，皮缠柄咬手防滑，戴手套出汗也抓得稳，多掺了精钢，剑身挺括耐耗。”

---

## 3. 完整复验命令与退出码（干净独立工作树 `b0635ef`，单 Vite `127.0.0.1:5180`）

启动服务（终端 1）：
```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5180 --strictPort
```

执行校验（终端 2，`export WORLD_URL=http://127.0.0.1:5180/docs/collab/gemini/world/index.html`）：

| # | 命令 | 结果摘要 | 退出码 |
|---|---|---|---|
| 1 | `git diff --name-only baseline-p00-merge -- src tests package.json package-lock.json index.html docs/collab/feather.json docs/collab/world-routes.json docs/collab/gemini/index.html docs/collab/codex docs/collab/p00` | `0` 个受保护文件被修改 | `0` |
| 2 | `for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f" \|\| exit 1; done` | 全部 ESM 模块语法有效 | `0` |
| 3 | `npm test` | 主工程 4 文件 **37/37** 通过 | `0` |
| 4 | `npm run build` | 主工程 `tsc --noEmit && vite build` 0 错 | `0` |
| 5 | `node docs/collab/codex/rework/order-check.mjs` | **43/43**（0 失败） | `0` |
| 6 | `node docs/collab/codex/save-durability/verify.mjs` | S1 + S2 **2/2** `pass:true`（`68 -> 67 -> 67`） | `0` |
| 7 | `node docs/collab/gemini/world/tests/run-city-life-all.mjs` | **4/4** 全通过（B1 单测、B2 巡哨/3视口/0写档、B3 四重载/手记/续单 `cityLife=286B`、B4 双人无参真敌正反向路线与两剑差异反馈） | `0` |
| 8 | `node docs/collab/codex/continuity/continuity-check.mjs` + `check-continuity-b1..b3.mjs` | Codex **11/11** 全绿（`meadow-reload 31->30->30->30`, `gold 93`, `dur 65`）+ `Continuity-B1..B3` **3/3** 全绿 | `0` |
| 9 | `node docs/collab/gemini/world/tests/run-rework-all.mjs` | **8/8** 全通过（含 `Order-Check-43`、`Rework-B1..B6` 帧耗 `~16.4ms` / DOM 增量 `0`、`Save-Durability-S1-S2` 含 6.2 秒空闲 0 写档） | `0` |

> **基线已知波动如实报告（L15）**：在干净副本连跑 `run-continuity-all.mjs` 时，既有基线脚本 `docs/collab/codex/continuity/continuity-check.mjs` 的 `meadow-reload` 用例因受保护主工程 `src/sim/data.ts` 中 `sp_m2 (1210, 2820)` 距北门路点 `(1100, 2990)` 仅 `202.5px < 210px`，在无种子活敌下偶发同死触发其自带提示 `"First kill not isolated, rerun the live route"`（本轮中该既有波动复现 2 次，复跑即 11/11 通过；本次未改动主工程与 Codex 脚本，**无新增回归问题**）。

---

## 4. 占位实机证据与独立试玩包

- **占位截图（非 Claude 终稿）**：
  - `docs/collab/gemini/world/evidence/city-life-eileen-patrol.png`：喷泉北侧石道上艾拉遇见佩带自打木柄巡防剑的巡哨艾琳与底部情境按钮。
  - `docs/collab/gemini/world/evidence/city-life-maeve-rack.png`：面包房后屋梅芙与展开的 `lamp-backroom/rack`（`delivered`）挂签核对面板。
- **输入与节点轨迹**：`docs/collab/gemini/world/evidence/city-life-trace.json`（含 Route A / Route B 各节点 `orderId / itemId / ledgerId / receiptNo / makerMark / buyerId / wielderId / gold / pos` 及两剑反馈对比）。
- **独立试玩包**：`docs/collab/gemini/world/world-city-life-preview.zip`（156 KB，根目录仅含 `index.html` 与 `assets/index-CDsAkHoK.js`，已按 `python3 -m http.server 5196` 在 HTTP 子路径 `/subpath-p00/index.html` 三视口实测画布、盖章、出门、`__CLAUDE_ART_HOOKS__` 挂点、艾琳对话与刷新保留，0 报错；未覆盖历史 ZIP）。
- **可复现构建命令**（仓库根目录运行）：
  ```sh
  node --input-type=module <<'JS'
  import { build } from 'vite';
  import { resolve } from 'node:path';
  await build({
    root: resolve('docs/collab/gemini/world'),
    configFile: resolve('vite.config.ts'),
    publicDir: false,
    build: { outDir: resolve('/tmp/world-city-life-build'), emptyOutDir: true },
  });
  JS
  (cd /tmp/world-city-life-build && zip -qr world-city-life-preview.zip index.html assets)
  ```

---

## 5. 最短人工试玩路线（约 3 分钟）

1. 无痕浏览器打开 `/docs/collab/gemini/world/index.html`（无查询参数）→ 选艾拉盖章开业 → 店内三锤帮布兰修断剑（`+15` 金）。
2. 出门到金狮门阶问格雷文（候补簿变 `pencilled`）→ 阶下水沟拾退单听诺拉指路 → 经巷口到面包房后屋见梅芙（点「查看挂签详情」确认此时为 `empty`，再点接下互助会引导）。
3. 回铺柜台切至「铁炉互助会」领票 → 铁砧实打一把木柄剑（如 `晨炉·短锋`）→ 柜台交付收款。
4. 出门到喷泉北侧石道偶遇佩带自打之剑的巡哨艾琳（观察其腰间挂签、手中实剑及针对重量/木柄的手感评价，自动写入 1 条手记回访）→ 按手记/指南走回面包房后屋点「查看挂签详情」（`delivered`，核对同一把剑/同一收据/哈克签收/艾琳执用）→ 回金狮门阶听格雷文克制记下小铺实绩。
5. 回铺柜台可在「互助订金单」预收 `+35` 金订金并打制交付第二把剑，折返后屋确认续单入册且首单挂签原件未被替换。

---

## 6. 未验证边界与下一步建议

1. **硬件与容器未测**：仅在 macOS 桌面无头 Chromium CDP 模拟触控下实测，**未在实体 iOS/Android 手机、`file://` 直开或 B 站 Toy 容器内测试**。
2. **正式室内与像素终稿待合流**：本轮未接入 Claude 第七轮两座室内成图与坐标；下一步由 Codex 按 `CODEX_CITY_LIFE_HANDOFF.md` 与 `docs/collab/p00/ROOMS.md` 将 `royal-hall/register` 与 `lamp-backroom/rack` 接上 Claude 室内叠层与门点。
