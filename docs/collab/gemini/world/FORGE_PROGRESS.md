# Gemini 第三轮研发进度 · 同一张订单，三种打法 (`docs/collab/gemini/world/FORGE_PROGRESS.md`)

- **分支**：`gemini/forge-research`（基线 `e484d55`）
- **唯一可玩入口**：仓库根运行 `npm run dev`，打开 `/docs/collab/gemini/world/index.html`
- **存档与兼容**：沿用 `gemini_world_v1`，对旧第二轮进度新增字段提供向后兼容默认迁移，不调用 `localStorage.clear()`，不改主程序 `src/`、`tests/`、`package.json`、`index.html`、第一轮 `/docs/collab/gemini/index.html`、`docs/collab/feather.json`、`docs/collab/world-routes.json` 或正式存档 `forge-squad-v1`。
- **Claude 美术对接**：保留 `window.__CLAUDE_ART_HOOKS__`、CSS 变量主题槽、统一武器图案注册表与 3 处非阻塞可跳过表现接口，完整契约见 [`CLAUDE_ART_HANDOFF.md`](./CLAUDE_ART_HANDOFF.md)。

## 1. 六批 36 项任务验收总表（F01–F36）

| 批次 / 编号 | 状态 | 验证脚本与核心实测结果 | 证据 |
|---|---|---|---|
| **第一批 F01–F06** | ✅ 通过 | `check-forge-b1.mjs` 全绿（16.7s）：新手炉边仅见基础铁剑与修理（隐藏盔甲/附魔/锁表）→ 领可折叠四行牛皮纸小票 → 十格配料增减/试换/撤回实时预览（不扣料不发钱）→ 4钢6铁(重14)提示换轻2钢、重剑下限(≥14)报 `tooLight` → 公会寄售/佩剑/货架单归属锁 → 触屏出城回店；`feather.json` 八例全保留 | `evidence/f1-beginner-anvil.png`、`evidence/f1-10slot-composer.png` |
| **第二批 F07–F12** | ✅ 通过 | `check-forge-b2.mjs` 全绿（12.8s）：轻剑/破甲剑独立轮廓、点按轻修 vs 蓄力重锤与触铁火星、帮助暂停冷却与回炉/纠偏、重16不可无损变12（未成形报 `unformed`）、淬火/开刃渐进解锁与单条下一锤提示、单一暴击表（前期 `+1.5%` / 中期 `+9.51%` / 后期 `+17.78%` 不叠加）、同坯两剑固定序列试刀（A `1072伤/76耐` vs B `882伤/108耐`）并可从手记复查 | `evidence/f2-anvil-quench-hone.png`、`evidence/f2-notebook-trials.png` |
| **第三批 F13–F18** | ✅ 通过 | `check-forge-b3.mjs` 全绿（8.3s）：12 材 / 11 样例 / 8 合金表（`starChimeSteel.inputs === null` 仅留查表）、风车村米拉老档补领铜料与矿洞右岔秘银、三条可炼合金（`redCopperSteel` 赤铜钢 / `featherSteel` 羽钢 / `goldGleamSteel` 金辉钢）熔炼守恒、十格锁位与手记预设、白羽三种截然不同达标解（经典2钢8铁、羽钢秘银轻解、赤铜钢混锻解）、铁剑(5金) vs 秘银(38金) 维修费差实测 | `evidence/f3-alloy-lab.png` |
| **第四批 F19–F24** | ✅ 通过 | `check-forge-b4.mjs` 全绿（16.4s）：未听前置线索独立锻出隐藏剑「燕返」并允许事后补听莉雅/矿洞双线索、两条不同原理配方（`3铁+3钢+4秘银` 与 `3铁+4羽钢+3秘银`）均通过且拒绝脆料/常规护手、独有反翼轮廓在手记关发光仍清晰可辨、复打不重奖首创奖励且品级/评级/式样分离、预设词命名（`白羽·守誓`）与原炉印换掌柜跨重载不丢、三人同剑试刀差异（莉雅燕返 `1287伤` vs 轻剑 `1047伤` vs 重剑降速 `0.875`；布兰重剑耐久 `130`；铁匠燕返 `1222伤`） | `evidence/f4-swallow-return-discovery.png` |
| **第五批 F25–F30** | ✅ 通过 | `check-forge-b5.mjs` 全绿（34.3s）：全界面零好感/羁绊数值、格雷文公会试刀会（自由报名可拒绝、落败给线索、首胜 +60金+`mithril_light_sword`、再胜不重奖）、铁炉互助会小公会三阶段成长（与大公会评级分离）、诺拉城卫护臂委托可延后且三锤完工后自然解锁防具与行囊护甲分区、学徒芬恩仅打已掌握常规方并明确禁止隐藏剑、五分流水账本（进货/工费/赏金/寄售/非现金估值）、手记出门钉目标跨重载保留 | `evidence/f5-guild-sparring-win.png` |
| **第六批 F31–F36** | ✅ 通过 | `check-forge-b6.mjs` 全绿（14.6s）+ `run-forge-all.mjs` **6/6 全绿** + 第二轮大世界回归 `run-all.mjs` **9/9 全绿**（含带敌人 12 次切场景压测 `p50=16.7ms / p95=16.7ms / canvases=1 / 0 错`）：验证 `window.__CLAUDE_ART_HOOKS__` v1.0、CSS 变量槽与 3 处可跳过非阻塞表现接口（`orderAccept`/`firstDiscovery`/`chapterSignoff`）、四视口（`320×568`、`375×667`、`390×844`、`844×390`）四键底栏无溢出与触屏越界/切后台恢复、旧第二轮存档平滑迁移/锻造中途草稿恢复/坏档降级/不改其余键；主工程 `npm test` (4文件37项) 与 `npm run build` 均 0 错误 | `evidence/f6-viewport-320.png`、`evidence/f6-landscape-844x390.png`、`evidence/forge-b6-report.json`、`evidence/forge-summary-report.json` |

