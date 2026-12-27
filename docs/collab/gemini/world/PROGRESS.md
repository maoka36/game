# Gemini 第二轮独立试玩进度 · 铁匠亲自走到西桥 (`docs/collab/gemini/world/PROGRESS.md`)

- **分支**：`gemini/world-exploration`（基线 `146f9b5`）
- **唯一可玩入口**：仓库根运行 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`（测试局可加 `?noEnemies=1` 隔离路线与战斗；默认正常带敌人）
- **存档隔离**：只读写 `gemini_world_v1`，绝不写入主游戏 `forge-squad-v1` 或首轮 `gemini_feather_proto_v1`

| 批次 / 编号 | 状态 | 入口 / 复现步骤 | 实测数据与证据 | 阻塞 / 备注 |
|---|---|---|---|---|
| **第一批 W01–W06** | ✅ 通过 | `world/index.html` 选艾拉盖章 → 铺内推摇杆向南推门到王都 `(895,3430)` → 穿过北门/草甸走到西桥粮车 `(550,2340)` → 步行过桥到河湾商驿 → 原路回铺 | `node docs/collab/gemini/world/tests/check-batch1.mjs` 全绿：B1/B2/B3 阻挡精确通过，J1 全程 18 路点 196 次真实 CDP `Input.dispatchTouchEvent` 触控采样通过，零报错；证据：`evidence/j1-touch-trace.json`、`b1-shop-ella.png`、`b1-west-cart.png` | 无阻塞；已验证 `touchCancel` 清零与二次进入续玩 |
| **第二批 W07–W12** | ⏳ 待开发 | — | — | 下一批执行 |
| **第三批 W13–W18** | ⏳ 待开发 | — | — | — |
| **第四批 W19–W24** | ⏳ 待开发 | — | — | — |
| **第五批 W25–W30** | ⏳ 待开发 | — | — | — |
| **第六批 W31–W36** | ⏳ 待开发 | — | — | — |
| **第七批 W37–W42** | ⏳ 待开发 | — | — | — |
| **第八批 W43–W48** | ⏳ 待开发 | — | — | — |
