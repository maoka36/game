# B · 第一把剑手法对照

客料四铁六钢，双手破甲，重量 14–18，纯钢至少 4，工钱 15 金。入口只用新四工序：`craft-rules.js` 的熔炼、锻打、开刃、落柄，交货用 `evaluateCraftOrder` / `bran-commission.js`，布兰试剑台词取 `capital/forge/scenes.js` 的 `branVerdict`。

## 五分钟 quick

在仓库根目录：

```sh
node docs/collab/p1/forge-audit/run.mjs --quick --group B --seed 104729
node docs/collab/p1/forge-audit/b/run.mjs --quick --seed 104729
```

先穷举边界，再按策略各跑 `--samples` 条（quick 默认 8）。stdout 最后一行是 FORMAT 规定的组摘要 JSON。

大批量：

```sh
node docs/collab/p1/forge-audit/run.mjs --full --group B --seed 104729 --samples 10000 --jobs 2
node docs/collab/p1/forge-audit/b/run.mjs --full --seed 104729 --samples 10000 --jobs 2
```

结论见 [FINDINGS.md](FINDINGS.md)，压缩统计见 [full-summary.json](full-summary.json)。留出种子见 [HOLDOUT.md](HOLDOUT.md)。

```sh
node docs/collab/p1/forge-audit/b/run.mjs --full --seed 271828 --samples 10000 --jobs 2
```

同一 `seed` 作为 `newCraft` 起点。样本差异来自操作序列；重复哈希不计独立样本。
