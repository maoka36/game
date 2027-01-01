# 第三把剑 · 演出试映

在仓库根目录执行 `node capital/tests/matinee/build.mjs`。打开生成的 `dist/matinee/index.html`，选主角和西桥护送人，再点画面、单幕或连放。首页先预览《先看左手》。九幕连放从七号铺开始，西桥之后放《给你留的座》。末幕井灯默认使用铜架。点「绳结」只改变这场戏，其他场景的熟客簿和旧钉保持不变。单文件包含插画、人物、字体、音效及许可说明，可离线使用。

片单顺序、时长和对白都来自游戏的演出模块。试映采用临时角色信息，亲自护送默认手扶车轮，铸钟采用分段连接，落款使用主角名。试映页不启动游戏，不读写进度或音量偏好。系统设置了减少动态效果时，镜头默认手动翻页。

安装 Python Playwright 与 Chromium 后，可在仓库根目录执行以下命令复验。

```sh
python capital/tests/matinee/verify.py
python capital/tests/matinee/verify.py --auto --screens dist/matinee/screens 568x320 390x844
```

默认用四种手机尺寸验证离线页面、九幕 30 镜的播放顺序、铜架和绳结的分支、回看、单幕和退出。`--auto` 在最后一个尺寸补看完整自动连放，`--screens` 指定截图目录。
