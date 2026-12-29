# P1 锻造审计

干净检出后先准备浏览器组依赖，再跑共享运行器。正式玩法和数值不在本目录改。

准备（只需一次）：

```sh
npm ci && npm run build
python3 -m pip install playwright
```

需要本机已有 `google-chrome` 或 `chromium`。组 C 读 `dist/index.html`。

## 五分钟内的 quick

在仓库根目录：

```sh
node docs/collab/p1/forge-audit/run.mjs --quick --seed 104729
```

干净复跑约 27–29 秒。默认样本量 8，八组一起跑。

## 可恢复的 full

```sh
node docs/collab/p1/forge-audit/run.mjs --full --seed 104729 --resume
```

默认样本量 64。中断后续跑必须带 `--resume`，并使用同一 `--cache-dir`（缺省在系统临时目录 `p1-forge-audit-cache`）。只复用缓存键完全命中且校验通过的成品。

组 C 会把 `c/results/suite-*.json` 写进代码哈希范围。续跑前若这些新文件还在，哈希会变，已通过的组也会重算。删掉本轮新生成的 `c/results/suite-*.json` 后，quick 续跑可在 1 秒内命中 A/B/C/E/F/G。D 与 H 因 `passed: false` 不会写入成功缓存，每次都会重跑。

## 非零退出表示什么

进程退出码非 0 表示整次 `passed` 不是 true。先看 stdout 最后一行 JSON 的 `results`。

- `group_failed`：组脚本给出了合法摘要，但 `passed` 为 false。当前干净复跑里，这是已知审计发现：D 的寄售/首单半写入，H 的事务反例。不是运行器自己崩了。
- `invalid_group_output` / `missing_json`：组进程退出 0，但运行器没解析到完整 JSON。当前 `--full` 下组 E 会这样失败：摘要约 278KB，管道里被截断。把组 E 的 stdout 重定向到文件可以看到 `passed: true`。这是运行器/组输出交接破损，不是 43758 配比没跑完。
- `abnormal_exit`：组进程非 0 退出。组 C 在缺少 `dist/index.html` 或 Playwright 时会这样。
- `unknown_group`、`missing_group`、缓存 `corrupt` / `stale` / `abnormal`：输入或缓存不合法。

quick 与 full 在当前基线上都会因上述已知发现或 E 的 full 交接问题得到非零退出。单组复现命令见 [REPORT.md](REPORT.md) 与各组 FINDINGS。进度见 [PROGRESS.md](PROGRESS.md)。
