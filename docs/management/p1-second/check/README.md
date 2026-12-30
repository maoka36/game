# 第二炉前置验收 · 城内巡防剑

Gemini 上轮 becd6f1 已在 1559239 集成，本次通过原城内版的来料、交付和回访验收。修复在 [codex/p1-next-play 的 8c854b3](https://github.com/maoka36/game/tree/8c854b3)。main 未改。

## 玩家能看到的变化

- [1b890c4](https://github.com/maoka36/game/commit/1b890c4) 将坯重与成品重量分列，验剑看成品。结清后保留收据，移除下方多余的红色 0 金报价。修正前后实收相同。
- [8c854b3](https://github.com/maoka36/game/commit/8c854b3) 在展开来料条款时把按钮滚入可视区域，缩短按钮文案。自动点击会先滚动，容易掩盖这个问题。现在脚本会在点击前检查两个按钮上下两端能否命中。

| 320×568 展开前版 | 展开修正后 | 木柄交剑收据 |
| --- | --- | --- |
| ![按钮在可视范围外](before-320.png) | ![借料开炉和用自己的料同时可见](quote-320.png) | ![总价108扣84实收24](wood-settled.png) |

## 复核结果

Chromium 模拟触控和键盘移动，未做实体手机验证。[四条路线记录](runs.json) 按关键节点精简。每条路线均核对了佩剑和剑架的物品编号、刷新后的收据号一致性和余额。来料路线先消耗库存以触发老版救急条件，因此起始余额不同。

| 屏幕 | 交剑 | 回访先后 | 金币变化 | 实收 |
| --- | --- | --- | --- | --- |
| 390×844 | 梅芙来料，木柄 | 艾琳 → 剑架 | 305 → 329 | 24 |
| 320×568 | 梅芙来料，皮柄 | 剑架 → 艾琳 | 305 → 319 | 14 |
| 390×844 | 自有现货 | 艾琳 → 剑架 | 95 → 203 | 108 |
| 320×568 | 自有现货 | 艾琳 → 剑架 | 95 → 203 | 108 |

四条路线分阶段完成。最后一次构建后，以独立测试档在柜台重测三种交付，核对每单仅一张收据、一笔流水，刷新后不重复收款，已结清不能再确认。另测展开条件后两个按钮在 320×568、390×844、844×390 均可触达。截图来自独立测试档，余额与路线表不同。自动测试 18 个文件、156 项通过，城内版与连玩版构建通过。

## 复现

在游戏分支根目录安装项目依赖并准备 Python Playwright 与 Chromium。运行以下命令，在另一个终端执行路线脚本。

```sh
npm test -- --maxWorkers=2
npm run build
node capital/next-blade/build.mjs --play
python3 -m http.server --bind 127.0.0.1 --directory dist 4173
```

```sh
set -e
verify=docs/collab/p1/city-supply/verify_city_supply.py
url=http://127.0.0.1:4173/capital/
out=$(mktemp -d)
python3 "$verify" "$url" --route supply-eileen-first --size 390x844 --out "$out"
python3 "$verify" "$url" --route supply-rack-first --size 320x568 --out "$out"
for size in 390x844 320x568; do
  python3 "$verify" "$url" --route regular --size "$size" --out "$out"
done
```

## 后续验收边界

本轮走的是 /capital/，使用 forge_world_v01。/next-play/ 的 forge_next_play_v1 仍在梅芙推料处结束。新试单要在库存充足时也能领取，不依赖旧担保剧情。接入后测试中断续炉、验剑不合格返工、签收只付一次、艾琳试用与章末跳过重播。上表金额只用于老订单回归，新试单工钱、会籍和奖励待定。
