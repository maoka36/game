# C · 手机触控实测

本地构建后的独立页。共享运行器：

```sh
npm ci && npm test && npm run build
node docs/collab/p1/forge-audit/run.mjs --quick --group C --seed 104729
node docs/collab/p1/forge-audit/c/run.mjs --quick --seed 104729 --samples 8
```

最小触控检查：

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
python3 docs/collab/p1/forge-audit/c/touch-min.py http://127.0.0.1:8765/ --size 390x844
```

quick 覆盖三尺寸轻锤、重锤阈值、鼠标、直接函数、拖拽取消和转屏。full 再跑四工序、第二炉回炉、边缘脱手、连点、首次落印、阈值两侧、后台恢复和白亮入水。触摸、鼠标、直接函数分开记。对照用 `craft-rules` 的 `predict.mjs`，不自算公式。
