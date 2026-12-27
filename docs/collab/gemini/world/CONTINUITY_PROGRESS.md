# 《炉印与远征》王都连续性与第一章试做交付记录（C01–C16）

> **边界与定位声明**
> - **仓库与分支**：`maoka36/game` · `gemini/world-continuity`
> - **派工基线提交**：`437feb4ff130e32c83cc6d01c8845a54e6648d2e`（继承 `19f3178a9fddaaf12c688245bd51f9a30348cfba`）
> - **完整通过全部 10 阶段全量串行回归的受测代码 SHA**：
>   - 远端提交：`0cdfac780cbc599abe05a4faaac598e41772fa29`（本地一致代码树：`d5b7540782e4bf24ce7cef58edb3228eb56a861d`）
> - **改动边界**：仅修改 `docs/collab/gemini/world/` 下的独立原型源码、测试、轻量证据与协作文档，以及 `AI_AGENT_HANDOFF.md` 末尾新增交付节。**主工程 `src/`、`tests/`、`package.json`、`package-lock.json`、`index.html`、首轮入口 `docs/collab/gemini/index.html`、`docs/collab/feather.json`、`docs/collab/world-routes.json`、`docs/collab/codex/`、Claude 目录、正式存档 `forge-squad-v1`、`gemini_feather_proto_v1` 与 `main` 分支均零改动**；未覆盖任何历史 ZIP。
> - **美术与平台声明**：本轮所有街区建筑/地面/小灯/水岸/占位替换层及 `evidence/continuity-*.png` 均为 **Gemini 占位示意图（非 Claude 终稿精细像素美术）**；全部浏览器测试均在 **macOS 桌面无头 Chromium（CDP `Input.dispatchTouchEvent` 模拟触控）** 完成，**未在实体 iOS/Android 手机或 B 站 Toy 容器实测**；本记录不代 Codex 签最终验收。

---

## 1. 修前基线复现 vs 修后结果（C01–C04 核心修复对照）

在派工基线 `437feb4` 上原样运行 Codex 两条独立校验脚本：
- `node docs/collab/codex/save-durability/verify.mjs`：修前 **2/2 通过**（exit `0`），修后 **2/2 通过**（exit `0`）。
- `node docs/collab/codex/continuity/continuity-check.mjs`：修前 **5/11 通过、6 项失败**（exit `1`：`empty`、`null-settings`、`null-westCart`、`null-bran`、`null-lea`、`meadow-reload`），修后在受测代码 `0cdfac7` 上 **11/11 全绿通过**（exit `0`）。

