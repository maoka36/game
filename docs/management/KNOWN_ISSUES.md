# 需回访的问题

**门前灯 · 当前版本**　[游戏源码 77a9f7a](https://github.com/maoka36/game/tree/77a9f7a569bf5a6644298db29631267a07d8be15) · [玩法、验收与计划](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/docs/门前灯.md) · [复测](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/README.md) · [程序索引](https://github.com/maoka36/game/blob/77a9f7a569bf5a6644298db29631267a07d8be15/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

用 Chromium 模拟四种手机尺寸并按离线响应测首屏。横屏进屋首帧腿部在画面下沿外，随后走入。未测实体机的来电、蓝牙、文件管理器和持续帧率。固定剧情保留原构图。内部试配沿用 28 条，矿灯支线用动作音和字幕，外测包不放试音。分段页含测试库存。

**上一版 · 第三声**　[游戏源码 dfa6cb0](https://github.com/maoka36/game/tree/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7) · [玩法、验收与计划](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/docs/第三声.md) · [复测](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/README.md) · [程序索引](https://github.com/maoka36/game/blob/dfa6cb0e5a809edffe374a03e484ea63c16fcbe7/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

外测包无角色配音。浏览器模拟四个手机尺寸，HTML 解包后按本地响应断网测首屏。云端策略禁止直接访问 file URL，手机文件预览、音频中断和实体机未验。护甲暂未覆盖室内和固定剧情。分段库存是测试条件。二至十章是短任务，已有两条关系线。

**上一版 · 炉火归途**　[游戏源码 1a98e6b](https://github.com/maoka36/game/tree/1a98e6b92c46691ecabbfb853ad832c69402677a) · [玩法、验收与计划](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/docs/炉火归途.md) · [复测](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/README.md) · [程序索引](https://github.com/maoka36/game/blob/1a98e6b92c46691ecabbfb853ad832c69402677a/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

**验证边界**　Chromium 触屏与 HTTP 分发已验。云端策略限制 file URL，未验手机文件预览、iOS 和 Android 真机、后台长时挂起、音频中断与低内存。二至十章仍有短任务和局部演出。护具当前在图样、行囊和防御值可见，未更新角色逐帧外观。一次王室合约、两条同住关系与既有配音不能覆盖整套长期规划。

**上一版 · 听风试剑**　[游戏源码 f1ea34c](https://github.com/maoka36/game/tree/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5) · [试玩、范围和计划](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/docs/听风试剑.md) · [复测](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/README.md) · [程序索引](https://github.com/maoka36/game/blob/f1ea34c15b3ce9aa2312cb8a1b3114cecc08e0e5/docs/程序索引.md)。开发分支 `codex/p1-chapter`，main 仍为 401cdfa。

**需实机复核**　触屏 Chromium 已测开场解锁、分轨设置、静音与恢复，尚未覆盖 iOS 和 Android 真机扬声器、蓝牙、来电、后台长时间挂起及低内存。网页离线文件存档受本机浏览器限制。后九章演出、整套防具、婚后生活和全剧配音尚未齐备。

[当前状态](PROJECT_STATUS.md) · [接续步骤](NEXT_SESSION.md)。以下内容保留原版本语境，状态以对应验收提交为准。

## 历史记录

[当前问题与下一步](v01/HANDOFF.md) 优先。双怪冷却、待拾金币、室内坐标和回访重复结算已经过针对性检查。仍需真机操作、后台恢复、旧档迁移评估、场外美术统一和首次玩家引导观察。样片铜壶架在作者高负载记录中曾漏响应一次，独立复测通过，原因待确认。

## 先前记录

| 观察或风险 | 复现与下一步 | 负责人 |
|---|---|---|
| 已确认上轮交付与接续，完整验收待做 | 验收固定 24d58a8。现场记录 sp_m1 与 sp_m2 的死亡时刻和冷却，区分单杀和邻怪参与。L 系列从 1bb2a2d 独立验证 | Codex C02 |
| 第六轮的常量偏移只在铺门吻合 | 见[交接表](../collab/p00/ROOMS.md)。后屋点平移后 x=2568.4，超出大地图宽度 2200。验证街区局部坐标、出入口转换和重载，保留冒险者公会旧门 | Codex C05–06 |
| 第六轮过铺门时屏幕位置变化、拱门遮挡切面 | 短走、折返、停在阈值上、长按进出、取消触摸。比较脚底位移、朝向、镜头与动作，标注浏览器与真机 | Claude A07，Codex C03 |
| 第六轮有远景断头路、两座屋内仅门外互动 | 北坡、石桥和远端道路按未开放处理。第七轮优先两间屋子，城外延伸后续排期 | Claude A07，Codex C06 |
| 路线测试与实际覆盖范围要分开 | 出单快照的 check-continuity-b3.mjs 两条路线分别至北门外和岔路口。验收时在最终代码上结合其他测试核实西桥和东矿实际到达，不能仅凭注释判定通过或失败 | Codex C02 |
| 收据短号可能碰号 | 首单按订单、物品、流水交叉核对。挂签、人物和手记都使用同一件作品。异常记录不补发、不替换原物 | Gemini L02–04 |
| 浏览器验证范围有限 | HTTP 子目录可开业并刷新。当前环境限制 file://，尚未确认双击、真机与平台容器 | Codex C01–03 |

此表记录待验边界，不能据此宣称已复现正式游戏故障。
