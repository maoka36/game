# 第二批演出 · 进度

分支 `claude/p1-second-scenes`。代码在 `capital/next-blade/second-scenes/`，台本见 [SCRIPT.md](SCRIPT.md)，截图在 [shots](shots)。

| 段 | 内容 | 状态 |
| --- | --- | --- |
| F | 后屋接票、自己走回铺、芬恩示范 | 可玩，已自查 |
| G | 哈克验剑、返工、签收 | 可玩，已自查；哈克造型待审 |
| H | 艾琳试剑、梅芙邀请、收章 | 可玩，已自查 |

**中断后从这里接**：三段都能玩。剩下的看文末“还没做”。

## 怎么看

```bash
node capital/next-blade/second-scenes/build.mjs
```

生成 `dist/next-second/index.html`，单个文件，双击就能开，不联网。数据只在内存里，不读也不写玩家存档。

手机上点开就能玩的私有试玩页见交付消息，内容和这个文件一样。

网址后面可以加 `?part=` 直接到某一段：`receive` 接票，`walk` 背着料在后屋门口，`shop` 刚进铺，`inspect` 验剑（可再加 `&sword=ok12 / ok10 / ok9 / two / heavy / light / steel`），`sign` 签收，`patrol` 试剑，`ending` 收章。`&who=ella` 是女掌柜，`&calm` 是减弱动态。

检查：

```bash
node capital/next-blade/second-scenes/tests/check.mjs 390x844 receive+finn
```

尺寸换成 `320x568`、`844x390`，段名还有 `pass`、`rework`、`sign`、`patrol`、`ending`，用加号连。每段查跳过、演完、暂停再接、减弱动态以后，人在不在原位、控制权有没有交还、有没有报错。

连续录屏（真摇杆走路，逐帧录，不掉帧）：

```bash
node capital/next-blade/second-scenes/tests/record.mjs 390x844 out.mp4 f who=ella
```

最后一个词换成 `g` 录验剑到签收，`h` 录试剑到收章，`all` 从接票一直录到“完”。前面加 `DRY=1` 只走流程不出视频。

## F 段证据

- [连续录屏](shots/F-连续录屏-390x844.mp4)，70 秒，女掌柜。0:00–0:23 接票；0:23–0:37 用真摇杆从后屋走到七号铺，没改坐标；0:38 点门进铺；0:39 走到铁砧，芬恩开始示范；1:08 演完，停在“开炉 · 单手巡防剑”按钮上。
- [男女掌柜接票关键帧](shots/F-接票-男女掌柜.jpg)。
- `check.mjs` 在 320×568、390×844、844×390 三个尺寸都通过。

## G 段证据

- [连续录屏](shots/G-验剑到签收-390x844.mp4)，合格的剑：进门、接剑掂量、看刃、单手试握、说“行”、写盘页（模拟）、签字落印、把同一把剑交给艾琳。
- [关键帧](shots/G-验剑.jpg)，[四种返工](shots/G-返工.jpg)。
- `check.mjs` 的 `pass`、`rework`、`sign` 在三个尺寸都通过。没有收据时 `sign` 什么也不演。
- 试玩里点“写盘失败”：剑留在哈克手里，艾琳手上没有剑，单子没签，走近哈克可以再签一次。

## H 段证据

- [连续录屏](shots/H-试剑到收章-390x844.mp4)，37 秒，12 重的剑。艾琳左手举盾、右手拔剑、收回、再拔一次，盾没动，然后转头看掌柜；梅芙走来递请柬；艾琳问明天能不能带同伴来，镜头给空钩子；落印收章。
- [关键帧](shots/H-试剑到收章.jpg)，最后一格是 10 重的剑，台词换成“轻了点儿”。9 重走同一套词，试玩里只当下限模拟。
- [三个尺寸对照](shots/三个尺寸.jpg)：接票、验剑、拔剑、道谢、收章，依次是 320×568、390×844、844×390。
- 梅芙给的只是请柬，没有写入会状态。艾琳的话没有生成订单。
- 从接票一路走到“完”用真摇杆走通过，中间不跳段（`record.mjs … all`）。

### 哈克造型（待审）

街灯巡防队队长。灰发往后梳，短胡子，额头一道旧疤，深蓝大衣到小腿，肩甲和领甲，半边白披风，腰上挂一盏小提灯。比掌柜和艾琳略高。平时眉眼放松，只有说毛病时才皱眉。

换造型时只换 `tools/src/hark_*.png` 十二张画稿，重跑 `build_art.py`；手的位置变了再改 `hark.js` 里的 `HAND`。剧情代码不用动。

### 四种毛病怎么演

| code | 看得见的变化 |
| --- | --- |
| two | 一只手握上去，柄尾多出一截，点线框出来 |
| heavy | 单手平举，剑尖慢慢往下掉 |
| light | 手腕一抖，剑身来回晃 |
| steel | 光从剑根走到中间就散了，不再往前 |
| 其他 | 只演试握，台词用外面给的 `reason.text` |

一次只演一个。剑还给掌柜，不签字、不落印。

## 怎么接

