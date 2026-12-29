# D 定向结果

命令：`node docs/collab/p1/forge-audit/d/targeted.mjs`

14 通过，2 失败。对象键去重在复制引用对照里仍会通过；真正核验靠佩戴者、仓库、买家、回执、挂签交叉引用。

## 最短坏轨迹

1. **寄售半写入**  
   轨迹：打出仓库剑 → `consign:guild` → `recordCash` 已落盘、随后 `mutateWorld` 写归属失败 → 读档。  
   实际：金币已加，剑仍是 `warehouse`，再寄售返回 `duplicate_op`。  
   代码：`docs/collab/gemini/world/src/forge-tx.js` 先记账后改归属。

2. **首单半写入**  
   轨迹：完成布兰剑 → 签名 → `deliverCommission` → 加工费已落盘、回执和 `sold:bran` 未写入 → 读档。  
   实际：金币 80→95，剑仍 `reserved`，无回执。再点交付可以补上回执（未双付）。  
   代码：`bran-commission.js` 同样先 `recordCash` 再改归属。

正常路径（无写失败）下：首单 80→95 只付一次，柜台交剑只付一次，刷新和重复动作未复制回执。旧档已修保持关闭，未修可接新单，草稿保留。

## 随机

命令：`node docs/collab/p1/forge-audit/d/random.mjs --n 100000 --seed 104729`

100000 条全部通过，无坏轨迹。每步后刷新并重复上一动作，再核归属、分仓、回执和流水。

共享入口：`node docs/collab/p1/forge-audit/run.mjs --quick --group D --seed 104729`。已知半写入仍在时，组摘要 `passed` 为 `false`，共享结果失败（`group_failed`）。不得再报 `passed: true`。

## 换种子复跑

```bash
node docs/collab/p1/forge-audit/d/replay-tears.mjs --seed 196613
node docs/collab/p1/forge-audit/d/targeted.mjs --seed 196613
node docs/collab/p1/forge-audit/d/replay-tears.mjs --seed 271828
node docs/collab/p1/forge-audit/d/targeted.mjs --seed 271828
```

两个种子都复现了寄售半写入和首单半写入。定向仍是 14 通过、2 失败。随机抽样各 64 条未另发现坏轨迹。
