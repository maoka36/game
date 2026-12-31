# 七号铺 · 录音来源和使用范围

[片段表](clips.js) 以秒标注起点和时长。[音效库](workshop.mp3) 为 48 kHz 单声道 MP3，112 kbps。50 个片段来自下列公开仓库指定版本的音效文件，按其逐项声明选用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 素材。许可核对依据为上游记录和制作脚本，未单独联系录音师。仅取列明的声音。仓库其他音乐、美术、代码和音效各有许可。

## 用铁砧录音区分落点和火候

| 片段 | 来源与加工 |
| --- | --- |
| hot、plate、ring | [osrssg 录音清单](https://github.com/markzuckerbergas/osrssg/blob/27cacd97c1ae44559adc5856ebb631380441cc86/assets/sounds/SOURCES.md) 中的 anvil_1、2、3。按[制作脚本](https://github.com/markzuckerbergas/osrssg/blob/27cacd97c1ae44559adc5856ebb631380441cc86/tools/sounds.py) 分别取 ldezem 在 Lokomo A 100 kg 铁砧上[锻打热钢](https://freesound.org/s/386117/)、在 125 kg 铁砧上[敲 3 mm 钢板](https://freesound.org/s/386113/)和 draftcraft 的[击砧](https://freesound.org/s/434339/)。 |
| tap0–3 | [FVTT-NOE](https://github.com/jjanisze/FVTT-NOE/blob/01f50c28703e0b05163e63466ddb917d58e2d7b1/dev/art/m5/AUDIO.md) 的 kucie.ogg，拆开 ldezem 的[四下轻击](https://freesound.org/s/386110/)，保留各次起音。 |
| thick、coin、change | [Kronland 录音版](https://github.com/wi-wissen/Kronland/blob/10dfe984ab5688b884234ba16547a6c7c5a2e627/CREDITS.md) 的 anvil-5 和 coin-1、2。对应 ldezem 的[6 mm 钢板](https://freesound.org/s/386129/)与 [Kenney RPG Audio](https://kenney.nl/assets/rpg-audio) 的 handleCoins、handleCoins2。使用链接中的历史版本，后来的同名文件已换来源。 |
| mass0–2 | [XSOLLA Game Jam 制作脚本](https://github.com/YinXuanYX/XSOLLA-GAME-JAM-2410-/blob/f52c9cbab59cf318dbf27bf9f579c8c030ed1c0a/tools/audio-recipe.mjs) 与[授权清单](https://github.com/YinXuanYX/XSOLLA-GAME-JAM-2410-/blob/f52c9cbab59cf318dbf27bf9f579c8c030ed1c0a/CREDITS.md)。截取 hit-1、3、4 开头 296 毫秒并低通。上游将 ldezem 的热钢、木料和链条与 eardeer 的金属撞击分层，Freesound 编号为 386117、386120、386224、386213、386218、400866。 |
| rivet0–2、steam、air0–1、coal、rasp、crack | [PC5-Gamejam 录音表](https://github.com/amirmiir/PC5-Gamejam/blob/407eeef6b9d58369b68b808d77b343611553edf9/assets/audio/CREDITS.md) 的 sfx_tool_rivet 系列、sfx_quench、sfx_bellows、sfx_coal_burn、sfx_tool_file、sfx_bench_crack。含 ldezem 的钢板及煤炉、jokallset 的[热金属入水](https://freesound.org/s/395864/)与铲煤、lensson 的[风箱](https://freesound.org/s/368498/)、Breviceps 的金属锉与 utsuru 的木裂声。上游将部分炉台素材按组列名，保留其混合版本。 |

## 炉火、磨刃与日常动作

- hearth 由 [WorldLines](https://github.com/LudicDynamics/WorldLines/blob/7c78b0a0f66984976421b5fff002f898ce97c6c8/worldlines/audio/catalog.json) 的 forge.mp3 和上述 osrssg 的 furnace.ogg 混合。取 ldezem 的[燃煤](https://freesound.org/s/386146/)与 jokallset 的[炉焰](https://freesound.org/s/395883/)，交叉淡化首尾。
- [AmbientColony 逐项记录](https://github.com/ahm3tak1f616/AmbientColony/blob/69820c7a8a149b0a9f68c1bde616a7222610f2b2/SOUNDS_LICENSE.md) 中，wheel、edge 分别为 florianreichelt 的[磨刀石](https://freesound.org/s/423443/)和 CapsLok 的[磨镰刀](https://freesound.org/s/181921/)。set、fire、pour 分别取自 Kastenfrosch 521972、ldezem 386148、N.A.N.I. 128620。knock0–2、nail0–2、paper、thud 分别取自 Joao_Janz 485160、Soup_UnderScore 708024、RavenWolfProds 503663、Squirrel_404 795898。数字对应 Freesound 条目。
- [Standard of Iron](https://github.com/djeada/Standard-of-Iron/blob/6ba400548faa39ed675e838f0e5b7557e6b77700/AUDIO_LICENSES.md) 的 TDC 录音，来自 Nicholas A. Judy 的 The Designer’s Choice 系列。boot0–2、floor0–2 用 footstep_stone 及 interior 各前三条。door、splash、draw、swing、cut、rain 用 door_close_01、water_splash_01、blade_clash_01、melee_swing_01、02、weather_rain。
- book、latch 取自上述 FVTT-NOE 的 wymiana.ogg 和 gotowe.ogg，分别为 IENBA 的[重书落下](https://freesound.org/s/648959/)和 kyles 的[金属搭扣](https://freesound.org/s/455806/)。

## 试听时注意

这是基于录音的游戏拟音。浇注混合液体声和煤火，收据盖章叠加重书与木质敲击，重锤叠加低频撞击。实录的重量及钢板厚度只描述录音来源，与游戏装备数值无关。编辑包含裁切、滤波、归一化、淡入淡出和循环接缝处理。这个采样库只含音效。另见[环境声与原创配乐](../../../../capital/forge/valley/SOURCES.md)和[行走与动作](../../../../capital/forge/actions/SOURCES.md)。
