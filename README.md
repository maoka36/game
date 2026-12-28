# 炉印与远征 · 无名铁匠

**[七号铺 · 单页 Demo](index.html)**　·　[整合说明](capital/README.md)　·　[剧情评议稿](docs/剧情档案.md)　·　[接续工作](AI_AGENT_HANDOFF.md)

你在铁匠街七号开了家小铺。去金狮公会申请接单，看看格雷文会把店名写在哪儿。也可以沿河走，自己找到面包房后屋的小灯。那里的巡防队缺一把剑。

## 试玩

下载仓库根目录的 [index.html](index.html) 即可得到完整游戏。GitHub 上打开文件后选择 Download raw file。页面内含像素素材、字体和代码，不需要登录。浏览器允许时可以直接打开文件。

想保留进度，建议在游戏所在文件夹运行 `python3 -m http.server 5180 --bind 127.0.0.1`，打开 [七号铺](http://127.0.0.1:5180/)。请一直用同一浏览器、地址和端口。直接打开文件时能否存档取决于浏览器。

电脑用方向键或 WASD 走，靠近后按 E 或点金色按钮。手机在地面按住拖动，松手停步。按下屏幕上的订单、材料和铁砧进行制作。

**想先打铁**　盖章后向上走到铁砧。第一把剑用十份轻铁。轮流轻点剑根、剑腹和剑尖，贴合度到 65% 就能压印。敲早了可以回去继续，压印前不扣料。想留作纪念就上架，出门前也可以佩上它。

**想先认识城里人**

1. 盖章后向下出铺，沿街往右上台阶进金狮大厅。找格雷文，再去台阶右边的水沟找诺拉。
2. 走过右上方侧拱，沿河向右找绿灯。后屋里和梅芙谈，愿意接单就回铺找柜台。向右继续走能到市场、面包房前店和铜壶酒馆。
3. 柜台选巡防单，去铁砧用轻铁八份、精钢两份起步。试着在剑根、剑腹、剑尖间轮换轻敲，收锤、压印、入架，再回柜台。带着订单时会先选中最新的合格自制剑。核对炉印后再确认交付。
4. 回访后屋剑架和广场南边的巡哨艾琳。两处先看哪一处都行。有空再去面包房跟师傅说话，往右挪一步看看面包篮。
5. 想出城就从铁匠街往右，沿第一条北坡上行。也可以先回铺帮布兰修断剑，出门后邀他同行。

这次重点是城里的第一天和第一批客人。北门外仍沿用已有原型。旧地图和独立美术样片的存档保留，尚不自动迁入本版。

## 试试给同一位客人打两把剑

第一把巡防剑用 9 份轻铁、1 份精钢就合格。哈克偏好木柄，改用木柄后总价变成 108 金。多放几份钢，观察重量、锋利度与料值如何变化。第二张是互助会续单，试试预收 35 金，再用 8 铁 2 钢、皮缠柄完成委托。看看柜台的引荐和后屋的挂签各记着哪件事。

[首单用料与经营测算](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/v01/ECONOMY.md) · [初版留档](https://github.com/maoka36/game/blob/ac9d61a7752b113b8a1054a2bec4d855ad2399c4/releases/forge-v01-2e4bfc8.zip)

[首单修订版](https://github.com/maoka36/game/blob/0fd0a2ace28295a6819444343bb4d97ab1853bf3/releases/forge-v01-9ab0700.zip) · [三线任务与分段验收](https://github.com/maoka36/game/blob/codex/p00-handoff/docs/management/P01.md)

[镜头修正前的版本](https://github.com/maoka36/game/blob/cf418793c90bdbed80d60e7f5eabc25568f6954e/releases/forge-v01-db5df24.zip) · [旧原型归档](docs/ARCHIVE.md)

## 开发与复验

根目录的 index.html 是自动生成的离线成品。编辑 [capital/index.html](capital/index.html) 和 [capital/main.js](capital/main.js) 中的源码。使用 Node 24 和 npm，在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 5180
```

开发时运行 `npm run dev -- --host 127.0.0.1`，根路径会转到可热更新的 /capital/。构建后 dist/index.html 与 dist/capital/index.html 相同。发布前运行 `npm run demo:refresh` 同步根目录成品，运行 `python3 capital/package.py` 可另存 dist/forge-v01.zip，里面只有游戏单页和字体许可。
