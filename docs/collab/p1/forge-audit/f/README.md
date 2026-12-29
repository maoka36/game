# F · 手感与成长

同料同型固定起点：布兰客料四铁六钢，双手破甲，`easy: true`，`luck: 0`。一次只改一个动作，交货与品质全部走 `craft-rules` / `forge-rules` / `evaluateCraftOrder`。

本轮先交**现状数值**的留出检查。留出种子固定为 `271828`，不参与调参。事先写死方向性断言，再在留出集上计误差和反例。不把假设策略的过关率叫真人留存。

## 五分钟 quick

在仓库根目录：

```sh
node docs/collab/p1/forge-audit/run.mjs --quick --group F --seed 104729
node docs/collab/p1/forge-audit/f/run.mjs --quick --seed 104729
```

stdout 最后一行是 FORMAT 规定的组摘要 JSON。三套最小变动试算下一里程碑再交。