```js
import { createSecondScenes } from './second-scenes/index.js';
const scenes = createSecondScenes(show, {
  calm,                                  // 减弱动态
  actors: { nora, maeve, finn, hark, eileen },   // 已有演员就传进来，没传的自己建
  hero: () => ({ name }),                // 玩家自己的名字
  look: item => item.look,               // 成品的真实外观，没有就按握法给样剑
  voice: line => ({ done, stop, pause, resume }),   // 配音，没有就不传
  goalAt: st => [x, y], onGoal: text => {}, onForge: info => {}, onSigned: r => {}, onBegin: name => {}, onEnd: name => {},
});
await scenes.ready();
await scenes.receive(order);             // 演完人在后屋，背着料。玩家自己走回铺
scenes.finn.prepare();                   // 进铺时叫：芬恩在炉边，桶盖靠着桌脚
if (scenes.finn.near()) await scenes.finn(order);   // 走到铁砧边再演，然后把画面让给锻造界面
```

验剑分两次叫，中间等外面写盘：

```js
const verdict = 外部判定(item);           // { ok:true } 或 { ok:false, reason:{ code:'two'|'heavy'|'light'|'steel', text? } }
await scenes.inspect(item, verdict);     // 合格停在“验完待签收”，剑还在哈克手里；不合格演一个毛病，剑还给玩家
const receipt = await 外部写盘();
if (receipt?.receiptNo) await scenes.inspect.sign(item, receipt);   // 有收据才签字、交剑
else scenes.inspect.wait(item);          // 写盘失败：哈克拿着剑等，不交
```

`sign` 没拿到 `receiptNo` 会直接返回 `{ ok:false, reason:'no-receipt' }`，什么也不演。重看再叫一次就行，它只演，不扣料、不发钱。

```js
scenes.patrol.prepare(item);             // 玩家出门时叫，艾琳站在门口
if (scenes.patrol.near()) { await scenes.patrol(item); await scenes.ending(item); }
```

每段返回 `{ ok, skipped, area, x, y }`。正在演别的时返回 `{ ok:false, reason:'busy' }`。`scenes.pause(true / false)` 停住和恢复。

| 段 | 读什么 | 演完掌柜在哪 | 别人在哪 |
| --- | --- | --- | --- |
| receive | orderId | 后屋 (136, 273)，背着料 | 诺拉 (232, 283)，梅芙 (118, 213) |
| finn | orderId | 铺里 (226, 350)，面朝铁砧 | 芬恩回炉边 (138, 322)，料在 (206, 346) |
| inspect 合格 | grip weight handle | 铺里 (178, 402) | 哈克拿着剑 (248, 404)，艾琳 (286, 444) |
| inspect 返工 | 同上，加 reason | 铺里 (178, 402)，剑归玩家 | 哈克、艾琳已出门 |
| inspect.sign | receiptNo，有 paidGold 就报数 | 同上 | 剑在艾琳手里 |
| patrol | weight handle grip | 街上 (186, 402) | 艾琳 (250, 408) |
| ending | 同上 | 街上 (186, 402) | 都走了 |

跳过、中途出错、演完都走同一段收尾，所以落点一样。

## 接进 codex/p1-chapter 的办法

`codex/p1-chapter`（8119c38）是把 756d925 的文件拷进去再改的，直接 merge 会每个文件都冲突。用增量补丁就只剩两处：

```bash
git diff --binary 756d925 origin/claude/p1-second-scenes -- capital/next-blade/second-scenes/art 'capital/next-blade/second-scenes/*.js' | git apply --3way
```

- `rimart.js` 整个用我的。艾琳的底图、手臂和拳头都有正式画稿了，临时拼的那套不再需要，`guard.js` 里的 `drawShield` 可以删。
- `inspect.js` 只差签收那一行，保留 Codex 的 `no`，把 `rise: 0` 改成 `rise: 26`。

照这样在 8119c38 的单独副本里试接过：171 项测试通过，`build:story` 构建通过，芬恩示范、试剑和收章用我的试玩壳跑过。没有跑整章脚本 `chapter.py`，这边缺它要的 Python 组件。Codex 让掌柜签收后走到 (214, 449)，`check.mjs` 里签收的落点还是旧的 (178, 402)，合过去要跟着改。

## 盾沿机位（F 留给 H 的画面）

数都在 `rim.js`：近景 340×230，鞘口 (186, 205)，盾沿 (217, 117)，手在护手后 24 像素。柄朝上时长柄离盾沿只有十来像素，一提就顶住；短柄能先侧过来再抽。芬恩和艾琳用同一套数、同一段画法 `rimart.js`。芬恩示范时说的是“布兰那种长柄”，不提收回旧剑。

## 素材从哪来

全部是这次新画的，没有用外面的图。原画在 `second-scenes/tools/src/`，本地画图模型出稿，再由 `tools/build_art.py` 抠图、缩到真实像素、限色、描边。料捆、桶盖、小票、请柬、印章是脚本直接画的。艾琳的脸和小人取自 A09 已定稿的那一套。字体是缝合像素字体和马善政毛笔，都是开放许可，许可文件沿用 `capital` 里已有的两份。

## 给 Codex 的提醒

- 横屏时对话框会盖住近景下沿。`kit.js` 的 `covered` 按实际盖住的高度把画面上移，各近景的 `rise` 是上限，不是固定值。
- 没改 `show.js` 和其他公用文件。`show.play` 收场会清掉掌柜身上的附加画面，背着的料是演完以后重新挂上的，见 `kit.js` 的 `scene`。
- `show.me.view()` 走路时给的朝向是旧的，所以背料自己按脚步算朝向，见 `index.js` 的 `carry`。
- 街上本来有一位巡逻的艾琳。G、H 期间主线要先停住她，试玩里是在 `preview/world.js` 把她挪出画面。

## 还没做

- 哈克造型等主创点头。
- 配音没接，只留了等待和打断的位置。
- 没在真手机上试过，检查用的是模拟手机屏的浏览器。
