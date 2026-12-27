# 测试记录

机器：Linux cursor 6.12.120+ x86_64，Node v22.24.0（任务书写 Node 24，本环境实际为 22，基线脚本已通过）。  
主种子 104729，辅种子 130363 / 155921，检验种子 196613。

## 基线

```text
git rev-parse HEAD
bb5b752244cbd1d4407e28f408f0df6125016cb1
git merge-base --is-ancestor 24d58a8de96c93366249ab941bce0687c528e125 HEAD
ancestor_exit:0
node docs/collab/grok/round1/check-baseline.mjs
{"baseline":"24d58a8","materials":9,"samples":11,"orders":6,"wearers":5,"alloys":3,"featherCases":8,"patrolWoodGold":108,"lightTargetCritRate":0.055,"lightTargetCritMult":1.5,"passed":true}
baseline_exit:0
```

完整基线记录见 `results/baseline.txt`。

## 实验室

| 命令 | 退出码 | 要点 |
|---|---:|---|
| `node docs/collab/grok/round1/lab/x01.mjs` | 0 | 11 样剑、8 白羽例、巡防 108、白羽皮柄 138 |
| `node docs/collab/grok/round1/lab/x02.mjs` | 0 | 43758 配方，排列权和 3486784401 |
| `node docs/collab/grok/round1/lab/query.mjs --role lea --order whiteFeather --stock start --budget 200 --unlocks stage1` | 0 | 开局仅 8-2 合格 |
| `node docs/collab/grok/round1/lab/x03.mjs` | 0 | 合手表与前沿 |
| `node docs/collab/grok/round1/lab/x04.mjs` | 0 | 可复现序列贴合 98 |
| `node docs/collab/grok/round1/lab/x05.mjs` | 0 | n=400，四种子 |
| `node docs/collab/grok/round1/lab/x06.mjs` | 0 | 356 个燕返配比 |
| `node docs/collab/grok/round1/run.mjs --quick` | 0 | 7747 ms，断言全过 |
| `node docs/collab/grok/round1/run.mjs --full` | 0 | 8449 ms，断言全过 |

失败项：无。  
未运行：浏览器实机西桥与大世界逐帧，相关路径在 `combat.csv` 标明模拟。  
未做：X07 及以后的商业模拟。

## 阶段提交 SHA

| 阶段 | SHA |
|---|---|
| 任务起点 | `bb5b752244cbd1d4407e28f408f0df6125016cb1` |
| 基线 + X01 | `6c7caace534f51531dfe3de682a233050691626c` |
| X02 | `688d1e702c339524fb730a5923b2e671d3654930` |
| X03 | `ef33e324838c06e121f1280efb7d113ec9a6ff2b` |
| X04 | `27619ab1ac5bec1136465a8e58b43a8060f09550` |
| X05 | `14d8d763e2e776b96bd0a708291d5eb9e8174ee2` |
| X06 与报告 | `0ed3b40daae51fd08cc10256af718187701944a6` |
| SHA 登记 | `80ea93d34eef6335d676366ac4539e2bc57194c8` |
| 最终远端 | 以 `git rev-parse origin/grok/forge-balance` 为准，本页随后补记 |