| 编号 | 复现失败原因（基线 `437feb4`） | 根因修复与实现要点 | 修前实测数值 | 修后实测数值（`0cdfac7`） |
|---|---|---|---|---|
| **C01** | `state.js` 仅判断 `if (!raw)`，将空字符串 `""` 与无键 `null` 混为一谈并覆盖原键；缺少写入失败（`QuotaExceededError`）显式用户提示及 `pagehide` 退场保护 | 严格区分 `raw === null`（真新档）与 `raw.trim() === ''`（空键/空白进入纯内存临时试玩）；统一写保护锁 `persistBlockedReason` 挡住定时、松手、战斗、结算、刷新与 `pagehide` 写入；新增 `onWorldSaveError` 在写入失败时弹出明确未保存提示；新增 `hasExternalStorageMutation()` 防外部/多标签写盘竞态 | `empty`: `unchanged:false, reloaded:true`（空键被覆盖）；写入失败无可见提示 | `missing` 正常建档；`empty`/`space`/`future`/`truncated` 均 `tempSession:true, unchanged:true, notice:true, otherOK:true`；模拟 `QuotaExceededError` 弹出未保存提示 |
| **C02** | `sanitizeWorldState` 未对 `settings`、`westCart`、`bran`、`lea`、`village`、`apprentice` 做逐字段容错；`null`/数组/错型导致 `reduceFlash`/`ropeCut`/`state` 崩溃，或丢失已发奖金/已售剑记录导致重复领钱或复制物品 | 逐字段校验并修复 `settings`/`westCart`/`bran`/`lea`/`bag.slots`/`village`/`apprentice`；结合 `ledger`（`bran_repair` +15 金、`west_bridge_clear` +45 金、`mira_windmill`）、`receipts` 与 `items`（`sold:lea`、`equipped:bran`）还原已完成进度防止重复发钱/发剑；若 `receipts`/`ledger`/`items` 存在不可无损恢复冲突则设 `persistBlockedReason = 'unrecoverable_conflict'` 原样保档并提示临时试玩 | `null-settings`/`null-westCart`/`null-bran`/`null-lea` 4 项全部抛错失败 | 5 组 `null-*` 全部 `moved:true, persisted:true, preserved:true`（188 金与现货剑耐久 43 完整保留）；实测布兰已付 15 金、西桥已付 45 金、莉雅已交剑均不重付不复制；冲突档逐字原样保留 |
| **C03** | 野外击杀 `sp_m1` 后 `WorldSim` 每次重载重新按 `WORLD_SPAWNS` 满血刷新，未持久化冷却与未拾取野外掉落身份 | 在 `state.worldRuntime` 以稳定 `spawnId` 仅于死亡/复活状态切换瞬间记录 `{ respawnAtMs }`（冷却倒数 0 每帧写盘），按世界时钟恢复剩余冷却；为野外未拾取掉落分配唯一 `dropId`（`pendingDrops` + 有界 `claimedDropIds`），重载前拾取不增殖、未拾取可恢复后单次拾取、出入室内不重置冷却且冷却结束可自然复活再打 | `meadow-reload`: `pre.alive=30 -> post.alive=31`（刷新立即复活），`stayedDead:false` | 实走 `meadow-reload`: `31 -> pre 30 (gold=98, dur=66) -> post 30 -> stayed 30 (elapsed=3031ms, stayedDead:true, sameSword:true)`；`check-continuity-b1` 另验连续双刷新、室内往返、`sp_m1/sp_m2` 独立冷却、杀前未拾取/拾后重载及 **2 次完整自然复活** |
| **C04** | 需确保 S1/S2 成果无回退，在首个模拟步前采样武器耐久，避免门口松手/换指误吞新输入，并保持 6.2 秒空闲 0 写档 | `WorldEngine` 构造时记录 `bootWeaponSnapshot`（先于首帧 `step()`）；`JoystickController` 引入单调递增 `gestureSeq` 区分门口长按余势与新一次触控/键盘输入；松手首帧即清 `motionDirty` 且空闲 6.2 秒 0 写盘 | 基线 S1/S2 通过，但无 `bootWeaponSnapshot` 与 `gestureSeq` 门点区分 | `verify.mjs` S1+S2 2/2 通过；`check-save-durability.mjs` 实走 `68 -> 67 -> 66 -> 65/68 -> 回王都 68` + 6.2s 空闲 0 写盘 + 两剑切换/0耐久/空手/矿洞不修/火山 2x/布兰护车全通过 |

---

## 2. 空间坐标、场景接口与占位消费者（C05–C08、C14）

### 2.1 统一空间基准与双向坐标变换（`src/spatial.js`）
- 沿用主世界 `2200 × 3800`（向北 `y` 减小、`gateY = 3050`）与全部既有锚点（`shopDoor (895,3430)`、`square (1100,3350)`、`guildDoor (1310,3430)`、北门 `(1100,3090) -> (1100,2990)`）。
- 室内局部空间（`shop`/`guild`/`mine`）与大世界空间严格分离，提供双向转换 `worldToLocal` / `localToWorld` 与 `interiorLocalToWorldRef` / `worldRefToInteriorLocal`。
- 已按 `docs/collab/codex/continuity/anchors.json` 核验第五轮街角图（`576×576`，`originWorld=(735,3074)`，`scale=1`）：
  - `local (160, 356) <-> world (895, 3430)` 精确零误差往返；
  - `local (170, 370) <-> world (905, 3444)` 精确零误差往返；
  - 图像绘制范围仅作渲染参考，**绝不作为大世界可行走边界**。

