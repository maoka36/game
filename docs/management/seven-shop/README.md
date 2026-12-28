# 七号铺 · 试玩 bc02009

[单页试玩文件](https://github.com/maoka36/game/blob/bc02009dd17f7b984e69f16e1b42f63d1f5099e5/index.html) · [玩法与启动](https://github.com/maoka36/game/blob/bc02009dd17f7b984e69f16e1b42f63d1f5099e5/README.md) · [验收数据](results.json) · [六单报价](economy.json) · [四组启动词](../P01_START.md)

GitHub 选择 Download raw file 下载单页。浏览器以同一来源存档。换浏览器、端口或本地文件路径时，可能读不到原进度。需要固定存档位置时将文件命名为 index.html，在其目录运行 `python3 -m http.server 5180 --bind 127.0.0.1`，用同一浏览器在本机访问 http://127.0.0.1:5180/ 。

## 本次改动

| 提交 | 试玩里能看到什么 | 复验 |
|---|---|---|
| [8f2f230](https://github.com/maoka36/game/commit/8f2f23079fb3cc90a3d9a3d58997c15a1374d631) | 同一浏览器两页进度不同时，旧页暂停并可重读。写入失败可在设置重试 | 两标签开局、其他键、重开、存储空间不足和重试 |
| [cb69378](https://github.com/maoka36/game/commit/cb6937854dc24def579cda1bc92286141cdacd93) | 旋转后不再沿旧方向行走。按锤时显示蓄力，移开取消。切手记保留剑坯 | 转屏、取消触控、锻打中断、重新读档 |
| [bc02009](https://github.com/maoka36/game/commit/bc02009dd17f7b984e69f16e1b42f63d1f5099e5) | 初学仍是十份轻铁。解锁后从手记把已会配方夹入书签，到铁砧点「方案」试配 | 三种窗口验证库存、订单和锁格提示。撤回同时还原槽位、锁和工艺 |

<img src="pinned.png" alt="手记书签" width="200"> <img src="plans.png" alt="铁砧试配" width="200"> <img src="conflict.png" alt="锁格冲突" width="200">

<img src="paused.png" alt="旧页暂停" width="200"> <img src="charged.png" alt="蓄力反馈" width="200"> <img src="second-paid.png" alt="续单收款" width="200">

## 验收边界

- main 与 codex/v01-integration 从 [a427d52](../MAIN_DEMO.md) 快进到 bc02009。独立检出重建单页，核对远端入口与 ZIP 内容。源码改动后用 `npm run demo:refresh` 更新入口，`python3 capital/package.py` 打包。复验方法见 [capital/README.md](https://github.com/maoka36/game/blob/bc02009dd17f7b984e69f16e1b42f63d1f5099e5/capital/README.md)。
- 69 项单测通过。Chromium 跑 8 条路线共 89 个余额检查点，含两公会触控、首炉、续单、坏档、锻打中断和三种尺寸的试配。四种尺寸共观察 1,519 帧，未发现额外横移或纵移。
- 从上一版三锤剑坯继续，80 金未变，18 轻铁变 8，成剑一件。修剑、带小费首单、领订金、退款、重领、收尾款路线最终为 347 金。
- 43,758 种计数配比按相同工艺条件对比，新旧版各 370 种满足对照条件，变化 0。六单报价结果相同。估值与实际现金分开，公式合格不等于开局可交。未调价。
- 测试为浏览器模拟，未验实体 iOS 或 Android。数据存在本机，未提供云同步。多标签冲突保护不能保证两个标签完全同时写入时的原子性。

## 人物版本

[Claude A08 的艾琳](https://github.com/maoka36/game/tree/f211ceba992fadcd75e5e093df2395648ba798fc/docs/collab/claude/eileen) 已选二号短发，四视图、站姿和 11 张表情随 e518119 带入 A09。主创还要看整套效果并陆续修整其他人物。main 继续用现有巡哨人物与佩剑，待补走路、转身、扶剑、街上小人表情及遮挡验证。不要把整条 A08 分支合入游戏。

### [独立对话试装 15598ef](https://github.com/maoka36/game/tree/15598efcb4113488333a9ad6e9bb0e5bcc38be8e)

[单页](https://github.com/maoka36/game/blob/15598efcb4113488333a9ad6e9bb0e5bcc38be8e/index.html) · [验证方法](https://github.com/maoka36/game/blob/15598efcb4113488333a9ad6e9bb0e5bcc38be8e/capital/README.md#人物试装) · [横屏初遇](portrait-844x390.png)

只在 codex/eileen-portrait-preview。首次巡哨用平静表情，第一次认出已交付的巡防剑微笑，之后再见恢复平静并改口招呼。只打包这两张原图，沿用原始回访记录。未给其他人物换图。69 项单测通过。320×568 和 844×390 模拟窗口从新档出门看初遇，390×844 跑全程交付、后屋挂签、两次见艾琳和刷新，三次余额都是 178，手记只记一条。使用独立端口或独立浏览器配置试玩，以隔离正式包存档。

<img src="portrait-320x568.png" width="200" alt="交剑前"> <img src="eileen.png" width="200" alt="认出炉印"> <img src="eileen-return.png" width="200" alt="再次见面">
