# 妖怪夜市（原型）

> 方向已调整为“铁匠铺 + 闯关”，最新方案见 [docs/玩法设计.md](docs/玩法设计.md)。下面是旧原型的说明。

竖屏网页小游戏，模拟经营 + 塔防，目标平台是 B站 Toy。
妖怪既是顾客也是敌人：摊位就是塔，喂饱就给小费，没喂饱就砸口碑。撑过 7 晚、喂饱饕餮即通关。

```bash
npm install
npm run dev      # 本地试玩
npm test         # 规则测试 + 机器人难度测试
npm run build    # 产物在 dist/，全部使用相对路径
```

## 代码结构

| 位置 | 内容 |
|---|---|
| `src/sim/data.ts` | 所有数值：摊位、妖怪、每晚来客、强化、搭配。调平衡只改这里 |
| `src/sim/game.ts` | 游戏规则，不依赖画面，可以直接跑测试 |
| `src/sim/map.ts` | 街道路线和摊位位置 |
| `src/ui/` | 画面、操作、占位美术（SVG）、合成音效 |
| `src/platform.ts` | 存档出口，目前是 localStorage；接 Toy SDK 时改这里 |
| `tests/balance.test.ts` | 四种机器人各打 60 局，防止改数值后难度跑偏 |

## 发布到 Toy 前还要做

- 接入 Toy SDK：Safe-Area、云存档、排行榜（目前只用 CSS `env(safe-area-inset-*)` 避让）
- 对照官方 FAQ 核对平台规则，并在 B站 App 真机测试
- 制作封面和图标