### 2.2 给 Codex 与 Claude 的场景段字段表（`src/scene-registry.js`）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | `string` | 唯一场景段 ID（已注册 5 段邻接王都街区：`capital-shop-corner`、`capital-square-guild`、`capital-canal-arcade`、`capital-lantern-alley`、`capital-north-gate`） |
| `name` | `string` | 场景段显示名（仅用于占位提示与调试） |
| `kind` | `string` | 类型标签（`street` / `plaza` / `waterfront` / `alley` / `gate`） |
| `projection` | `{ originWorldX, originWorldY, originLocalX, originLocalY, localUnitsPerWorldUnit }` | 世界坐标 ↔ 段内像素坐标的双向投影基准 |
| `bounds` | `{ x, y, w, h }` | 世界空间绘制范围（用于可视区裁剪，**不是移动围墙**） |
| `expectedAssetSize` | `{ w, h }` | 期望美术资源尺寸（用于 `SceneAssetCache` 宽高比/尺寸校验与安全降级） |
| `ground` | `{ style, baseColor, trimColor, opacity }` | 缺省占位底图配色与样式 |
| `obstacles` | `Array<{ id, x, y, w, h, label, blocksSight }>` | 实体碰撞矩形；`blocksSight: true` 同时拦截隔墙交互（如 `guild-east-wall`、`alley-brick-wall`） |
| `occluders` | `Array<{ id, kind, x, footY, w, h, topY?, label }>` | 前景遮挡物（门柱/石墙/街灯/拱廊柱），按 `footY` 与角色脚底 `Y` 统一排序 |
| `portals` | `Array<{ id, x, y, targetArea }>` | 关联室内外门点 |
| `neighbors` | `string[]` | 相邻段 ID，用于可视区 + 邻区按需加载与远离卸载 |
| `interactables` | `string[]` | 稳定的可交互锚点 ID 列表 |
| `visibleActors` | `string[]` | 本段可能出现的角色角色表 |
| `fallback` | `{ label, accent }` | 无注册渲染器、资源未就绪、加载失败或尺寸不符时的降级提示 |

### 2.3 `window.__CLAUDE_ART_HOOKS__` 扩展接口（完全向后兼容 v1.1）
保留全部 v1.1 字段（`version: '1.1'`、`getAssetCatalog`、`registerWeaponSvg`、`registerCanvasWeaponRenderer`、`registerPresentation`、`setThemeTokens` 等），新增 `sceneApiVersion: '1.0'`：
- `registerSceneRenderer(segmentId, rendererOrFn)` → 返回幂等 `unregister()` 函数；入参回调 `(ctx, readOnlyView, { asset, worldToLocal, localToWorld })` 中的 `readOnlyView` 经 `deepFreeze` 冻结，**场景渲染器无法修改金钱、剧情、战斗或存档**；回调抛错时自动捕获并降级至占位绘制不白屏。
- `unregisterSceneRenderer(segmentId)` / `listSceneRenderers()` / `getSceneSegments()` / `worldToSegmentLocal(segmentId, wx, wy)` / `segmentLocalToWorld(segmentId, lx, ly)` / `getSceneStats()`。

**最小可运行接入示例**（完整实现见独立零依赖占位消费者 `docs/collab/gemini/world/src/scene-consumer-example.js`）：
```js
const unregister = window.__CLAUDE_ART_HOOKS__.registerSceneRenderer('capital-shop-corner', {
  name: 'claude-shop-corner-pixel',
  assetUrl: './art/capital-shop-corner-576.png',
  expectedAssetSize: { w: 576, h: 576 },
  drawGround(ctx, view, { asset, localToWorld }) {
    if (!asset) return false; // 未就绪/失败时返回 false 自动走占位降级
    const b = view.segment.bounds;
    ctx.drawImage(asset, b.x, b.y, b.w, b.h);
    const door = localToWorld(160, 356); // 精确对齐 world (895, 3430)
    return true;
  },
});
// 需要热卸载时直接调用：unregister();
```

