# 固定提交验收与可复现入口

以下为隔离执行，不混用集成版的新地图和已发布样片。机器浏览器为 Linux Chromium，触控为软件模拟，未在实体手机上测发热和续航。

## Codex C02 · Gemini

[24d58a8 原始结果](evidence/c16.txt)。根单测 37，旧页构建与订单穷举 43 项通过。世界目录 tests 下 run-continuity-all.mjs 4/4，run-rework-all.mjs 8/8，含两条不同新档路线、实际开敌、半炉重载、系统停写、账目、交付、S1 和 S2。启动方法见 [C01](C01.md)。独立运行 docs/collab/codex/continuity/continuity-check.mjs 时第一次在单杀前提失败，上述总套件第二次通过。保留第一次失败。双敌检查按两只怪的编号确认了连续刷新、室内往返、散落物身份、自然重生与静止停写。

[补充脚本](tests/trails.mjs)从受测仓库根执行，使用相同 WORLD_URL、CHROME_BIN。参数依次传 meadow east west meadow。[两次草坡、东矿井和西桥](evidence/trails.jsonl)均通过。不修改玩家位置或数据。脚本只检查经过的路径，未据此宣布所有随机组合无缺陷。

[e376475 的 L01–L12](evidence/l.txt) 三个 check-city-life-b*.mjs 通过。冲突凭据、巡防停走、回访、押金持有与退款后再交付、第二把剑不覆盖第一把、无剧透与空闲写入均有检查。L13–16 仍按独立提交另验。

## Codex C03 · Claude

在 aca6bde 的 docs/collab/claude 下分别运行 royal/play 和 halls/play 的 check.mjs、build.mjs（参数为该提交的大地图目录及临时 HTML）。与源码中 index.html 的 SHA256 完全一致。第六轮 a89fcc9186b7d8d7e49599823f170a81fdb771ecaebb4728bc881119fe2b4388，第七轮 a52f337d9c23a74f2d509d412b1bbae18ec48baa3963329111a98448341ae73b。test.cjs 只把文件地址改为本机 HTTP 目录、指定系统浏览器，未改断言。第六轮 [9 项浏览器结果](evidence/royal.txt)，第七轮 [10 项浏览器结果](evidence/halls.txt)。第七轮三尺寸完整往返 6 次换门，含 320×568、390×844 和 844×390。各门重复 10 次，长按、折回、画面缺失、减动效、步态和低速 CPU 模拟均通过。原样片机制与集成版分别计分。

## Grok 首轮

远端在首轮验收期间前进至 017aa6e。独立工作树按顺序运行 node docs/collab/grok/round1/run.mjs --quick 和 --full。[运行记录](evidence/x1.txt)。复查 git diff，变化仅为 Node 版本和耗时，配方、数据、结论与原件一致。43,758 种计数配比中有 356 种满足该脚本的条件，这个占比不能当成玩家真实发现率。计算能复现，平衡设计仍须根据游戏验证。未改正式暴击和配方门槛。

## 交接

C04 归档提交 b65c5ea。C05 接口 5c6277d 和 ab5869f。C06 基础整合 524d9a7。下次以 [最新入口](../NEXT_SESSION.md) 为准。
