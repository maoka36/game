# 旧原型归档

## 主线切换到七号铺

旧版全部文件可从 [cf41879](https://github.com/maoka36/game/tree/cf418793c90bdbed80d60e7f5eabc25568f6954e) 找回。需要重现时另建工作树即可。

```sh
git worktree add --detach ../seven-before-camera cf418793c90bdbed80d60e7f5eabc25568f6954e
```

- [旧闯关界面](https://github.com/maoka36/game/tree/cf418793c90bdbed80d60e7f5eabc25568f6954e/src/ui) 含抽屉、战斗页、炮台和旧小游戏。旧的 main.ts 与 platform.ts 只服务这一入口。新版继续使用世界模拟、测试与野外地形，保留绘图所需的调色函数。
- [独立按钮样片](https://github.com/maoka36/game/tree/cf418793c90bdbed80d60e7f5eabc25568f6954e/docs/collab/gemini) 含早期场景、专用样式、单独存储、截图和配套测试。世界运行时仍使用同目录的 art、audio、data 和 world。测试入口 world/tests/run-all.mjs 已去掉依赖废弃页面的那一组。
- [修复前的七号铺 ZIP](https://github.com/maoka36/game/blob/cf418793c90bdbed80d60e7f5eabc25568f6954e/releases/forge-v01-db5df24.zip) 仍可下载。当前主线只保留一份可直接打开的成品，按根目录说明可重打 ZIP。

## 更早的归档

C04 只在集成分支移走已停止使用的独立原型、概念图和三个旧发行包。未改写历史，保留全部测试、校验截图、玩法源文件和主创记录。点击下列固定提交可取回原件。

- [docs/codex](https://github.com/maoka36/game/tree/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/codex)
- [docs/antigravity](https://github.com/maoka36/game/tree/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/antigravity)
- [docs/collab/codex/continuity/world-19f3178.zip](https://github.com/maoka36/game/blob/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/collab/codex/continuity/world-19f3178.zip)
- [docs/collab/codex/save-durability/world-e301e74.zip](https://github.com/maoka36/game/blob/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/collab/codex/save-durability/world-e301e74.zip)
- [docs/collab/gemini/world/world-continuity-preview.zip](https://github.com/maoka36/game/blob/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/collab/gemini/world/world-continuity-preview.zip)
