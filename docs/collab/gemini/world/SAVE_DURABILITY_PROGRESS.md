# 《炉印与远征》补修进度与复测记录（S1 异常存档保护 · S2 野外武器耐久同步）

> **边界与数据声明**：本补修在分支 `gemini/save-durability`（派工基线 `1ffe890`）上按 `docs/collab/GEMINI_SAVE_DURABILITY.md` 实施。全部改动限定于 `docs/collab/gemini/world/` 与交接记录 `AI_AGENT_HANDOFF.md`；未改动主工程 `src/`、`tests/`、`package.json`、`package-lock.json`、`index.html`、第一轮入口 `/docs/collab/gemini/index.html`、`docs/collab/feather.json`、`docs/collab/world-routes.json`、`docs/collab/codex/` 及正式存档 `forge-squad-v1`。保留现有美术钩子 `window.__CLAUDE_ART_HOOKS__` v1.1 与精细像素风对接接口，未调整经济或战斗平衡，不代 Codex 签最终验收。

## 1. 交付元信息

- **分支**：`gemini/save-durability`
- **派工基线**：`1ffe890`
- **被测代码 SHA（远端同步 / 本地一致树）**：
  - 远端被测代码 SHA：`ecfb3bc57fae198dfec313742d57ebc9bcef3c0f`（对应本地 `3ea3300b05ba72e24a58bcfab22c3403adda1346`，本文件仅在此基础上追加文档提交，不改动任何 `.js` / `.mjs` 代码）
- **唯一可玩入口**：仓库根运行 `npm run dev`，访问 `http://127.0.0.1:5180/docs/collab/gemini/world/index.html`（普通开真敌，无参数）
- **运行平台**：`darwin 24.5.0 (arm64)` · `Node v24.22.3` · 桌面无头 Chromium CDP (`Input.dispatchTouchEvent`)

---

## 2. 问题根因与修复要点

### S1：临时试玩保护原档

- **修复前根因**：`docs/collab/gemini/world/src/state.js` 的 `loadWorldState()` 在遇到版本不兼容（如 `{"version":123,"gold":711,"named":"test"}`）或损坏 JSON 文本时虽安全回退为内存新状态并给出提示，但保留 `storageOk = true` 且未加写入阻断锁。玩家首次触发 `mutateWorld()`（例如盖章 `#wlic-stamp`）、`recordCash()` 或周期性自动保存时，`saveWorldState()` 直接执行 `localStorage.setItem('gemini_world_v1', ...)` 静默覆盖了原档原文。
- **修复方案**：
  1. `docs/collab/gemini/world/src/state.js`：引入模块级写保护状态 `persistBlockedReason`（`null | 'incompatible_version' | 'corrupted_json' | 'storage_unavailable'`）与导出查询接口 `isTempMemorySession()`、`getWorldPersistenceStatus()`。
  2. 在 `loadWorldState()` 中，异常版本或损坏 JSON 文本进入临时内存试玩（`persistBlockedReason !== null`），不删不改不替换原键原文；`saveWorldState()` 顶部直接拦截 `if (persistBlockedReason !== null) return false;`（统一保护所有写入入口）。
  3. 仅当玩家在设置面板主动点击「重开新进度」（`resetWorldOnly()`）时才清除旧键并恢复正常写档；正常空档、正常 v1 档和可修复 v1 档（如 `bag.slots: null`）保持正常自动保存。
  4. `docs/collab/gemini/world/src/overlays.js` & `docs/collab/gemini/world/src/main.js`：在执照开屏提示条 `#wlic-temp-notice`、开屏 Toast（延长至 4.5s）和设置面板 `#settings-save-status` 三处明确告知玩家当前为「原档已原样保留 · 临时内存试玩（本次进度不会保存）」。

### S2：野外伤害和磨损落到同一把剑