### 2.4 C08 按需缓存与 C14 占位双段实测指标
- **有界 LRU `SceneAssetCache`**（`check-continuity-b2.mjs` 实测 `maxEntries=3`）：冷加载 `4`、热命中 `1`、驱逐 `1`、过期异步请求丢弃 `staleDropped=1`、坏图降级 `failedAssets=1`、尺寸不符降级 `sizeMismatches=1`、峰值条目 `peakEntries=3 <= 3`。
- **双邻段热替换实测**（`scene-consumer-example.js` 同时接管 `capital-shop-corner` 与 `capital-square-guild`）：首次注册绘制 `14/14` 次 → 卸载恢复占位 → 重装再绘 `13/13` 次，全程角色坐标、相机、掉落与剧情状态零重置；恶意异常渲染器抛错自动捕获回退不白屏。
- **帧耗时与连续轨迹证据**（均标注为**占位稿**，位于 `docs/collab/gemini/world/evidence/`）：
  - 帧耗时：`frameAvgMs = 16.12ms`，`frameP95Ms = 16.7ms`，`peakActiveSegments = 5`，空闲写档 `0`。
  - 前进 4 张同尺寸截图（`390×844 @2x` 占位稿）：`continuity-fwd-01-shop-corner.png` → `02-canal-arcade.png` → `03-alley-south.png` → `04-maeve-lantern.png`。
  - 折返 4 张同尺寸截图（`390×844 @2x` 占位稿）：`continuity-ret-01-alley-north.png` → `02-north-pass.png` → `03-royal-steps.png` → `04-shop-door.png`。
  - 逐帧输入与坐标轨迹：`evidence/continuity-input-trace.json`（含三视口触控与 125 帧前进/折返采样）。

---

## 3. 王都可折返街区与第一章《没有人签字》（C09–C12）

- **C09 王都街区骨架**：保留既有 `shopDoor`、`square`、`guildDoor` 与北门路径零阻断，新增 `royalGuildSteps (1235,3355)`、`canalArcade (960,3560)`（严格在晨曦王都城内，绝不误标西桥、过河或结算粮车）、`lanternAlleyGate (1445,3355)` 与 `bakeryBackroom (1560,3475)`。玩家可先去小巷绕广场，也可直接出北门去西桥/东矿；支持门柱前后 Y 排序遮挡与 `guild-east-wall`/`alley-brick-wall` 隔墙防误点。
- **C10 第一章《没有人签字》（`src/chapter1-overlays.js`）**：完成布兰真实修剑（+15 金）后，可自愿到金狮门前询问格雷文（候补簿边软钉子，支持两种不同答复及随时离开）→ 阶下水沟飘落退单由诺拉在背面画「一盏灯与两条巷子」（可看可拒可跳过）。全程不强制、不阻塞原 D→C→B 晋升、打铁或出城；B 级等高阶老档自动跳过不合时宜的冷遇。
- **C11 自己找到小灯**：不问路也可直接走入街灯小巷到达面包房后屋见梅芙；梅芙展示「磨坏的轴销」故事线索（不新增未定案配方/数值），可先看/以后再来/接入现有真实小公会（保留「铁炉互助会」与「冒险者公会」原名称/订单/ID，直接复用 `social.smallGuild`、`order-small-guild-01`、订金、续单与账本，零重复奖励与势力强行合并）。
- **C12 手记、地图与收据可追溯变化**：仅在亲身遇到后写入手记（新档零防具/后期剧透）；地图支持追踪王都新地标（只设方向绝不传送）；真实交付 `order-small-guild-01` 后，面包房后屋门头浮现可见「✦ 街灯铁徽 · 互助会」并记录关联收据号 `chapter1.smallGuildProofReceiptNo`（折返/刷新不重弹、不重复结算）。

---

## 4. 全部验证命令、方式区分与退出码（独立干净工作树 `0cdfac7`）

以下全部 10 个阶段在 **同一受测代码提交 `0cdfac780cbc599abe05a4faaac598e41772fa29`（本地 `d5b7540782e4bf24ce7cef58edb3228eb56a861d`）的干净独立工作树 + 单一本地 Vite 服务（`127.0.0.1:5180`）** 下严格串行跑完，**全部退出码为 `0`**：

