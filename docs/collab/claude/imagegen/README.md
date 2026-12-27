# 日漫立绘怎么来的

莉雅这张图由开源插画模型生成，再局部重画和手工合成。不是手绘，也没有联网发送项目内容，全部在本机 CPU 上运行。

- 出图：Animagine XL 4.0 Opt（CreativeML Open RAIL++-M，允许商用，带使用限制条款）。`job.py` 的 `a1_lea`，种子 11，832×1216，26 步。原图 `lea-raw.png`。
- 改手和剑：先画结构底稿（`guide.py`、`guide2.py`），再放大局部重画（`j4.py`、`j5.py`），由 `comp.py` 合成。左手由画好的右手手套镜像得到。
- 放大：Real-ESRGAN anime 6B（BSD-3）。抠图：skytnt/anime-seg（Apache-2.0）。`layers.py` 分出人物与背景。
- 脚本是工作记录，路径按同一目录整理过，整理后没有重跑。模型文件约 7 GB，未入库。
- 上线前请主创确认是否接受 AI 生成素材，以及发布平台的标注要求。