- **修复前根因**：`docs/collab/gemini/world/src/world-engine.js` 的 `syncEquippedStats()` 仅单向把 `state.items[equippedWeaponId].currentDurability` 读入 `WorldSim.leader.wdur`，但 `stepOverworld()` 从未把 `WorldSim` 真实战斗产生的 `L.wdur` 磨损写回 `state.items[equippedWeaponId].currentDurability`。读档新建 `WorldEngine` 时读不到磨损值，重新回退为满耐久（`68 -> 67 -> 68`）。
- **修复方案**：
  1. `docs/collab/gemini/world/src/world-engine.js`：
     - 追踪 `this.syncedWeaponId`，在 `syncEquippedStats()` 中精确保留 `0` 耐久（不误判为假值）并将空手状态对齐 `src/sim/world.ts` 设为 `Infinity`（不改写任何货架剑）。
     - 新增 `syncWeaponDurabilityFromSim(s, { persist = true })`，在 `stepOverworld()` 调用 `this.sim.step(dt)` 之后、`this.syncWildSimOutputs(s)` 之前立刻执行，按精确 `itemId` 将 `L.wdur` 变化同步写回 `state.items[equippedWeaponId].currentDurability`；仅在耐久数值实际变化时调用 `saveWorldState()`，确保原地站立战斗即时落盘、王都安全区回满只写一次，且完全保留 `77b1393` 空闲 0 写档保护。
     - 在 `sim.syncSquad` 包装器与 `enterArea()` 切场景前预刷新耐久，防止同帧战败重建小队或切入矿洞/公会丢失最后一击磨损；当外部换剑导致 `syncedWeaponId !== equippedWeaponId` 时自动重读新剑耐久，杜绝两把剑串写。
     - 西桥事件（`stepWestBridgeEvent`）中同步镜像 `L.wdur = eq.currentDurability` 并即时落盘，维持护送归属隔离（布兰护车时莉雅之剑 0 磨损）。
     - 补充摇杆停步尾沿单次落盘（`motionDirty`），确保短距离移动停手后位置即时保存且停步后持续空闲保持 0 写入；补充出门口 `0.22s` 过渡稳定期（`doorCooldown > 0.33`），消除低负载抖动时按住出门摇杆多滑出 38px 越界的现象。
  2. `docs/collab/gemini/world/src/state.js`：`sanitizeWorldState()` 校验并精确保留有效 `currentDurability`（含精确 `0`）与 `maxDurability`。
  3. `docs/collab/gemini/world/src/bag-overlay.js` & `docs/collab/gemini/world/src/main.js`：行囊兵器架卡片实时展示每把成品剑 `耐久 cur/max`（`0` 时标红「已钝」），只读快照 `leaderStats` 补充 `wdur` / `wmax`。

---

## 3. 修复前后实测对比（区分实测方式）

| 项 | 验证方式 | 修复前（基线 `1ffe890`） | 修复后（被测代码 `ecfb3bc`） |
|---|---|---|---|
| **S1 基线复现** (`verify.mjs`) | 注入异常版本 `{"version":123,"gold":711,"named":"test"}` + 触屏盖章 + 等 850ms + 重载 | `boot: true, firstAction: false, reload: false, pass: false`（`EXIT=1`） | `boot: true, firstAction: true, reload: true, pass: true`（`EXIT=0`） |
| **S2 基线复现** (`verify.mjs`) | 触屏穿戴 `sw-shelf-pref` + 引擎定位 `(960,2860)` 实打 + 存读档 | `pre: 68 -> worn: 67 -> saved: true -> loaded: 68, pass: false`（`EXIT=1`） | `pre: 68 -> worn: 67 -> saved: true -> loaded: 67, pass: true`（`EXIT=0`） |
| **S1 扩展回归** (`check-save-durability.mjs`) | 注入异常版本 + 损坏 JSON + `SecurityError` + `QuotaExceededError` + 普通新档 + 可修复 `bag.slots:null` | 异常版本/坏 JSON 首动即覆盖原键；无临时试玩不可保存提示 | 异常版本/坏 JSON 历经盖章、实走、布兰修剑 +15 金、自动保存与重载均逐字保留原键，且 `#wlic-temp-notice` 与设置页均明确提示不会保存；主动点「重开新进度」后恢复可存；普通新档与 `bag.slots:null` 正常落盘 |
| **S2 普通玩家实走** (`check-save-durability.mjs` S2-A) | **纯新档无参数开真敌，全触屏摇杆实走**（出店→北门→草甸史莱姆→停手挨打→当场重载→查行囊→实走回王都安全区） | 读档后回满 `68` | `68 -> 67`（实打即时落盘）→ 当场重载保持磨损（`66/68`，行囊 UI 同步显示 `65/68`）→ 实走回晨曦王都安全区（`y >= 3050`）后合法修满 `68/68` 并跨重载保留 |
| **S2 边界与 77b1393 保护** (`check-save-durability.mjs` S2-B) | 引擎定位 + 注入状态 + 西桥实景清场后监听 `Storage.prototype.setItem` | 未覆盖 | 两把剑切换互不串写（`66` vs `67`）跨重载保留；`0` 耐久钝剑读档/换剑/进矿洞与公会均维持 `0`；空手为 `Infinity` 且不改货架剑（保持 `55`）；火山区单击耗 `2` 耐久（`68 -> 66`）跨重载保留；布兰护车时莉雅之剑 0 磨损；西桥清场停手 **6.2 秒内 0 次写入**，重新推摇杆恢复写档且 +45 金与经历只记一次 |

---

## 4. 独立干净工作树完整串行回归（单次候选提交 · 单一 Vite 服务）

