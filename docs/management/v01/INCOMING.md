# 修订版之后的两项交付

[试玩包](https://github.com/maoka36/game/blob/0fd0a2ace28295a6819444343bb4d97ab1853bf3/releases/forge-v01-9ab0700.zip) 发布时采用的是 Gemini e376475 与 Claude A08 的运行内容。下面两项均在单独工作树核对，未并入 9ab0700，也未更改协作者分支。Grok 仍为 017aa6e，本次未收到新提交。

## 1　先接王都的回访和横屏手记

[Gemini d088f5e](https://github.com/maoka36/game/blob/d088f5ea0aba6dc34a706157b4702c1c8132798b/docs/collab/gemini/world/CODEX_CITY_LIFE_HANDOFF.md) 比已用基线多两次提交。主要新增了先做成生意再见格雷文时的反应、横屏手记滚动、巡哨路径和指引坐标，以及两条新档验证和交接材料。按 CITY_LIFE_PROGRESS.md 建出独立页，index.html 和 assets/index-CDsAkHoK.js 与上传 ZIP 各自逐字节相同。

[独立测试 4/4 通过](evidence/l16.txt)，包含艾拉顺序线、莱恩反向线、两把剑不同使用反馈及三种视口。首次直接调用 Chromium 未连上调试端口，第二次与前一进程争用 Vite 项目，页面未能打开。使用隔离浏览器目录、单独服务并确认入口可访问后运行原版 run-city-life-all.mjs。无 noEnemies 参数。原有脚本在隔离工作树里重写自己的截图与轨迹，未覆盖作者文件。

合并预检只有一个文本冲突，在 docs/collab/gemini/world/src/notebook-overlay.js。应保留已解锁材料和十格配方，选取横屏高度修正。chapter1-overlays.js 中按实绩初见格雷文的台词值得接，需改成金狮大厅内的对白，避免出现内部编号。地图、手记、剧情指引须与真实巡哨路径同步。

[坐标采样脚本](tests/patrol-compare.mjs) 和 [结果](evidence/patrol-compare.jsonl) 通过集成版 capital/space.js 的 patrolPoint 把两批路线分别投到正式街面，每 0.1 秒取一点，各 750 点全部可走。仍需验证可接近距离、对话朝向、重载和指引位置。不要把旧图的原始世界坐标直接用作屏幕像素。接入后重跑普通线、先找梅芙线、先交件后见格雷文和横屏手记。

## 2　再接有缘由的表情

[Claude 3d7b762](https://github.com/maoka36/game/tree/3d7b762b172c26ce11b605fd11e8524c5bddfbf2/docs/collab/claude/faces) 在 A08 之后追加五次提交。样片复建 SHA-256 与交付文件一致，均为 b68a6abe901ebcda8c84d83416fcafa98f1d4e2b6a4e2cd4ab654e933d739a59。运行作者测试时改用本机静态服务和系统 Chromium。样片检查含指定地点和事件注入，不能当作正式版的游玩回归。

[四组原断言结果](evidence/faces.txt) 中 shop、look、street 通过。rooms 的一项在加载后等 900 毫秒，再把梅芙当成正在工作，实际那一帧已经可能转入迎客。[按动作观察](tests/face-timeline.py) 不写游戏状态，三种窗口的[动作记录](evidence/face-timeline.jsonl)均出现工作时平静、请人坐时微笑、等待后恢复。390×844 的同一检测时点已在 notice，另两种仍在 busy。接入时以动作事件为准，保留原脚本失败记录。

把表情贴片和角色动作接到实际订单、人物对话与锻造结果，去掉演示切换器。核对交付、重载、闲置和反复交谈。特别检查非白羽交件是否有反应，避免用物品创建代替成功交付。对话尽量按人物身份识别，避免把台词本身当成唯一键。

[艾琳三种脸型](https://github.com/maoka36/game/blob/3d7b762b172c26ce11b605fd11e8524c5bddfbf2/docs/collab/claude/eileen/艾琳脸型参考.png) 仍为候选图，主创选定后再画方向、步态、扶剑和表情，保留缺口塔盾。其余人的接入可先做。Claude 记录酒馆命名交给 Codex，当前试玩沿用铜壶酒馆。

## 再下一步

先让玩家试着不看攻略走到后屋，测试实体手机上的触控、读档和横屏。随后从北门到第一处岔路做一段完整外景，检验同一视角下的探路、采料、带回、锻造、交付和居民反应。暂不铺大批新区域。经营方面保留[价差对照](ECONOMY.md)，下一轮先观察玩家的选择。
