# 七号铺 · 城内与野外动作录音

[动作包](actions.mp3) 收录 49 个片段。每段的起点和时长见[片段表](clips.js)，播放强度和叠放顺序见[动作实现](audio.js)。只选下列表中逐项标注或随原包声明 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 的通用拟音。没有使用仓库中的音乐、语音、角色音频或其他专有素材。授权核对依据为下列固定版本的公开清单和原包许可。

## Nicholas A. Judy 的 The Designer's Choice 系列

录音来自 [Standard of Iron 的逐项许可清单](https://github.com/djeada/Standard-of-Iron/blob/6ba400548faa39ed675e838f0e5b7557e6b77700/AUDIO_LICENSES.md)。只取 [sfx](https://github.com/djeada/Standard-of-Iron/tree/6ba400548faa39ed675e838f0e5b7557e6b77700/assets/audio/sfx) 下标有 CC0 1.0 的录音切片。下表文件名均以 .ogg 结尾。编号按片段表中的编号依次排列。

| 片段 | 文件 | 录音 |
| --- | --- | --- |
| grass0–3 | movement/footstep_grass_01–04 | 草地脚步 |
| grit0–3 | movement/footstep_gravel_01–04 | 小石子和树叶 |
| road0–3 | movement/footstep_run_01–04 | 碎石路跑步 |
| wood0–2 | combat/arrow_impact_01–03 | 木板落下的近场声，取短促的闷响 |
| stone0–2 | combat/stone_impact_01–03 | 踢动小石子 |
| strike0–2 | combat/sword_hit_01–03 | 剑击 |
| swipe0–2 | combat/melee_swing_heavy_01–03 | 低频挥动声 |
| air0 | combat/melee_swing_03 | 短促棍棒挥动 |
| cross0–2 | combat/blade_clash_02–04 | 剑刃击打、摩擦与刮过金属 |
| wagon0–2 | city/cart_wheels_01–03 | VEHWagn-CU_Stagecoach Pass By，取 1210–1874、610–1274、272–936 毫秒 |

## Freesound 上的工具、衣物与刀剑

来自 [AmbientColony 的授权清单](https://github.com/ahm3tak1f616/AmbientColony/blob/69820c7a8a149b0a9f68c1bde616a7222610f2b2/SOUNDS_LICENSE.md) 与[通用录音](https://github.com/ahm3tak1f616/AmbientColony/tree/69820c7a8a149b0a9f68c1bde616a7222610f2b2/common/src/main/resources/assets/ambientcolony/sounds)。时间范围按该版本 Ogg 文件的毫秒数记录。

| 片段 | 文件 | 原作者、录音与截取范围 |
| --- | --- | --- |
| chisel0–2 | craft/chisel_stone_3.ogg | Artiom_Constantinov 的[采石场石凿](https://freesound.org/s/841053/)，43–453、525–932、989–1410 |
| pick0–1 | gathering/pickaxe_echo_2.ogg | LaurenPonder 的[铁工具](https://freesound.org/s/635702/)，36–489、537–947 |
| pick2 | gathering/pickaxe_echo_3.ogg | jaimage 的[镐锤击打](https://freesound.org/s/269695/)，38–690 |
| seam | gathering/hoe_till_1.ogg | uagadugu 的[土石开裂](https://freesound.org/s/222521/)，22–688 |
| clasp | military/chainmail_clink_2.ogg | Ali_6868 的[带链甲的碎石地脚步](https://freesound.org/s/384887/)，18–305 |
| strap0–1 | military/leather_armor_1.ogg | Crinkem 的[皮革受力](https://freesound.org/s/501013/)，82–380、422–730 |
| steel0–1 | military/sword_steel_clash_2.ogg | loganzsound 的[刀刃擦碰](https://freesound.org/s/873760/)，6–421、1178–1621 |
| air1 | military/sword_wood_clash_1.ogg | Joao_Janz 的[木棍挥动](https://freesound.org/s/485277/)，33–267 |

## Kenney 的地毯和木板脚步

[Impact Sounds 1.0](https://kenney.nl/assets/impact-sounds) 于 2019 年 12 月 19 日发布。[固定版本的压缩包](https://github.com/mge372585-png/kenney-audio-packs/blob/72299517d40a4b0f04e2bb9cfc425ad4f9203813/kenney_impact-sounds.zip) 内的 License.txt 明示 Creative Commons Zero。rug0–2 依次用 Audio/footstep_carpet_000、001、003.ogg，plank0–1 用 Audio/footstep_wood_000、002.ogg。木板行走还叠加不同木板的共鸣，地毯行走只保留轻微的靴面摩擦。

## 加工与使用

统一转成 48 kHz 单声道，截取单次动作，按声源去低频轰鸣和刺耳高频，按最响的 50 毫秒调节响度，保留左右脚和轻重击差异。录音之间留出 90 毫秒并淡出，合并为 96 kbps MP3。脚步用实走距离驱动，地表参考山谷道路和桥面位置，低速时降低音量。铺前马车每八帧落蹄两次，用 wood 和 plank 拟出前后蹄的错拍，车轮实录跟在后面，按马与车各自的位置调节远近。右巷危险开采单独加土石开裂和坠落。挥剑和命中按动作分别发声，不参与战斗结算。