在 `/tmp/game-sd-verify`（从本地 `3ea3300b05ba72e24a58bcfab22c3403adda1346` / 远端 `ecfb3bc57fae198dfec313742d57ebc9bcef3c0f` 检出的干净 detached worktree）下，启动单一 `npm run dev -- --host 127.0.0.1 --port 5180 --strictPort` 串行执行全部 9 项检查：

| # | 命令 | 结果 | 退出码 |
|---|---|---|---|
| 1 | `git diff --name-only 1ffe890 -- src tests package.json package-lock.json index.html docs/collab/feather.json docs/collab/world-routes.json docs/collab/gemini/index.html docs/collab/codex` | 空（0 个受保护文件变动） | `0` |
| 2 | `for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f" \|\| exit 1; done` | 全部通过 | `0` |
| 3 | `npm test` | 4 文件 37/37 全部通过 | `0` |
| 4 | `npm run build` | `tsc --noEmit && vite build` 成功（`dist/assets/index-CvZnECEf.js`） | `0` |
| 5 | `node docs/collab/codex/rework/order-check.mjs` | 43/43，0 失败 | `0` |
| 6 | `WORLD_URL=http://127.0.0.1:5180/docs/collab/gemini/world/index.html node docs/collab/codex/save-durability/verify.mjs` | S1 `pass: true` · S2 `pass: true` | `0` |
| 7 | `WORLD_URL=http://127.0.0.1:5180/docs/collab/gemini/world/index.html node docs/collab/gemini/world/tests/run-rework-all.mjs` | **8/8 组全部通过**（含 `Order-Check-43`、`Rework-B1..B6` 与新增 `Save-Durability-S1-S2`） | `0` |
| 8 | `WORLD_URL='http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1' node docs/collab/gemini/world/tests/run-forge-all.mjs` | **6/6 组全部通过** | `0` |
| 9 | `WORLD_URL='http://127.0.0.1:5180/docs/collab/gemini/world/index.html?noEnemies=1' PROTO_URL='http://127.0.0.1:5180/docs/collab/gemini/index.html' node docs/collab/gemini/world/tests/run-all.mjs` | **9/9 组全部通过**（含首轮入口 8/8） | `0` |

---

## 5. 最短人工试玩路径

1. 仓库根目录启动：`npm run dev -- --host 127.0.0.1 --port 5180 --strictPort`
2. **验 S1**：打开 `http://127.0.0.1:5180/docs/collab/gemini/world/index.html`，控制台写入 `localStorage.setItem('gemini_world_v1','{"version":123,"gold":711,"named":"test"}')` 后刷新 → 执照弹窗出现琥珀色提示条与顶部 Toast 说明“原档已保留、临时内存试玩不保存” → 盖章开业 → 走到右侧给布兰修剑 (+15 金) → 打开右上角设置可见“临时内存试玩（本次进度不会保存）” → 刷新页面后 `localStorage.getItem('gemini_world_v1')` 仍与原文逐字一致。
3. **验 S2**：清掉 `gemini_world_v1` 刷新 → 盖章开业 → 点底栏「行囊」→「兵器架与穿戴」→ 穿戴 `两钢八铁 · 精品皮缠柄剑（现货）`（显示 `耐久：68/68`）→ 单指推摇杆走出店铺、穿北门到草甸史莱姆旁站定挥剑 → 耐久掉至 `67/68` 或更低后立即刷新页面 → 仍在野外且行囊兵器架显示相同磨损耐久（不再回满 68）→ 推摇杆向南走回晨曦王都城门内（`y >= 3050`）→ 佩剑合法回满 `68/68`。

---

## 6. 接口变动与未测边界

- **向后兼容的增量接口**（未破坏原有字段及 `window.__CLAUDE_ART_HOOKS__` v1.1）：
  - `docs/collab/gemini/world/src/state.js` 新增导出：`isTempMemorySession()`、`getWorldPersistenceStatus()`。
  - `window.__WORLD_TEST__.getSnapshot()` 新增只读字段：`tempSession`、`persistReason`、`canSave`，以及 `leaderStats.wdur`、`leaderStats.wmax`。
  - `docs/collab/gemini/world/src/bag-overlay.js` 兵器架卡片新增展示属性 `data-weapon-card`、`data-weapon-dur`。
- **剩余问题与未测硬件边界**：
  - 全部浏览器实测均在 macOS 桌面无头 Chromium 通过 CDP 触控事件模拟完成；**未在真实 iOS/Android 手机或 B 站 Toy 容器内测试**。
  - 若在桌面 Vite 开发服热更新期间动态执行 `import('./src/state.js')`（无 `?t=` 查询串），Vite 模块图会给热更后的 `state.js` 挂 `?t=` 时间戳导致双实例；干净冷启动 Vite 或生产构建均无此问题。
  - 无其他已知阻塞问题，交由 Codex 独立复核与整合。
