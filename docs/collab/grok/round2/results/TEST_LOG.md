# 复验日志

## 起步

- 日期：2026-12-28
- Node：v22.24.0
- 分支：`grok/p01-economy` @ `582805a`（工作起点）
- `git fetch --all`：本分支远端无新提交；`origin/main` 已到 `bc02009`；DeepSeek 分支 `deepseek/p01-checks` 已出现任务单，尚无独立结果目录可对照。

### 基线

```
node capital/tests/order-economy.mjs
node docs/collab/grok/round2/check-baseline.mjs
```

- 退出码：0
- checked 43758
- 与 reference/order-economy.json 一致
- 巡防推荐 98/108，订金余款 109，四钢凡品寄售 124

### A / B / C quick

```
node docs/collab/grok/round2/groups/A/run.mjs --quick   # 0，终金 347，前两炉配方对 12
node docs/collab/grok/round2/groups/B/run.mjs --quick   # 0，43758
node docs/collab/grok/round2/groups/C/run.mjs --quick   # 0，退款循环可重复，开局亏料 4 钢皮缠柄巡防
```
