# 七号铺 · main 试玩版

[当前状态](PROJECT_STATUS.md) · [接续步骤](NEXT_SESSION.md)。以下内容保留原版本语境，状态以对应验收提交为准。

## 历史记录

**[当前试玩 401cdfa · 复验和截图](p01-merge/README.md)**　游戏分支 main、codex/v01-integration 和 codex/p01-city-merge 一致。Gemini 到 a4ca403，Claude 表情到 1c2da44，锻造小样到 aa14518，已整合。后续只查这些提交之后的增量。

先由主创选定是否将新工序加入首炉。艾拉三号还需补行走和手部动作，真机需覆盖切后台。Grok 与 DeepSeek 维持各自原验收状态。

## 之前的记录

**[历史试玩 bc02009](seven-shop/README.md)** · [四组启动词和验收起点](P01_START.md) · [历史验收](P01.md)

## 历史版 a427d52 · 镜头修复与清理

[下载单页](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/index.html) · [玩法和启动](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/README.md) · [验收数据](main-demo/checks.json) · [分工与上一版记录](P01.md)

GitHub 中打开单页后选择 Download raw file。要稳定存档，在文件夹运行 `python3 -m http.server 5180 --bind 127.0.0.1`，用同一浏览器打开 [本机试玩](http://127.0.0.1:5180/)。手机按住地面拖动，电脑用方向键或 WASD，靠近后按 E。

## 发布与维护

- main 从 aca926a 快进到 [a427d52](https://github.com/maoka36/game/commit/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e)，codex/v01-integration 同步。已核对远端根页、独立检出的构建结果、交付的 HTML 和 ZIP 内的 index.html，四者字节一致。
- 根目录 index.html 是生成文件。改动从 capital/main.js、capital/index.html 或对应模块开始，运行 `npm run demo:refresh` 更新首页。开发服务跳转到 /capital/。另用 `python3 capital/package.py` 可生成 ZIP。
- 清走旧闯关界面和独立按钮样片，连同专用入口、样式、旧测试、截图及上版重复包，共移除 53 个文件。保留世界模拟、地形、共用美术与音频、仍使用的世界代码和测试。[恢复路径](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/docs/ARCHIVE.md)。
- [上一版包](https://github.com/maoka36/game/blob/cf418793c90bdbed80d60e7f5eabc25568f6954e/releases/forge-v01-db5df24.zip) 的 17 条路线单独记录在 [P01](P01.md)。本页只计算现版重跑的测试。

## 手机镜头

旧版先裁剪了店内画面，门口逻辑又平移整帧。走到学徒旁边时，右边露出黑色，脚下露出街砖。现版采用[室内取景](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/capital/pixel/shop-camera.js)，中间区域保持固定，接近屏幕边缘时在房间内跟随。只有确认进出门时才[切换整帧](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/capital/halls/play/doors.js)，遵守跳过动画和减少闪烁设置。

| 390 × 844 修复前 | 修复后 | 走到右侧 |
| --- | --- | --- |
| <img src="main-demo/before.png" width="230" alt="露出黑边和街砖"> | <img src="main-demo/after.png" width="230" alt="同一段拖动，店内画面填满屏幕"> | <img src="main-demo/edge.png" width="230" alt="靠近右墙"> |

对比时仅采样完整房间裁剪帧，过滤旧版局部家具绘制。旧版 390 × 844 的额外水平、垂直偏移峰值分别为 49、97。现版 320 × 568、390 × 844、412 × 915、844 × 390 共 1,564 帧，额外偏移均为零，裁剪框全部在底图内。复验工具为 [camera.py](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/capital/tests/camera.py)。

## 现版验收

独立检出运行 npm ci、npm test、npm run build，通过 62 项单测。开发、静态和预览三个入口盖章后都进入店内。1280 × 800 用键盘走动、互动并刷新。使用 Chromium 和 Playwright 模拟不同视口，未实测实体手机或 file 协议。

| 浏览器路线 | 检查结果 |
| --- | --- |
| first 320 × 568 | 首炉锻打、压印与解锁 |
| touch 390 × 844 | 触控走完两家公会并回铺接单、交货和查配方 |
| escort 390 × 844 | 修剑、邀布兰同行、出城再回铺 |
| saves 844 × 390 | 损坏和不兼容存档保护 |
| story 390 × 844 | 金狮、街灯、交剑收据和巡哨回访 |
| tip 390 × 844，1 钢，含续单 | 退款后可重新收取 35 金订金，尾款为 109 金 |

上述六条路线有 107 个检查点，现金都与流水一致。路线与余额见[数据记录](main-demo/checks.json)。
