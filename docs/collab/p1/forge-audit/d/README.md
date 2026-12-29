# D 恢复和账本

基线：`grok/p1-forge-audit` @ `1e7dce17cdefd44d386be7da1016b1768c396344`。只调用现有规则入口，不改正式玩法。

对象键去重不能当作归属核验。`ownership.mjs` 交叉核对佩戴者、仓库、买家、回执、挂签、寄售和行囊引用。

## 定向

```bash
node docs/collab/p1/forge-audit/d/targeted.mjs
```

覆盖：每步刷新与重复、签名、结账、领取/退回纸票、柜台交剑、寄售、自用、读档；旧档已修 / 未修 / 已有草稿；分仓库与行囊；部分写入；复制引用、漏扣、重复收款对照。首单 80→95，柜台只付一次。

## 随机

```bash
node docs/collab/p1/forge-audit/d/random.mjs --n 100000 --seed 104729
```

可重放。失败时写出最短坏轨迹。

## 共享运行器

```bash
node docs/collab/p1/forge-audit/run.mjs --quick --group D --seed 104729
node docs/collab/p1/forge-audit/d/run.mjs --quick --seed 104729 --samples 8
```

`--full` 仍按运行器传入的 `--samples` 抽随机序列；10 万条用上面的 `random.mjs`。定向失败（含已知半写入）时组摘要 `passed` 为 `false`。共享运行器会把非零退出当成 `abnormal_exit` 丢掉摘要，所以 `d/run.mjs` 仍退出 0，但不得把 `passed` 标成真。

换种子复跑：

```bash
node docs/collab/p1/forge-audit/d/replay-tears.mjs --seed 196613
node docs/collab/p1/forge-audit/d/targeted.mjs --seed 196613
node docs/collab/p1/forge-audit/d/replay-tears.mjs --seed 271828
node docs/collab/p1/forge-audit/d/targeted.mjs --seed 271828
```
