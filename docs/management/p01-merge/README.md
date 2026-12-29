# 七号铺 · 街坊簿与人物动作

[单页试玩 401cdfa](https://github.com/maoka36/game/blob/401cdfa95920fad27e4347796f73fd0e58c06048/index.html) · [合并差异](https://github.com/maoka36/game/compare/bc02009...401cdfa) · [测试记录与包体校验](results.json) · [上版](../seven-shop/README.md)

main 和 codex/v01-integration 已从 bc02009 快进到 401cdfa。codex/p01-city-merge 保留本次集成点。GitHub 下载单页请用 Download raw file，接老进度沿用同一浏览器、地址和端口。

## 交付范围

- Gemini a4ca403。六件街坊委托已接进「手记 → 街坊」。补挂钩可选择用一份轻铁或敲直应急。确认收铺才推进街坊簿，已接和暂缓的事会留下。首把巡防剑、借出和寄存都核实原记录。世界层一次保存库存变动与带版本的 notebook.shopJournal，坏档或未知版本的簿子不覆盖。
- Claude 1c2da44。移入 A09 运行素材、动作调度、表情和停步修正。短发艾琳的剑取自真实交付，首次认出时微笑，再见恢复平静。纳入 15598ef 对话试装。艾拉三号两张头像用于收铺，新造型走路、持锤和看剑动作尚缺。原画源文件仍在美术分支，旧引擎和样片控制器不进正式包。
- Claude aa14518。[熔炼和锻打](https://github.com/maoka36/game/blob/401cdfa95920fad27e4347796f73fd0e58c06048/docs/collab/p01/forge-lab/claude/smelt-hammer.html)与[另外三道工序](https://github.com/maoka36/game/blob/401cdfa95920fad27e4347796f73fd0e58c06048/docs/collab/p01/forge-lab/claude/sketch.html)在 main 单独下载。去掉远程字体依赖，未改变正式锻造和存档。

## 复验

1. 正式包 76 项单测，Claude 15 项调度和 23 项步态，Gemini 独立逻辑三批 15 项含 1,000 组固定种子。两棵工作树重建的 HTML 和压缩包逐字节一致，远端根页与本地单页对象相同。
2. Chromium 触控，320×568、390×844、844×390。开铺、补钩、寄放长拨、取消收铺、次日取回，三次刷新仍只扣一份铁。390×844 另测进金狮、见诺拉、进后屋、锻造、交付、回访剑架、两次见艾琳、回铺读巡防回信及刷新。320×568 未交剑时只见普通问候。
3. 用 bc02009 正常开局的存档载入新版，免费修钩再读档，角色、库存、锻造、主线、收据和账本保留。双页暂停、重开、空间不足与重试通过。390×844 贴墙移动采样 384 帧，额外偏移峰值为零。
4. 两份工序页通过断网环境下的交互冒烟。测试来自浏览器模拟，仍待真实手机检查长时间运行和切后台。新工序待主创选型。

<img src="today.png" width="180" alt="开铺来信"> <img src="close.png" width="180" alt="收铺确认"> <img src="tomorrow.png" width="180" alt="次日营业">

<img src="eileen.png" width="180" alt="认出炉印"> <img src="return.png" width="180" alt="再见艾琳"> <img src="patrol-note.png" width="180" alt="回铺读信">

<img src="wide.png" width="580" alt="横屏选择修理方法">

[工序样片截图](hammer.png)
