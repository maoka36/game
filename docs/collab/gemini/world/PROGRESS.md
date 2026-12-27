# Gemini 第二轮独立试玩进度 · 铁匠亲自走到西桥 (`docs/collab/gemini/world/PROGRESS.md`)

- **分支**：`gemini/world-exploration`（基线 `146f9b5`）
- **唯一可玩入口**：仓库根运行 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`（测试局可加 `?noEnemies=1` 隔离路线与战斗；默认正常带敌人）
- **存档隔离**：只读写 `gemini_world_v1`，绝不写入主游戏 `forge-squad-v1` 或首轮 `gemini_feather_proto_v1`

| 批次 / 编号 | 状态 | 入口 / 复现步骤 | 实测数据与证据 | 阻塞 / 备注 |
|---|---|---|---|---|
| **第一批 W01–W06** | ✅ 通过 | `world/index.html` 选艾拉盖章 → 铺内推摇杆向南推门到王都 `(895,3430)` → 穿过北门/草甸走到西桥粮车 `(550,2340)` → 步行过桥到河湾商驿 → 原路回铺 | `node docs/collab/gemini/world/tests/check-batch1.mjs` 全绿：B1/B2/B3 阻挡精确通过，J1 全程 18 路点 196 次真实 CDP `Input.dispatchTouchEvent` 触控采样通过，零报错；证据：`evidence/j1-touch-trace.json`、`b1-shop-ella.png`、`b1-west-cart.png` | 无阻塞；已验证 `touchCancel` 清零与二次进入续玩 |
| **第二批 W07–W12** | ✅ 通过 | `check-batch2.mjs` 选苏菲 → 验竖屏地图占比 ≥80% → 铺内修布兰断剑(+15金只付一次/挂招牌/离店/同行) → 走入公会找诺拉叫对名字并出回门口 `(1310,3430)` → 验拔剑/收剑 | `node docs/collab/gemini/world/tests/check-batch2.mjs` 全绿，零报错；证据：`evidence/b2-guild-nora.png` | 无阻塞；已实现朝向+隔墙可达交互与莉雅离镜路径推进 |
| **第三批 W13–W18** | ✅ 通过 | `check-batch3.mjs` 核验 `evaluateFeatherOrder` 8 例+未成形区分 → 铺内铁砧试坯/三段锻打/回炉/纠偏/压印 → 五品试看片不改真品 → 夹具切艾拉卖莱恩手打轻剑仍保留 `莱恩·燕羽炉印` → 连点与重载不重复付款 → 打六钢四铁重剑交布兰 | `node docs/collab/gemini/world/tests/check-batch3.mjs` 全绿，零报错；已导出全部 9 份可编辑 SVG (`art/svg/` + `art/export-svgs.mjs`)；证据：`evidence/b3-forge-anvil.png` | 无阻塞；已修复首轮 #05 炉印不变、#06 布兰原剑、#07 未成形与超重区分 |
| **第四批 W19–W24** | ✅ 通过 | `check-batch4.mjs` 双会话实测：① 莉雅路线：交剑→验未通车禁止提前修护手(#04)→跟莉雅步行到西桥→割绳前读档→开战驱狼并验途中离场暂停→返场驱狼并刀锋割绳→过桥中读档续行通车(+45金只付一次)→通车后读档→回店三锤修护手且重载不重复；② 布兰冲突路线：莉雅也已买剑但由携重皮剑布兰护车通桥，验记录为 `bran` + 确切重皮剑/炉印(#03/#06) 且不误触莉雅维修(#04) | `node docs/collab/gemini/world/tests/check-batch4.mjs` 全绿，零报错；账本 `80+15+138+45=278` 精确守恒；证据：`evidence/b4-west-bridge-battle.png` | 无阻塞；已验证补料估值 `92→84` 与车辙/商队 |
| **第五批 W25–W30** | ⏳ 开发中 | — | — | 正在开发 |
| **第六批 W31–W36** | ⏳ 待开发 | — | — | — |
| **第七批 W37–W42** | ⏳ 待开发 | — | — | — |
| **第八批 W43–W48** | ⏳ 待开发 | — | — | — |
