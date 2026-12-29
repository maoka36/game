# 炉印与远征 · 无名铁匠

**[七号铺 · 单页 Demo](index.html)**　·　[整合说明](capital/README.md)　·　[剧情评议稿](docs/剧情档案.md)　·　[接续工作](AI_AGENT_HANDOFF.md)

你在铁匠街七号开了家小铺。去金狮公会申请接单，看看格雷文会把店名写在哪儿。也可以沿河走，自己找到面包房后屋的小灯。那里的巡防队缺一把剑。

## 试玩

下载仓库根目录的 [index.html](index.html) 即可得到完整游戏。GitHub 上打开文件后选择 Download raw file。页面内含像素素材、字体和代码，不需要登录。浏览器允许时可以直接打开文件。

想保留进度，建议在游戏所在文件夹运行 `python3 -m http.server 5180 --bind 127.0.0.1`，打开 [七号铺](http://127.0.0.1:5180/)。请一直用同一浏览器、地址和端口。直接打开文件时能否存档取决于浏览器。

电脑用方向键或 WASD 走，靠近后按 E 或点金色按钮。手机在地面按住拖动，松手停步。按下屏幕上的订单、材料和铁砧进行制作。

**想先开铺**　打开「手记 → 街坊 → 开铺看信」。酒馆掌柜的铜壶挂钩弯了，你可以用一份轻铁补焊，也能趁余温敲直。交还时才扣料。确认收铺后再开门，办了一半的事会留到明天。诺拉、梅芙和艾琳的信随城里经历逐步出现。

**单独试新工序**　[熔炼与锻打](docs/collab/p01/forge-lab/claude/smelt-hammer.html) · [画泥淬火等三种工序](docs/collab/p01/forge-lab/claude/sketch.html)。下载对应 HTML 打开即可，两份小样都不动七号铺的进度。

**想先打铁**　盖章后向上走到铁砧。第一把剑用十份轻铁。轮流轻点剑根、剑腹和剑尖，贴合度到 65% 就能压印。敲早了可以回去继续，压印前不扣料。想留作纪念就上架，出门前也可以佩上它。

**试试把配方带回铺里**　接一张柜台订单后，打开底栏的「手记」，在已会的配方旁点「夹入书签」。回到铁砧，进「方案」就能看到书签和本单推荐。点「试配」只填材料，保留握柄和工艺。锁住的格子由你决定是否替换。试配不扣料，压印成功才消耗库存。

轻点落轻锤，按住时留意按键上方的提示。出现「松手重锤」再放开，滑出按键可以取消。切到手记或行囊时会收好剑坯，回到铁砧即可续打。

**想先认识城里人**

1. 盖章后向下出铺，沿街往右上台阶进金狮大厅。找格雷文，再去台阶右边的水沟找诺拉。
2. 走过右上方侧拱，沿河向右找绿灯。后屋里和梅芙谈，愿意接单就回铺找柜台。向右继续走能到市场、面包房前店和铜壶酒馆。
3. 柜台选巡防单，去铁砧用轻铁八份、精钢两份起步。试着在剑根、剑腹、剑尖间轮换轻敲，收锤、压印、入架，再回柜台。带着订单时会先选中最新的合格自制剑。核对炉印后再确认交付。
4. 回访后屋剑架和广场南边的巡哨艾琳。两处先看哪一处都行。有空再去面包房跟师傅说话，往右挪一步看看面包篮。
5. 想出城就从铁匠街往右，沿第一条北坡上行。也可以先回铺帮布兰修断剑，出门后邀他同行。

这次重点是第一章的城内路线、街坊委托和回访。北门外仍沿用已有原型。旧地图和独立美术样片的存档保留，尚不自动迁入本版。

## 试试给同一位客人打两把剑

第一把巡防剑用 9 份轻铁、1 份精钢就合格。哈克偏好木柄，改用木柄后总价变成 108 金。多放几份钢，观察重量、锋利度与料值如何变化。第二张是互助会续单，试试预收 35 金，再用 8 铁 2 钢、皮缠柄完成委托。看看柜台的引荐和后屋的挂签各记着哪件事。

[首单用料与经营测算](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/v01/ECONOMY.md) · [初版留档](https://github.com/maoka36/game/blob/ac9d61a7752b113b8a1054a2bec4d855ad2399c4/releases/forge-v01-2e4bfc8.zip)

[首单修订版](https://github.com/maoka36/game/blob/0fd0a2ace28295a6819444343bb4d97ab1853bf3/releases/forge-v01-9ab0700.zip) · [三线任务与分段验收](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/P01.md)

[镜头修正前的版本](https://github.com/maoka36/game/blob/cf418793c90bdbed80d60e7f5eabc25568f6954e/releases/forge-v01-db5df24.zip) · [旧原型归档](docs/ARCHIVE.md)

## 本机进度

同一地址建议只开一个游戏页面。另一页保存后，旧页会暂停。可以回到刚保存的页面继续，或点「重新读取进度」载入本机最近一次保存。多页进度不会合并。存储空间不足时先保留原页面，腾出空间后到设置点「重试保存」。重开新进度会清除本机这个存档。

[上一个试玩版本](https://github.com/maoka36/game/blob/a427d5276e0a4ecc6aac99755a39a585b8ebcd1e/index.html) · [版本记录](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/NEXT_SESSION.md)

## 开发与复验

根目录的 index.html 是自动生成的离线成品。编辑 [capital/index.html](capital/index.html) 和 [capital/main.js](capital/main.js) 中的源码。使用 Node 24 和 npm，在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5180
```

开发时运行 `npm run dev -- --host 127.0.0.1`，根路径会转到可热更新的 /capital/。构建后 dist/index.html 与 dist/capital/index.html 相同。发布前运行 `npm run demo:refresh` 同步根目录成品，运行 `python3 capital/package.py` 可另存 dist/forge-v01.zip，里面只有游戏单页和字体许可。
