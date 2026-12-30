# 无名铁匠 · 像素王都

[全部入口](../README.md) · [按模块定位程序](../docs/程序索引.md)。下方保留原城内版的技术细节和复验命令，连玩与第二炉有各自的启动脚本。

- [街坊簿](../docs/collab/gemini/world/src/shop-notes.js) 使用 Gemini a4ca403 的六件委托，没接到第一单也能用。用 journal v2 子字段保存进度，只有点确认收铺才推进日数。旧档缺字段可以直接开铺，未知版本保留原样。
- [Claude A09](https://github.com/maoka36/game/tree/1c2da440e8ed394bb04313ccaf2f2ab987900e58/docs/collab/claude/a09) 的表演层按人物拆分，渲染层不写档。[艾拉定稿](../docs/collab/claude/ella/艾拉定稿造型.png)和[表情表](../docs/collab/claude/ella/艾拉表情.png)用于下轮补动作。

- 场景、动作、字体与锻造美术来自 [Claude A07](https://github.com/maoka36/game/tree/aca6bdedd8a01bb82e379f32be2c641695e9e319/docs/collab/claude)。只取本轮使用的文件。Fusion Pixel 的字体授权随包保留在 [像素字体许可](pixel/art/FusionPixel-OFL.txt)。
- [世界逻辑](../docs/collab/gemini/world/src)以 Gemini e376475 为基线。游戏页只初始化一次引擎和摇杆。插件只调整本页子类与绘图，不接管模拟、原型全局画布或订单结算。随身物、同伴、任务、流水统一由世界状态管理。陈设按凭据派生。
- 集成版和旧大地图的铺内坐标不同，各自有独立本地存档。切换页面不会自动迁移或覆盖进度。移动时周期存档，停步和离开页面时补存。历史演示的内存沙箱、自动选角、调试换图和测试入口不进入发行包。

## 七号铺镜头

[取景](pixel/shop-camera.js) 把底图、人物与前景裁在同一个画面内。中央有一块固定取景区，靠墙时才沿相应方向跟随。[过门](halls/play/doors.js) 只在场景真的切换时淡化，还在铺内时不再移动整张画布。转屏会丢弃尺寸不匹配的过场帧。

```sh
python3 capital/tests/camera.py http://127.0.0.1:5180/ 390x844 dist/camera
```

## 开业与表情

[开业与指路](interface.js) 只显示一次按设备切换的操作提示。迈步或打开其他面板后提示消失。[带单建议](guide.js) 和 [柜台](../docs/collab/gemini/world/src/counter-overlay.js) 共用 latestMatchingBlade，先检查物品归属与订单条件，再按出炉序号推荐。这不锁定物品，也不会交付或修改价格。

[临时表情](faces/moods.js) 只比较本次页面内的变化，第一次读档不触发。对话与查看商品分开识别，打开面板时暂停表情倒计时。[局部帧](faces/patches.js) 来自 Claude 3d7b762，沿用 143 个动作偏移，缓存单个角色帧，支持市场拼合画布。艾琳仍沿用现有立绘。

## 商业街和室内

[Claude A08 运行素材](https://github.com/maoka36/game/tree/c369745af7c5996b70ff4ffcb4c63501f1c2e453/docs/collab/claude/market)沿用 A07 的像素尺寸与投影。a549e3e 补交记录、截图、测试和录屏，未改这里采用的运行素材。街景、道具遮挡和镇民画布各拼一次，由室内外共享。只安装一套房间逻辑。店员和商品用不同站位，接近出口时优先出门。A08 的临时巡逻点、直达参数、样例订单和开关都不接入。

- 入口在 [main.js](main.js)。[space.js](space.js) 管街面、房间和大地图坐标。街区有自己的坐标系，市场没有把大地图边界往外推。东门关着，面包房内门不通，去后屋请沿河走。北门通现有原野，场外地形与怪物仍属原型画面。
- [街道](royal/play/pixel-district.js) 和 [房间](halls/play/pixel-rooms.js) 负责脚步、遮挡、门和交互距离。[街坊对话](market/lines.js) 只读已核对的交付凭据。柜台上的面包是文字回响，没有设置可领取道具。酒馆名及这组台词是试演稿。
- [账目与回访](../docs/collab/gemini/world/src/city-life-facts.js) 校验订单、物品、流水、买方和持有者。短收据号仅展示。回访不会多交一把剑或再收一笔钱。艾琳仍按世界时钟在广场附近巡逻，商业街没有第二个艾琳。
- [手记](../docs/collab/gemini/world/src/recipe-book.js) 和 [锻造](../docs/collab/gemini/world/src/forge-rules.js) 共用十格计算。按整批折算羽钢等合金，到成坯时再舍入。隐藏剑型仍要求工艺和结构条件。

## 复验命令

先按根目录说明构建并服务静态页。浏览器复验需要 Python Playwright 和 Chromium。可用 `--chrome /path/to/chromium` 指定浏览器。每项在临时浏览器内运行。路线使用按键、触控和只读快照，异常档测试在单独上下文写入测试数据。

```sh
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route first --size 320x568 --standalone
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route first --size 844x390 --standalone
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route story --size 390x844
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route wander --size 844x390
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route market --size 320x568
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route field --size 320x568
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route escort --size 390x844
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route saves --size 844x390
git worktree add --detach ../forge-baseline e376475e72a51897cc03765e6cc2ee021fb2dbb1
node capital/tests/recipes.mjs ../forge-baseline
```

测试截图默认写到 dist/verification。旧地图的 live 回归要使用 Vite 和独立工作树，原测试会更新该工作树的证据文件。静态页、开发页、旧地图、Claude 样片的结果要分开记录。浏览器触控模拟无法代替 Android、iOS 与 B 站容器验证。

## 额外触控与账目检查

在同一静态服务上运行。touch 路线在街面和室内用 CDP 持续拖动手指，走到格雷文、诺拉、梅芙身边，返回炉边，制作、重载、交付。键盘事件计数会在首次读档前检查。tip 检查木柄小费，consign 和 equip 检查不符合白羽单的铁剑去向。每条路线的成功标志为退出码 0 且日志以 PASS 和对应的路线、尺寸结尾。

```sh
set -e
for size in 320x568 390x844 844x390
do
  python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route touch --size "$size"
done
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route tip --size 390x844
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route consign --size 390x844
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route equip --size 320x568
python3 capital/tests/timing.py http://127.0.0.1:5180/capital/
```

性能采样使用单一浏览器，铺门出街后向右移动 2.7 秒，按 requestAnimationFrame 时间戳统计。先测三种窗口，再测 390×844 的四倍 CPU 降速。设备像素比为 2。帧间隔、启动到移除加载页的时间、画面实际显示情况需要分别考察。数据不代表设备原生渲染帧率。

## 订单与料值复算

从九种可用材料中选十份，同一配比只计算一次。先假定成形、未修整、物品空闲，再分别测试两种握柄。能交付的配比数不代表解锁顺序、配料概率或实际获利。首批库存另限为轻铁 18、精钢 4。下列实测每个钢量单独新开一档，修好布兰的剑再接巡防单。

```sh
set -e
node capital/tests/order-economy.mjs
for steel in 1 2 3 4
do
  python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route tip --steel "$steel" --out "dist/verification/$steel"
done
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route first --size 320x568 --standalone
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route first --size 844x390 --standalone
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route story --standalone
```

--standalone 只用于构建后的单页，额外 HTTP 请求或 WebSocket 连接会让检查失败。它检查本机静态服务上的页面，不保证每种浏览器允许直接打开本地文件。

## 复查第二把剑

在全新存档内从布兰的断剑开始，打一把 1 钢 9 铁木柄剑，再预收、退款、重接续单。回到铁砧做一把 2 钢 8 铁皮缠柄剑。脚本会核对两次中途重载、订金引用、首剑挂签、第二笔货款和推辞引荐。可把 URL 改成解压包所在的静态网页地址。

```sh
python3 capital/tests/journey.py http://127.0.0.1:5180/capital/ --route tip --size 390x844 --steel 1 --followup --standalone
```

[锻造页](../docs/collab/gemini/world/src/forge-overlay.js) 将当前携带订单传给 [握柄和价差说明](../docs/collab/gemini/world/src/forge-quote.js)。[像素面板](pixel/forge-board.js) 读取同一份结果，避免把纸面订单、按钮和收据写成三套报价。账本仍由原交易逻辑负责。详情中的订金和剩余应收分开列示，比较料值时用整单货款。全部数字和复算前提见[经营测算](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/v01/ECONOMY.md)。

## 进度与操作复验

从根目录启动本机静态服务，用独立的 Chromium 临时环境复验。以下命令只访问回环地址。双页面测试在临时环境内模拟容量不足，关闭浏览器后环境销毁。

```sh
python3 capital/tests/save-tabs.py http://127.0.0.1:5180/
python3 capital/tests/journey.py http://127.0.0.1:5180/ --route interrupt --size 390x844 --standalone
python3 capital/tests/journey.py http://127.0.0.1:5180/ --route plans --size 320x568 --standalone
```

- interrupt 先按住摇杆转屏，再按住锤头转屏。测试滑出、双指和系统取消，压印前切手记，确认返回后锤数不变。上架后触发失焦并重载，剑坯不应复活。
- plans 用白羽单学会标准钢剑，夹普通铁剑书签，刷新后回铁砧。检查锁格冲突的取消、保留和解除，验证切重剑再撤回、换握柄再撤回，以及删除书签。整条路线不应扣钱、扣料或制造物品。
- 多页面保护通过存储事件、恢复页面时复核、写入与删除前比对原值实现。localStorage 没有原子比较并交换操作，避免在多个页面同时操作。跨设备同步和云存档尚未实现。

## 开场与锻造台

[forge](forge) 保存四步锻造台、雨夜开场和首单结尾。规则在 [craft-rules.js](../docs/collab/gemini/world/src/craft-rules.js)，首单状态在 [bran-commission.js](../docs/collab/gemini/world/src/bran-commission.js)。新增台词后要检查像素字体是否缺字，缺的字补进 `forge/art/px-forge.woff2`。

浏览器路线由 [bench.py](tests/bench.py) 用真实指针打完一炉。跑长路线时别改源码，开发服务器会刷新页面，建议对着打包后的页面跑。
