# Grok 第二轮 · 七号铺经营和装备试验

基线：`0fd0a2a` / 运行时 `9ab0700`。只读 `docs/collab/gemini/world/src` 与参考 JSON。

```sh
node docs/collab/grok/round2/check-baseline.mjs
node docs/collab/grok/round2/run.mjs --quick
node docs/collab/grok/round2/run.mjs --full
node docs/collab/grok/round2/run.mjs --quick --group A --seed 104729
```

固定种子默认 `104729`。各组随机流由 `lib/rng.mjs` 的 `streamSeed(seed, group, shard)` 派生。

对照 `bc02009` 的运行差异见 `results/BASELINE_DIFF.md`，不替换原基线。