| # | 验证命令 | 证据类别区分 | 结果摘要 | 退出码 |
|---|---|---|---|---|
| 1 | `git diff --name-only baseline-dispatch -- src tests package.json package-lock.json index.html docs/collab/feather.json docs/collab/world-routes.json docs/collab/gemini/index.html docs/collab/codex` | 边界检查 | `0` 个受保护文件被改动 | `0` |
| 2 | `for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f"; done` | 静态语法 | 全部 ESM 模块语法有效 | `0` |
| 3 | `npm test` | 主工程单测 | 4 文件 **37/37** 通过 | `0` |
| 4 | `npm run build` | 主工程构建 | `tsc --noEmit && vite build` 0 错 | `0` |
| 5 | `node docs/collab/codex/rework/order-check.mjs` | 纯规则矩阵 | **43/43**（0 失败） | `0` |
| 6 | `node docs/collab/codex/save-durability/verify.mjs` | 混合（S1 注入 + S2 真敌无参实走） | S1 + S2 **2/2** `pass:true`（`68 -> 67 -> 67`） | `0` |
| 7 | `node docs/collab/gemini/world/tests/run-continuity-all.mjs` | **无参真敌**（含 Codex 11 项、B1 注入+实走+引擎定位、B2 占位双段+3视口实触、B3 双人纯新档真敌实走 + 单独隔离的 B 级老档注入） | **4/4** 全通过：`Codex-Continuity-11` **11/11**（`meadow-reload 31->30->30->30`, `gold 98`, `dur 66`）；`Continuity-B1` 通过（含 2 次自然复活）；`Continuity-B2` 通过（123 采样）；`Continuity-B3` 通过（Route A 艾拉 `gold=193`, `sw-forged-my6cgbxj-rv8`, `receipt=OD-6811`；Route B 莱恩自探小巷+野外击杀冷却+另一种答复+自由去北境岔口+老档跳冷遇） | `0` |
| 8 | `node docs/collab/gemini/world/tests/run-rework-all.mjs` | **无参真敌** + 返工全套 + S1/S2 | **8/8** 全通过（`Order-Check-43`、`Rework-B1..B6`、`Save-Durability-S1-S2`；帧耗 `move 16.5ms / bridge 16.52ms / transition 16.48ms`，DOM 增量 `0`） | `0` |
| 9 | `WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1" node docs/collab/gemini/world/tests/run-forge-all.mjs` | 既有校准环境回归（F01–F36） | **6/6** 全通过 | `0` |
| 10 | `WORLD_URL="http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1" PROTO_URL="http://127.0.0.1:5180/docs/collab/gemini/index.html" node docs/collab/gemini/world/tests/run-all.mjs` | 既有校准环境回归（W01–W48 + 首轮 8 项） | **9/9** 全通过（`p50=16.7ms, p95=16.7ms, canvases=1`，首轮 8/8） | `0` |

**专项附加校验（均退出 `0`）**：
- **非默认端口去硬编码校验（C15）**：仅在 `127.0.0.1:5197` 启动单台 Vite（`5180` 完全关闭），分别运行 `WORLD_URL="http://127.0.0.1:5197/docs/collab/gemini/world/index.html?noEnemies=1" node docs/collab/gemini/world/tests/check-batch5.mjs` 与 `check-batch8.mjs`，两组均未误连 `5180` 且全通过（`exit 0`）；`cdp-touch.mjs` 明确区分 `[URL_UNREACHABLE]`、`[APP_ERROR]`、`[ELEMENT_MISSING]`。
- **独立试玩包 ZIP HTTP 子路径实测（C16）**：解压 `docs/collab/gemini/world/world-continuity-preview.zip`（144 KB，根目录仅含 `index.html` 与 `assets/`）至子目录 `subpath-demo/`，经 `python3 -m http.server 5196 --bind 127.0.0.1` 打开 `http://127.0.0.1:5196/subpath-demo/index.html`，在 `320×568`、`844×390`、`390×844` 三视口下实测画布显示（`640×1038`/`1680×696`/`780×1584`）、样式加载、盖章、行囊穿戴 `sw-shelf-pref`、摇杆走出店门至广场 `(1063, 3358)` 并刷新保留执照/坐标/佩剑，**0 pageErrors、0 consoleErrors**（`exit 0`）。

---

## 5. 独立试玩包与可复现构建指令

- **本轮新增独立试玩包**：`docs/collab/gemini/world/world-continuity-preview.zip`（144 KB，根目录仅含 `index.html` 与 `assets/index-XZpF6XBJ.js`，未覆盖 `docs/collab/codex/` 下任何历史 ZIP）。
- **本地试玩步骤**：
  ```sh
  unzip docs/collab/gemini/world/world-continuity-preview.zip -d /tmp/world-continuity-play
  python3 -m http.server 5196 --bind 127.0.0.1 --directory /tmp/world-continuity-play
  # 浏览器用全新无痕/临时配置打开 http://127.0.0.1:5196/
  ```
