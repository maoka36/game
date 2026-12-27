# 锻造平衡实验室

从仓库根目录运行，无需安装依赖。

```sh
node docs/collab/grok/round1/check-baseline.mjs
node docs/collab/grok/round1/run.mjs --quick
node docs/collab/grok/round1/run.mjs --full
node docs/collab/grok/round1/lab/query.mjs --role lea --order whiteFeather --stock start --budget 200 --unlocks stage1
```

`--quick` 含断言，失败非零退出。`--full` 从空统计重建核心结果，随机样本量更大。

分阶段：

```sh
node docs/collab/grok/round1/lab/x01.mjs
node docs/collab/grok/round1/lab/x02.mjs
node docs/collab/grok/round1/lab/x03.mjs
node docs/collab/grok/round1/lab/x04.mjs
node docs/collab/grok/round1/lab/x05.mjs
node docs/collab/grok/round1/lab/x06.mjs
```

全部直连现行原型 JS。提案只写在 `results/`，不回写游戏。
