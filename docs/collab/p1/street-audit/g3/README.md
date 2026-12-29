# g3 步行连通与穿墙

只审计，不改生产判定。旧版与新版结果分开：

- 旧版 `90b05bb3f46b8607a6ca1fd75600937810ff02f9` → [`old/REPORT.md`](old/REPORT.md)
- 新版 `815ede43137250de25d8a6c21568153b313ec3f4` → [`new/REPORT.md`](new/REPORT.md)

## 复现

```bash
git worktree add --detach /tmp/g3-worktrees/old 90b05bb3f46b8607a6ca1fd75600937810ff02f9
git worktree add --detach /tmp/g3-worktrees/new 815ede43137250de25d8a6c21568153b313ec3f4
bash docs/collab/p1/street-audit/g3/run.sh
```

单版：

```bash
node docs/collab/p1/street-audit/g3/scan.mjs --root /tmp/g3-worktrees/old --out docs/collab/p1/street-audit/g3/old --label old --seed 20261230
python3 docs/collab/p1/street-audit/g3/visual.py --root /tmp/g3-worktrees/old --out docs/collab/p1/street-audit/g3/old --label old
```

种子 `20261230`。需要 Node 22 与 Python Pillow。脚本从指定 worktree 读取 `capital/market/play/scene.js` 等判定，不改游戏源码。

## 屋檐与基座

- **落地基座**：画面上的墙脚、石基、桶、狮座、井、喷泉池。脚点落在这些像素上应不可走。遮挡图的 `base` 线是落地线，不是屋顶轮廓。
- **可通行屋檐**：拱腹、雨棚、屋檐只负责把人挡住绘制。脚下仍是街砖或门阶时必须可走。对照方法是把可走格叠回底图，而不是只看 `onFloor`。

前层用绿点，后层用蓝点，两层都可走用青点。室内同法叠到房间底图。
