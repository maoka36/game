# 第八轮进度 · 沿着面包香走进商业街

- 分支 `claude/a08-market-street`。基线：第七轮最终 `aca6bdedd8a01bb82e379f32be2c641695e9e319`，合并提交 `9d8e72d`（祖先检查退出码 0）。
- 正常入口：`play/index.html`，从铁匠铺出门走过去。
- 只给测试和看图用的直达：`?at=market|front|tavern|shop-in|tavern-in`、`?sword=delivered|broken`、`?props=alt`（摊位换一套摆法）。

## 批一：能走的短街（A08.01–A08.04）
| 编号 | 状态 | 说明 |
| --- | --- | --- |
| A08.01 | 完成 | 只新增 `market/`。引用 `halls/play/main.js`、`pixel-rooms.js`、`walk.js`、`royal/play/` 街区和旧铺，打包时把 7 个引用指到本目录的加长版（`play/build.mjs` 的 `SWAP`），老文件一行没改 |
| A08.02 | 完成（灰模） | 后巷地面往东接成一整块；`x ≤ 2112` 的老画面和镜头取景不变，其余边界照旧 |
| A08.03 | 完成（灰模） | 路线图 `sheets/route-map.png`；街角一处，水果摊、陶罐摊、水井都能从两边绕；艾琳两处样片停靠点 |
| A08.04 | 本文件 | 灰模 HTML 可以整圈走 |

检查：`play/check.mjs`（含 `--alt`）全部通过；`play/test.cjs loop`、`loopL` 真按键走完整圈，不传送，脚在屏幕上每帧最大位移 8.2，没有踩出地面。

## 下一步
街面九块正式底图、摊位件、前店、酒馆的重绘在后台跑；画好一张就由 `tools/art.py` 换掉对应灰模，代码不用动。