- **从同源码复现构建指令**（在仓库根目录执行，选用新输出目录，勿用根默认 `npm run build`）：
  ```sh
  node --input-type=module <<'JS'
  import { build } from 'vite';
  import { resolve } from 'node:path';
  await build({
    root: resolve('docs/collab/gemini/world'),
    configFile: resolve('vite.config.ts'),
    publicDir: false,
    build: { outDir: resolve('/tmp/world-continuity-build'), emptyOutDir: true },
  });
  JS
  (cd /tmp/world-continuity-build && zip -qr /tmp/world-continuity-preview.zip index.html assets)
  ```

---

## 6. 最短人工试玩路径（约 3 分钟覆盖本轮全部主功能）

1. **新档起步与开店修剑**：用无痕窗口打开 `http://127.0.0.1:5180/docs/collab/gemini/world/index.html`（不带任何查询参数）→ 选艾拉盖章开业 → 点行囊武器栏穿戴「现货剑」→ 走向店内布兰三锤修断剑（实得 `+15` 金，总金 `95`）。
2. **走出店门与第一章《没有人签字》**：向下推摇杆出铁匠铺门（验证门柱前后遮挡与不回弹）→ 向东走至金狮门前台阶点「询问承接资格」听格雷文软钉子 → 在阶下水沟拾起被风吹落的退单，看诺拉在背面画出「一盏灯与两条巷子」。
3. **王都水岸拱廊与自己找小灯**：向南体验王都内河水岸拱廊（确认不误标西桥/不触发粮车）→ 绕行街灯小巷（可测试石墙/砖墙隔墙无法穿墙点击）到达面包房后屋见梅芙，查看磨坏的轴销线索并接入现有「铁炉互助会」首单 → 原路回铁匠铺真实打制交件，折返后屋可见门头「✦ 街灯铁徽 · 互助会」（手记可回查同一收据号）。
4. **野外冷却连续与耐久保存**：出北门到 `(960, 2860)` 击杀草地史莱姆 `sp_m1` → 立刻刷新页面，确认怪物仍在剩余冷却中未复活、金币不重领、武器磨损耐久原样保留，等待约 14 秒后观察其自然复活，再返回晨曦王都确认耐久安全修复。
5. **异常存档保护与占位双段热替换**：在浏览器控制台执行 `localStorage.setItem('gemini_world_v1', '')` 后刷新，确认弹出临时内存试玩提示且可正常开业走路而原空键不被覆盖；执行 `import('/docs/collab/gemini/world/src/scene-consumer-example.js').then(m => window.__demo = m.mountPlaceholderTwoSegmentConsumer())` 观察双邻段实时热替换，再调用 `window.__demo.uninstall()` 确认无损恢复占位且位置/剧情/掉落零重置。

---

## 7. 尚未解决事项与未验证边界

1. **真机与平台容器未测**：全部触控与切后台实测均在 macOS 桌面无头 Chromium（CDP `Input.dispatchTouchEvent`）完成；**未在真实 iOS/Android 手机、实体刘海屏安全区、本地 `file://` 协议或 B 站 Toy 容器内测试**。
2. **终稿美术未接入**：当前王都 5 个街区与 8 张连续截图均使用 Gemini 占位底图与色块，等待 Claude 精细像素终稿按 `window.__CLAUDE_ART_HOOKS__.registerSceneRenderer` 与 `anchors.json` 接入。
3. **`continuity-check.mjs` 野外实时路线偶发相邻史莱姆卷入**：主工程 `src/sim/data.ts` 中 `sp_m2 (1210, 2820)` 距北门路点 `(1100, 2990)` 为 `202.5px < WORLD.leashRange (210px)`，在无种子活敌战斗下若 `sp_m1` 击杀耗时超过约 2 秒，`sp_m2` 偶发赶到并在 `sleep(500)` 内同死，触发 Codex 脚本自带的 `"First kill not isolated, rerun the live route"`（5 次独立诊断中 3 次单杀通过、2 次出现双杀；即便双杀，本轮 C03 代码也准确将两只怪均保留在冷却内）。因严禁改动受保护的 `src/sim/` 与 `docs/collab/codex/`，本特性如实保留并记录。
4. **第一章轴销后续工艺数值留白**：按 C11 要求，梅芙拿出的「磨坏的轴销」目前仅作为故事线索，不擅自定案新配方与数值，留待主创确认后再接。
