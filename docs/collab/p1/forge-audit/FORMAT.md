# P1 锻造审计 · 输入输出格式

其他组可按本文单跑。运行器只认新四工序与真实规则，不认旧三段锤或修剑模型。

## 命令

在仓库根目录：

```sh
node docs/collab/p1/forge-audit/run.mjs --quick
node docs/collab/p1/forge-audit/run.mjs --full
node docs/collab/p1/forge-audit/run.mjs --quick --group B --seed 104729
node docs/collab/p1/forge-audit/run.mjs --full --group D --seed 196613 --resume --jobs 2
```

| 参数 | 含义 |
|---|---|
| `--quick` / `--full` | 模式。缺省 `--quick` |
| `--group X` | 只跑一组。已知组：`A`–`H`。未知组失败 |
| `--seed N` | 无符号 32 位种子。缺省 `104729` |
| `--samples N` | 样本量。缺省：quick `8`，full `64`（各组可在自己的 `run.mjs` 里用更大默认值） |
| `--jobs N` | 并行进程数。必须真正开工，不能只写日志 |
| `--resume` | 只复用缓存键完全命中且通过校验的成品 |
| `--chunk I --chunks K` | 分块。`I` 从 `0` 起 |
| `--strategy-version V` | 策略版本。缺省 `four-process-v1` |
| `--strategy-params JSON` | 策略参数对象 |
| `--cache-dir PATH` | 缓存目录。缺省系统临时目录下的 `p1-forge-audit-cache` |

种子约定：`104729` 先跑，`196613` 换种子续跑，`271828` 为未用于调参的留出种子。

## 各组入口

目录用小写字母：`docs/collab/p1/forge-audit/b/run.mjs` 对应组 `B`。

运行器调用：

```sh
node docs/collab/p1/forge-audit/<letter>/run.mjs --quick --seed 104729 --samples 8 --jobs 1 --strategy-version four-process-v1
```

组脚本必须：

- 使用 `docs/collab/gemini/world/src/` 的 `craft-rules`、`forge-rules`、`forge-data`、`forge-tx`、`bran-commission`、`state`、`inventory`、`city-life-facts`，以及 `capital/` 下真实入口。禁止模拟器自算自证。
- 同一 `mode/seed/samples/strategyVersion/strategyParams/chunk/chunks` 必须得到同一摘要（耗时字段除外）。
- 向 **stdout 最后一行** 打印一个 JSON 对象；通过则退出码 `0`，失败非 `0`。
- 支持 `--chunk` / `--chunks`：各块样本互不重叠，合并后与整跑一致。

## 组摘要 JSON

```json
{
  "group": "B",
  "mode": "quick",
  "seed": 104729,
  "samples": 8,
  "strategyVersion": "four-process-v1",
  "strategyParams": {},
  "chunk": 0,
  "chunks": 1,
  "passed": true,
  "summary": {}
}
```

`group`、`seed`、`samples`、`strategyVersion` 必须与本次请求一致。缺字段、种子不符或 `passed` 不为布尔值，运行器判失败。

## 运行器输出 JSON

stdout 打印：

```json
{
  "mode": "quick",
  "seed": 104729,
  "jobs": 1,
  "samples": 8,
  "baseline": "fde67bc33ad215f4eb2ee3d029e78796e7668d90",
  "codeHash": "<sha256>",
  "rulesHash": "<sha256>",
  "results": { "A": { "passed": true, "resumed": false } },
  "passed": true
}
```

失败时 `passed` 为 `false`，进程退出码非 `0`。不得出现 `skipped: true` 且整次通过。

## 缓存键

必须同时包含：代码内容哈希、规则内容哈希、基线、组、样本量、种子、策略版本、策略参数，以及模式。只复用完全命中且校验通过的成品。

下列情况必须失败：未知组、缺组（无 `run.mjs`）、缓存损坏、缓存过期（键或内容哈希不一致）、组进程异常退出。

## 规则与代码哈希范围

规则：`docs/collab/gemini/world/src/` 中 `craft-rules.js`、`forge-rules.js`、`forge-data.js`、`forge-tx.js`、`bran-commission.js`、`state.js`、`inventory.js`、`city-life-facts.js`。

代码：`capital/forge/`、`capital/first-forge.test.mjs`、`capital/forge.test.mjs`、`capital/tests/bench.py`、`journey.py`、`preview-grip.py`、`order-economy.mjs`，以及本目录运行器文件。