## 2. 本轮新增与升级的可复用模块

| 模块路径 | 职责与可复用边界 |
|---|---|
| `world/src/forge-data.js` | 12 种材料属性表、11 种十格样例配方、8 种合金研究表（含 3 条可炼合金与 `starChimeSteel` 仅查表预留）、三人舒适承重表、4 张订单小票、预设命名词库 |
| `world/src/forge-rules.js` | 十格配料汇总与换轻建议、订单评估（轻剑上限/重剑下限/纯金约束）、工艺步骤评估（点按/蓄力/淬火/开刃）、原理判定隐藏剑「燕返」（不锁死单一数组）、合金熔炼守恒 |
| `world/src/forge-combat.js` | 独立战斗参数与单一非叠加暴击表、Mulberry32 固定随机种子木桩试刀（含薄刃高维护系数与三人武器差异） |
| `world/src/art-theme.js` | Claude 美术对接契约 `window.__CLAUDE_ART_HOOKS__`、CSS 变量热替换、统一武器/反翼「燕返」SVG 绘制、3 处可跳过非阻塞表现层 |
| `world/src/notebook-overlay.js` | 铁匠手记（`配方/图鉴` 关发光切换、`⚔️ 试刀对照`、`材/合金` 熔炼室、`见闻/目标` 钉选目标与无好感数字见闻录） |
| `world/CLAUDE_ART_HANDOFF.md` | 给 Claude 后续升级美术/表现层的完整字段契约、JSON 样例与替换入口说明 |

## 3. 一键复测命令与平台边界声明

```bash
# 1. 启动本地开发服（仓库根目录）
npx vite --host --port 5181 --strictPort

# 2. 一键复测第三轮 6 组（F01–F36，产出 evidence/forge-summary-report.json）
WORLD_URL="http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1" \
node docs/collab/gemini/world/tests/run-forge-all.mjs

# 3. 回归验证第二轮大世界 9 组（W01–W48 + 首轮 01–08）
WORLD_URL="http://127.0.0.1:5181/docs/collab/gemini/world/index.html?noEnemies=1" \
PROTO_URL="http://127.0.0.1:5181/docs/collab/gemini/index.html" \
node docs/collab/gemini/world/tests/run-all.mjs

# 4. 主工程基线回归与 ESM 语法检查
npm test && npm run build
for f in docs/collab/gemini/world/src/*.js docs/collab/gemini/world/tests/*.mjs; do node --check "$f" || exit 1; done
```

> **数据与平台边界声明**：
> - 原型内所有材料价格、合金配比、试刀数值、赏金、寄售估值与事件线索均为**试玩模拟数据**，不代表主工程正式数值或已上线功能。
> - 全部浏览器验证均在 **macOS 桌面无头 Chromium（CDP `Input.dispatchTouchEvent` 触屏模拟）** 完成，**未在真实 iOS/Android 手机或 B 站 Toy 容器内实测**。
