# 无名铁匠 · 像素王都

- 场景、动作、字体与锻造美术来自 [Claude A07](https://github.com/maoka36/game/tree/aca6bdedd8a01bb82e379f32be2c641695e9e319/docs/collab/claude)。只取本轮使用的文件。Fusion Pixel 的字体授权随包保留在 [像素字体许可](pixel/art/FusionPixel-OFL.txt)。
- [世界逻辑](../docs/collab/gemini/world/src)以 Gemini e376475 为基线。游戏页只初始化一次引擎和摇杆。插件只调整本页子类与绘图，不接管模拟、原型全局画布或订单结算。随身物、同伴、任务、流水统一由世界状态管理。陈设按凭据派生。
- 集成版和旧大地图的铺内坐标不同，各自有独立本地存档。切换页面不会自动迁移或覆盖进度。移动时周期存档，停步和离开页面时补存。历史演示的内存沙箱、自动选角、调试换图和测试入口不进入发行包。
