# 项目说明

- 开始任何工作前先读 `docs/玩法设计.md` 和 `AI_AGENT_HANDOFF.md`；`docs/玩法设计.md` 是当前线上玩法依据，`AI_AGENT_HANDOFF.md` 是跨 AI（GPT / Claude / Antigravity）全量交接记录。
- 每次讨论改变了方案，都要同步更新 `docs/玩法设计.md`（含“决定记录”）。
- **强制交接同步规则**：每一次执行操作、讨论出新方案、调用工具或修改代码后，都必须把调用的工具、做的具体工作、新增/修改的玩法与完整细节**一字不漏地同步写入 `AI_AGENT_HANDOFF.md`**，方便随时无缝切换或对接 GPT / Claude。
- 地区一的 demo 已做好（用户 2026-12-26 确认开工）。新增大块内容前，先和用户确认方案。正式美术放在最后。
- 和用户用中文沟通，简洁、讲清逻辑链。

## 代码

- 编辑 capital 下的场景与入口。仓库根目录 index.html 是打包成品，勿逐行读取或手改。
- src/sim 保留模拟、战斗和城外数据，src/ui/anime.ts 仍绘制野外地形。旧闯关页面见 [归档](docs/ARCHIVE.md)。
- docs/collab/gemini/world/src 中包含实际的王都状态、存档、锻造和订单。调整参数前检查对应数据表、设计文档和测试。
- npm run dev 开发，npm test 测试，npm run build 构建到 dist。要更新已发布的单页时运行 npm run demo:refresh。
