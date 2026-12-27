# Grok round1 进度

分支：`grok/forge-balance`  
只改 `docs/collab/grok/round1/`。

## 基线

- 任务号：启动校验
- 受测 SHA：`bb5b752244cbd1d4407e28f408f0df6125016cb1`（祖先含 `24d58a8`）
- 命令：`node docs/collab/grok/round1/check-baseline.mjs`
- 退出码：0
- 环境：Node v22.24.0，Linux x86_64
- 结果：passed true，巡防 108，参考暴击 5.5% / 1.50
- 下一步：X01

## X01

- 命令：`node docs/collab/grok/round1/lab/x01.mjs`
- 退出码：0
- 计数：15 条材料记录，11 样剑，8 白羽例
- 失败项：无
- 下一步：X02

## X02

- 命令：`node docs/collab/grok/round1/lab/x02.mjs`
- 退出码：0
- 计数：43758 去重，排列权和 3486784401
- 种子：无随机
- 失败项：无
- 下一步：X03

## X03

- 命令：`node docs/collab/grok/round1/lab/x03.mjs`
- 退出码：0
- 种子：训练场 104729
- 失败项：无
- 下一步：X04

## X04

- 命令：`node docs/collab/grok/round1/lab/x04.mjs`
- 退出码：0
- 复现序列贴合 98
- 失败项：无
- 下一步：X05

## X05

- 命令：`node docs/collab/grok/round1/lab/x05.mjs`
- 退出码：0
- 样本：400，种子 104729 / 130363 / 155921 / 196613
- 失败项：无
- 下一步：X06

## X06

- 命令：`node docs/collab/grok/round1/lab/x06.mjs`
- 退出码：0
- 计数：356 / 43758
- 失败项：无
- 下一步：全量重建

## 收尾

- `node docs/collab/grok/round1/run.mjs --quick` 退出码 0
- `node docs/collab/grok/round1/run.mjs --full` 退出码 0
- 报告：`results/SUMMARY.md` `results/REPORT.md` `results/CODEX.md` `results/TEST_LOG.md`
- 阶段 SHA：X01 `6c7caac` · X02 `688d1e7` · X03 `ef33e32` · X04 `27619ab` · X05 `14d8d76` · X06 `0ed3b40`
