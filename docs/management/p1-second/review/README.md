# 第一章第二炉 · 本轮查收

[验收分支 d0f0abf](https://github.com/maoka36/game/tree/d0f0abf) 同时包含 8c854b3 的城内柜台修正和 Gemini 136c635 的试单代码。main 和 codex/p1-next-play 未改。第二炉可以单独试玩，主线仍停在梅芙推料。

| 来源 | 结论 | 核对范围 |
| --- | --- | --- |
| [Gemini 136c635](https://github.com/maoka36/game/commit/136c635) | 修正后通过独立模块验收 | 未交布兰单、未授权、已有订单或草稿、货架替交、换装后替交、进度恢复、单次入账、回访顺序 |
| [Grok 7e97524](https://github.com/maoka36/game/tree/7e97524/docs/collab/p1/second/grok) | 基线核算通过 | 在 1559239 对应代码上重跑 run.mjs，忽略 Node 版本和耗时，将运行生成的剑、操作和收据编号按首次出现顺序统一，37 个样本逐项相符 |
| [Claude 0a017bb](https://github.com/maoka36/game/tree/0a017bb/docs/collab/p1/second/claude) | 仅有派发任务书 | 未收到 F 推料与芬恩教学、G 哈克验剑、H 艾琳试用与章末演出。看不到未推送的本地进度 |

## 实测和修正

原脚本在三个尺寸都停在选中旧剑后。重绘关闭了选择面板，导致拒收说明和尝试提交按钮不可见。d0bf8c2 保留展开状态和横屏滚动位置。重跑全部三条路线通过。d0f0abf 拆分验收工具和玩家入口，修正铁砧容器，区分坯重、成品重和实际工钱，补上未成形、收据和离线包回归。三种视口的玩家首屏都可以直接点到握柄与开炉。

| 视口 | 独立测试台 | 玩家单文件 |
| --- | --- | --- |
| 320×568 | 皮柄，先剑架后艾琳，95 → 109 | 续打、木改皮、实收 14、刷新及重玩通过 |
| 390×844 | 木柄，先艾琳后剑架，95 → 119 | 同上 |
| 844×390 | 木柄，先艾琳后剑架，95 → 119 | 同上 |

[实测编号和路线](checks.json)。测试台三路线均在交剑时注入一次写盘失败，余额保持 95，没有提前触发签收。重试后重复交付，只有一张收据和一笔对应流水。剑件归哈克，艾琳为使用人，18 铁 4 钢及背包不变。回访通过测试按钮核对同一把剑，尚未连走剧情。最终玩家界面调整后重跑三尺寸玩家路线和横屏测试台。另通过 163 项自动测试、2 项旧城写入故障测试及四个入口构建。

| 320 备料 | 390 续打 |
| --- | --- |
| ![双握柄和开炉首屏](order.png) | ![熔炼后读档回到锻打](hammer.png) |

![横屏验收后刷新](paid.png)

## 复跑

在验收分支使用已装依赖、Chromium 和 Python Playwright 的环境。

```sh
npm test -- --maxWorkers=2
python3 -B docs/collab/p1/city-supply/fault.py
npm run build
node capital/next-blade/build.mjs --play
node capital/second-forge/build.mjs
node capital/second-forge/build.mjs --play
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

另开终端运行下列命令。

```sh
set -e
v=docs/collab/p1/second/gemini/verify_second_forge.py
url=http://127.0.0.1:4173
out=$(mktemp -d)
for size in 320x568 390x844 844x390; do
  python3 -B "$v" "$url/second-play/index.html" --out "$out" --route offline --size "$size"
done
python3 -B "$v" "$url/second-forge/" --out "$out" --route leather-rack-first --size 320x568
python3 -B "$v" "$url/second-forge/" --out "$out" --route wood-eileen-first --size 390x844
python3 -B "$v" "$url/second-forge/" --out "$out" --route landscape-check --size 844x390
```

玩家版 dist/second-play/index.html 在独立存档 forge_second_play_v1 中自动完成布兰单并接下梅芙试单。测试台 dist/second-forge 使用 forge_second_demo_v1。环境禁止浏览器通过 file:// 直接打开文件，单文件测试使用本地 HTTP 和 Chromium 模拟触控、指针输入，未测实体手机。

## 主线接入前

- 保留旧入口的救急供料限制。剧情试单在布兰已经交货、梅芙明确授权后才能领，允许玩家保留现货与库存。主线不能引入独立试玩的自动开局。
- 8 铁 2 钢坯重 12，锻打损耗上限 2。验收 9–15，艾琳趁手 11–15。若成品只重 10，能交货但偏轻。章末应按实际手感写反馈，不能写死所有剑都趁手。木柄 24、皮柄 14 是现行净工钱，定价与入会权益仍待确认。
- 收到 Claude 后先核对芬恩持盾或提灯的动作与台词。再接梅芙交料、回铺打剑、哈克验收、艾琳佩剑和章末。只在验证成功收据后播签收，补测中断、跳过与重播。独立测试台无法替代真实地图走位验收。
