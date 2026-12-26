# 项目说明

- 开始任何工作前先读 `docs/玩法设计.md` 和 `AI_AGENT_HANDOFF.md`；`docs/玩法设计.md` 是当前线上玩法依据，`AI_AGENT_HANDOFF.md` 是跨 AI（GPT / Claude / Antigravity）全量交接记录。
- 每次讨论改变了方案，都要同步更新 `docs/玩法设计.md`（含“决定记录”）。
- **强制交接同步规则**：每一次执行操作、讨论出新方案、调用工具或修改代码后，都必须把调用的工具、做的具体工作、新增/修改的玩法与完整细节**一字不漏地同步写入 `AI_AGENT_HANDOFF.md`**，方便随时无缝切换或对接 GPT / Claude。
- 地区一的 demo 已做好（用户 2026-12-26 确认开工）。新增大块内容前，先和用户确认方案。正式美术放在最后。
- 和用户用中文沟通，简洁、讲清逻辑链。

## 代码
- `src/sim/`：规则和数值，不依赖画面。**所有数值只在 `src/sim/data.ts`**，改了要同步设计文档。
- `src/ui/`：画面。`games/` 是 9 个打造小游戏，`app.ts` 是界面流程。
- `src/platform.ts`：存档等平台能力的唯一出口，接 Toy SDK 时只改这里。
- `npm run dev` 开发，`npm test` 测试（含掉落概率统计和难度模拟），`npm run build` 输出到 `dist/`。
