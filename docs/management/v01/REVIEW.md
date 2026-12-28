# 固定提交验收与可复现入口

## 修订版 9ab0700

[当前包](https://github.com/maoka36/game/blob/0fd0a2ace28295a6819444343bb4d97ab1853bf3/releases/forge-v01-9ab0700.zip) · [构建记录](evidence/quote-build.txt) · [15 条复验路线](evidence/quote-routes.json) · [两笔生意](ECONOMY.md) · [后续来件](INCOMING.md)

源码 9ab0700，发布 0fd0a2a。全新工作树 npm ci、npm test（7 文件共 50 项）、npm run build、python3 capital/package.py 均成功。初次 npm ci --offline 缓存不足，使用专用缓存和锁文件重新安装。与受测包对比 ZIP 和 HTML 均逐字节相同。与旧版 2e4bfc8 的订单复算 JSON 完全相同。

本地静态目录下解压测试，运行 capital/tests/journey.py 并加 --standalone。15 次退出码全为 0 且日志以对应 PASS 结尾。共 277 份快照，余额核对全部通过，浏览器记录 59 次文档加载，没有额外的 HTTP 资源请求和 WebSocket。这里的浏览器禁止直接访问本地文件，因此 file 协议未验证。没有实体手机、B 站或玩家留存数据。

- 用 390×844 按正常顺序找到格雷文、诺拉、梅芙，确认重载后回访挂签与巡哨。另以 844×390 从后屋先接触梅芙，暂缓后再接。纯触控路线分别在 320×568、390×844、844×390 交剑。另测商业街初访、独自出城、布兰同行和异常存档。
- 独立测试十轻铁自用和寄售。木柄巡防单分别使用 1、2、3、4 钢，含一次 --steel 1 --followup。见[四钢皮缠柄](evidence/quote-custom-billet.png)、[换木柄](evidence/quote-wood.png)、[省钢方案](evidence/quote-order-detail.png)、[订金余额](evidence/quote-balance.png)、[补付余款](evidence/quote-remainder.png)、[大公会来信](evidence/quote-invitation.png)。
- 开发时，按钮外侧 2 像素发光让测试误报溢出，现直接检查内容、位置和按钮是否交叠。旧 CSS 下快速领票会挡住标题，修订版进入配料页后隐藏接单提示。初版 13 次验收及性能数据在下方单列。

## 初版和协作者的历史基线

以下为隔离执行，不混用集成版的新地图和已发布样片。机器浏览器为 Linux Chromium，触控为软件模拟，未在实体手机上测发热和续航。

## Codex C02 · Gemini

[24d58a8 原始结果](evidence/c16.txt)。根单测 37，旧页构建与订单穷举 43 项通过。世界目录 tests 下 run-continuity-all.mjs 4/4，run-rework-all.mjs 8/8，含两条不同新档路线、实际开敌、半炉重载、系统停写、账目、交付、S1 和 S2。启动方法见 [C01](C01.md)。独立运行 docs/collab/codex/continuity/continuity-check.mjs 时第一次在单杀前提失败，上述总套件第二次通过。保留第一次失败。双敌检查按两只怪的编号确认了连续刷新、室内往返、散落物身份、自然重生与静止停写。

[补充脚本](tests/trails.mjs)从受测仓库根执行，使用相同 WORLD_URL、CHROME_BIN。参数依次传 meadow east west meadow。[两次草坡、东矿井和西桥](evidence/trails.jsonl)均通过。不修改玩家位置或数据。脚本只检查经过的路径，未据此宣布所有随机组合无缺陷。

[e376475 的 L01–L12](evidence/l.txt) 三个 check-city-life-b*.mjs 通过。冲突凭据、巡防停走、回访、押金持有与退款后再交付、第二把剑不覆盖第一把、无剧透与空闲写入均有检查。L13–16 仍按独立提交另验。

## Codex C03 · Claude

在 aca6bde 的 docs/collab/claude 下分别运行 royal/play 和 halls/play 的 check.mjs、build.mjs（参数为该提交的大地图目录及临时 HTML）。与源码中 index.html 的 SHA256 完全一致。第六轮 a89fcc9186b7d8d7e49599823f170a81fdb771ecaebb4728bc881119fe2b4388，第七轮 a52f337d9c23a74f2d509d412b1bbae18ec48baa3963329111a98448341ae73b。test.cjs 只把文件地址改为本机 HTTP 目录、指定系统浏览器，未改断言。第六轮 [9 项浏览器结果](evidence/royal.txt)，第七轮 [10 项浏览器结果](evidence/halls.txt)。第七轮三尺寸完整往返 6 次换门，含 320×568、390×844 和 844×390。各门重复 10 次，长按、折回、画面缺失、减动效、步态和低速 CPU 模拟均通过。原样片机制与集成版分别计分。

## Grok 首轮

远端在首轮验收期间前进至 017aa6e。独立工作树按顺序运行 node docs/collab/grok/round1/run.mjs --quick 和 --full。[运行记录](evidence/x1.txt)。复查 git diff，变化仅为 Node 版本和耗时，配方、数据、结论与原件一致。43,758 种计数配比中有 356 种满足该脚本的条件，这个占比不能当成玩家真实发现率。计算能复现，平衡设计仍须根据游戏验证。未改正式暴击和配方门槛。

## 交接

C04 归档提交 b65c5ea。C05 接口 5c6277d 和 ab5869f。C06 基础整合 524d9a7。下次以 [最新入口](../NEXT_SESSION.md) 为准。

## V0.1 追加复验

[最新版本与下一步](HANDOFF.md) 优先于上文的旧进度。运行版本为 2e4bfc8，包在 ac9d61a。独立分支的测试结果和集成结果分开记录。

### 原始分支和回归

- **C16 收尾**　[原始测试后两批](evidence/c16-tail.txt) 锻造 6/6，探索 9/9。之前的连续性 4/4、返工 8/8 仍保留。
- **旧地图回归**　[失败点和复跑结果](evidence/regression.txt) 包含两次调查。第一次回访文案缩短后缺失「同一把剑」的确认语，c0cbe82 补回，原 L09–12 脚本复跑通过。草甸旧脚本假设只能先杀一只，双杀会触发错误。随后按每个 spawnId 和绝对刷新时刻校验，第二次遇到拾取延后。再按掉落编号、已拾数量和金币差额核对，两次观察均守恒。修订后的旧图连续性 4/4 通过。单独用 `node docs/collab/codex/continuity/continuity-check.mjs --pair` 复现 sp_m1 和 sp_m2 同时倒下，耐久保持 63，待拾 wd-4 的 12 金令余额 95→107→107。早先 98→115 那一份未记录当时的钱袋编号，不能倒推为已证明的同一条记录。
- **Claude A08**　[a549e3e 的隔离样片结果](evidence/market.txt) 默认与备用摆设连通检查、构建和十二项浏览器项目均通过。原始 HTML 和重建 SHA-256 相同。对话、长按、重复进出、巡逻、接缝、遮挡和整圈测试独立运行。三种尺寸都未踩出地面，脚下最大帧位移分别为 3.8、4.0、5.2 美术像素，顺序为 320×568、390×844、844×390。测得的 60 帧与四倍 CPU 降速下 54 帧只描述作者样片在这台浏览器的结果。高负载时铜壶架的偶发漏响应仍要留意。最终资源与 c369745 的运行图片相同。
- **配料**　[43,758 种计数配比](evidence/recipe-delta.json) 按九种可用材料填十格，忽略同料异序。12,870 种含羽钢的配比受到精度修正。满足指定工艺下燕返条件的配比由 356 变为 370，新增 14，没有丢失。两轻铁、两银、三秘银、三羽钢的锋利度与韧性由 28.01 和 15.99 修为 28 和 16。没有降低门槛。对称重排和工艺操作的概率未建模，该数值并非玩家实际发现率。

### 可玩包验证

[干净提交重建](evidence/build.txt) 通过 47 项单测、旧入口构建和王都单页构建。解包的 index.html 与干净工作树重建的文件相同。静态子目录实跑 story、saves、field、escort、tip、consign、equip 和触控路线。market 和 wander 在同一份字节的独立静态目录跑。开发服务器的 /capital/ 也独立验证过异常档。每条路线独立创角。用 [路线实测表](evidence/routes.json) 查看各节点，未使用截屏预置存档代替游戏过程。

| 实测 | 结果 |
|---|---|
| [配料](evidence/story-390x844-materials.png) → [交件](evidence/story-390x844-receipt.png) | 八轻铁两精钢，重 12、锋利度 24、韧性 22、料值 84 金。六锤后纠偏并刷新，继续压印上架。实收 98 金，余额 80→178。 |
| [挂签](evidence/story-390x844-delivered.png) → [艾琳](evidence/story-390x844-eileen.png) | 390 竖屏这份新档物品 sw-forged-my6jm9bj-20c、流水 led-1、收据 OD-2632。先看架再找人。另一个横屏新档先找人再看架，余额不变，回访记忆只记一次。 |
| [早班面包](evidence/wander-844x390-reserved.png) · [陌生人进酒馆](evidence/market-320x568-news.png) | 横屏新档跳过格雷文与诺拉，先暂缓后接单。交件后对话提到七号铺。320 小屏新档尚未接单时不提前提及艾琳领剑。两间市场屋内都刷新过，能回铺。 |
| [木柄](evidence/tip-390x844-receipt.png) | 修断剑取得 15 金后接巡防单，木柄多付 10 金，余额 95→203。 |
| 不合白羽订单的十轻铁 | 自用与寄售分别新开一档。铁 18→8，钢 4→4。自用变为 equipped:smith，余额仍为 80。寄售先撤销，确认后变为 consigned:guild，只到账 69 金。原订单都未结清。 |
| [同行出城](evidence/escort-390x844-companions.png) | 北门进出、野外刷新、带布兰回铺。另跑无同伴 320 小屏往返。 |
| 异常档 | 损坏 JSON 与未来版本保留原文，只进临时模式。新档可正常保存。两把旧存档键均保留。 |

测试修正也计入记录。新档柜台起初只显示白羽单，第一版脚本错误地试点了尚未显示的巡防单。改用白羽单检查不合单，点击莉雅的订单卡后再离开柜台。木柄测试先按实际流程修理断剑。手指保持向下可能自动过门，控件测试改为等过门结束，必要时再按出口。早期外层批脚本误读了计时命令的退出码。最终证据逐个检查进程日志的 PASS 结尾，并复核每一张记录里的账目。

### 集成包触控与帧间隔

[增补脚本 def548a](https://github.com/maoka36/game/tree/def548a8bffd912b6e1576d1911992a78bc61e0a/capital/tests) 仅更新测试和复验说明。320×568、390×844、844×390 都在解压包通过持续触控。模拟手指走出铺门，穿过广场，找格雷文和诺拉，穿过侧拱走到梅芙身边，接单回铺，到柜台，再去铁砧。首次重载前键盘事件为零。交易时验证按压印实际消耗 8 轻铁 2 精钢，交件后库存不再额外扣减，首单到账 98 金。 [13 条路线详情](evidence/routes.json) 逐一按最后一行通过标记审核。其中 story 和 wander 使用按键加触控，touch 单独覆盖持续触控。

[集成版采样](evidence/timing.jsonl) 每个窗口新开独立浏览器上下文。Linux Chromium 156，设备像素比 2。本机静态服务到加载页消失约 745–752 毫秒。铁匠街从 x=160 向右至约 522 用时 2.7 秒，每个尺寸采样 162–163 个帧间隔。三个尺寸的回调频率为 59.6、60、60 Hz，95 分位为 16.8、16.7、16.8 毫秒。模拟 CPU 四倍减速后 390×844 加载耗时约 2,637 毫秒，短路段帧间隔 95 分位为 16.7 毫秒。仅衡量该路段的 requestAnimationFrame 回调，角色动作帧、战斗压力、完整城镇巡游和真机功耗不能由这项单独推断。
