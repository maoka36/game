# 表情试做：艾拉和布兰

主创反馈「人物一直笑着有点奇怪」。规则改成：**平常脸不笑，笑要有原因**。先试两个人，主创点头后才推到别人。

| 人 | 平常 | 有事时 |
|---|---|---|
| 艾拉 | 嘴放平 | 二等以上的剑：大笑 · 一等剑、交货、修好断剑：浅笑（原来那张脸）· 没成形：皱眉 |
| 布兰 | 挑一边眉、嘴角绷着 | 断剑修好、拿到合手的剑：咧嘴（原来那张脸）· 剑重超过 18：咬牙冒汗，跟着走时每 9 秒左右再咬一次 |

表情维持 2.4–3.6 秒，回到平常脸；面板开着时不计时。只读存档，不改任何数值。

- `tools/faces.py` 表情的源稿：每张脸是几笔像素（擦哪里、点哪里、哪条眉挪几格）。改完跑 `python tools/faces.py 预览.png`，出 `play/art/faces.png/json`（34 张小贴片，不到 2 KB，对到 57 帧）
- `play/actors.js` 按需把贴片拼成整张人物图，动作、呼吸、眨眼仍走第五轮原代码 · `play/mood.js` 表情计时和触发条件
- `play/build.mjs` 出 `play/index.html`（第八轮整套 + 本目录；旧文件一个没改）· `play/test.cjs` 检查 · `play/shots.cjs` + `tools/sheet.py` 出 `sheets/表情对比.png` · `tools/font.py` 补字
- 加一个人：在 `FACES`、`WIN` 里加他的朝向，在 `actors.js` 的 `WHO` 里加名字，在 `mood.js` 写触发

字体 Fusion Pixel，OFL 1.1，许可见 `../pixel/art/FusionPixel-OFL.txt`。
