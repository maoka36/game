# Gemini 独立试玩 · 自动化验证运行说明（G23）

所有测试脚本使用 **Node 24 内置能力 + 本地 Chrome Headless CDP**，不增加任何 `package.json` 依赖，不修改主程序或正式存档。

## 前置条件

1. 在仓库根目录启动开发服务（默认 5173 端口；若已有实例运行，可用 `--port 5179 --bypass-lock`）：
   ```bash
   npm run dev -- --port 5179 --bypass-lock
   ```
2. 本地已安装 Google Chrome（macOS 默认路径 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`；其他平台可通过环境变量 `CHROME_BIN` 指定）。

## 运行方式

### 一键全量回归（G01–G24）
```bash
PROTO_URL=http://127.0.0.1:5179/docs/collab/gemini/index.html node docs/collab/gemini/tests/run-all.mjs
```

### 按批次单独运行
```bash
node docs/collab/gemini/tests/check-batch1.mjs   # G01–G04 白羽小票八例、取消、双击、重试、空/错恢复
node docs/collab/gemini/tests/check-batch2.mjs   # G05–G08 五品三尺寸关发光、莉雅/布兰空手、西桥双路线与修护手
node docs/collab/gemini/tests/check-batch3.mjs   # G09–G12 两试坯、局部形变、触铁出火星、冷却/停表/纠偏、跳过动画
node docs/collab/gemini/tests/check-batch4.mjs   # G13–G16 24+24无输入执照、旧铺布兰断剑、北门风车村、公会D→B
node docs/collab/gemini/tests/check-batch5.mjs   # G17–G20 8/12/16/20分页背包安全格、4/5+3满包拾取、旧剑不复活、地图账本
```
> 注：为避免被仓库根目录 `npm test`（Vitest）误扫，独立端到端脚本均采用 `check-batch*.mjs` / `run-all.mjs` 命名，确保主工程 4 文件 37 项单测零干扰。

## 覆盖检查项清单

- **白羽小票八例**：核对 `../feather.json` 全部八例的合格状态、拒收原因与模拟报价（`plain=126`、`preferred=138`、其余六例为 `0` 且不可交），以及空货架与加载失败恢复。
- **双击与取消**：取消保留原选中装备；连续快速点击确认交剑仅生成 1 份收据且只入账一次。
- **两条护车路线**：未交剑时由布兰护车（莉雅路线禁用、绝不凭空持剑）；交付 `plain` 与 `preferred` 后分别走通西桥并核对桥上外观差异、南岸重试保留原剑与回店同一炉印修护手。
- **满包与单一归属**：`精钢 4/5` 且其余格满时拾 3 → 装入 1、地上余 2；丢弃腾位后再拾完；旧剑 `#SW-01` 换装售出并模拟入库后库存为 0、售出档为 1。
- **重进与存储降级**：在收据、西桥、回店修护手页面刷新后恢复对应进度且零重复付款；仅读写专用键 `gemini_feather_proto_v1`；`localStorage` 抛 `SecurityError` 时仍可完整试玩。
- **四视口响应式**：验证 `320×568`、`375×667`、`390×844`、`844×390` 无横向溢出、顶底栏不遮挡主舞台、`pointercancel` 中断后可继续操作、减弱闪光与跳过动画开关生效。

## 模拟浏览器与真机的区别说明

- 上述验证运行于 **macOS 本地 Google Chrome Headless（Emulation 移动端视口 + CDP 模拟点击/PointerEvent）**。
- **未在真机硬件验证的项目**：真实 iOS / Android 手指触摸热区误触率、刘海屏/手势条真实 `env(safe-area-inset-*)` 数值、低端机 60fps Canvas 发热与长帧表现、以及 B 站 Toy WebView 容器内的音频自动播放与半屏切换行为。
