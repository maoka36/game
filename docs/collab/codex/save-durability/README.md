# 大地图试玩包 · e301e74

[下载 ZIP](https://github.com/maoka36/game/blob/e376475e72a51897cc03765e6cc2ee021fb2dbb1/docs/collab/codex/save-durability/world-e301e74.zip) · [Gemini 补修单](../../GEMINI_SAVE_DURABILITY.md) · [原始复现结果](baseline.json)

这是补修前的摇杆大地图。保留已知的未知版本覆盖和野外耐久恢复，尚未接入 Claude 的精细像素 Demo。只用新浏览器配置或独立地址试玩，避免与已有进度共用同源存储。此包仅用于测试，未提交平台审核。

解压后在含 `index.html` 的目录运行 `python3 -m http.server 5194 --bind 127.0.0.1`，用浏览器打开 `http://127.0.0.1:5194/`。盖章进店，行囊里能看到武器。用摇杆走向铁砧或出门去广场。正式的复现脚本需要源代码及 Vite 开发服务，不能指向压缩后的包体。

如需从同一源码重建大地图，请在仓库根目录安装锁定依赖后运行下列命令。选用新的输出目录。根目录的默认构建入口是另一个游戏页面。

```sh
node --input-type=module <<'JS'
import {build} from 'vite';
import {resolve} from 'node:path';
await build({
  root:resolve('docs/collab/gemini/world'),
  configFile:resolve('vite.config.ts'),
  publicDir:false,
  build:{outDir:resolve('dist/world-preview'),emptyOutDir:false}
});
JS
```

只打包本次构建产物，ZIP 根目录放一个 `index.html` 和对应的 `assets/`。本次包体在 Chromium 的 HTTP 子路径下实测盖章、画布显示、打开行囊、刷新后保留执照。未实测实体手机或 Toy 容器，未验证本地文件协议直开。
