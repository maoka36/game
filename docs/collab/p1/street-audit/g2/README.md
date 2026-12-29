# g2 巡逻净距

固定提交，旧版与新版分开跑、分开记。

- 旧版：`90b05bb3f46b8607a6ca1fd75600937810ff02f9`
- 新版：`815ede43137250de25d8a6c21568153b313ec3f4`

## 复现

```bash
git worktree add /tmp/street-audit/old 90b05bb3f46b8607a6ca1fd75600937810ff02f9
git worktree add /tmp/street-audit/new 815ede43137250de25d8a6c21568153b313ec3f4
node docs/collab/p1/street-audit/g2/old/run.mjs --root /tmp/street-audit/old
node docs/collab/p1/street-audit/g2/new/run.mjs --root /tmp/street-audit/new
```

或：

```bash
OLD_ROOT=/tmp/street-audit/old NEW_ROOT=/tmp/street-audit/new node docs/collab/p1/street-audit/g2/run.mjs
```

种子 `20261230`。脚本只读对应 worktree 的 `capital/space.js`、`capital/royal/play/pixel-district.js`、街区实体和巡逻表，不改生产判定。

## 分开的结果

- 旧版：[old/REPORT.md](old/REPORT.md) · [old/result.json](old/result.json) · [old/failures.json](old/failures.json)
- 新版：[new/REPORT.md](new/REPORT.md) · [new/result.json](new/result.json) · [new/failures.json](new/failures.json)

旧版有绘制偏移，净距同时记模拟脚点和画面脚点。新版画面脚点等于模拟脚点。
