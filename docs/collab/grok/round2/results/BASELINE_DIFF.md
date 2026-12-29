# 基线对照：任务单原基线 vs `bc02009`

原基线保持不变：已发布源码 `0fd0a2a`，运行时 `9ab0700`。本文件只记录在 `bc02009` 上复跑时看到的差异，不替换原基线。

## 复算命令

```sh
# 原基线（本分支工作树）
node capital/tests/order-economy.mjs
node docs/collab/grok/round2/check-baseline.mjs

# 对照（另开工作树，不切换本分支）
git worktree add --detach /tmp/bc02009-run bc02009
node /tmp/bc02009-run/capital/tests/order-economy.mjs
```

Node v22.24.0。

## 经营数字

| 项 | 0fd0a2a / 9ab0700 | bc02009 |
|---|---|---|
| 九种可玩材料 | 相同 | 相同 |
| 十格去重配比 | 43758 | 43758 |
| order-economy.json | 与 reference 一致 | 与 reference 一致 |
| 开局轻铁 / 精钢 / 金币 | 18 / 4 / 80 | 未改材料表与库存常量 |
| 巡防皮缠 / 木柄 | 98 / 108 | 订单表未改 |
| 订金 / 续单总额 / 余款 | 35 / 144 / 109 | 未改 |
| 四钢凡品寄售 | 124 | 寄售公式未改 |

`forge-data.js`、`forge-combat.js`、`pricing.js`、`forge-quote.js`、`inventory.js`、`city-life-facts.js` 在两提交间 blob 相同。

## 源码差异（不影响上表报价，但会影响操作与存档）

1. `forge-rules.js` 新增 `latestMatchingBlade`，只改变柜台推荐哪一把已锻成的剑，不改变 `evaluateCraftOrder` 的合格条件与货款。
2. `forge-tx.js` 把十份轻铁成品的默认标签从「手打0钢10铁」改成「十份轻铁」。扣料、归属、交单付款未改。
3. `state.js` 增加 `notebook.pinnedRecipeId`，并在保存时检测他页改档（`external_change`）。开局金币与材料不变。重载冲突处理比原基线更严。
4. `forge-overlay.js` 改动较大：把已学会的方子带到铁砧，并允许撤销整段开炉设置。锤击公式本身仍是短点 / 长按 220ms / 纠偏那一套；本轮工艺抽样仍按原基线 overlay 公式。
5. 柜台、手记、引导、过场有界面修补。订单解锁链（修布兰或首炉或领票后才显示额外订单）在对照提交里仍在。

## 对本轮结论的影响

- A/B/C 的料值、订单价、寄售价、订金余款，在 `bc02009` 上复算与原基线一致。
- 若在 `bc02009` 上重跑 H 的重载用例，存档冲突分支可能多出 `external_change`，原基线没有这一支。
- 界面推荐剑与新手引导变化，不改变本报告里的可达配方集合。
