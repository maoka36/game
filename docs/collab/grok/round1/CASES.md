# X01–X06 · 复算约定与对照样本

## 源码入口

以下均相对 [原型 src](../../gemini/world/src/)。以当前任务分支冻结的版本为准。需要断言的现状和待验证的设计假设请分别标注。

| 文件 | 主要用途 |
|---|---|
| [forge-data.js](../../gemini/world/src/forge-data.js) | PLAYABLE_MATERIAL_IDS、MATERIALS_TABLE、ALLOY_RESEARCH_TABLE、TEN_SLOT_SAMPLES、CHARACTER_COMFORT、ORDER_SLIPS |
| [forge-rules.js](../../gemini/world/src/forge-rules.js) | computeBilletMetrics、evaluateCharacterComfort、evaluateCraftOrder、evaluateTechniqueOutcome、checkHiddenPatternDiscovery、smeltAlloyPure |
| [pricing.js](../../gemini/world/src/pricing.js) 与 [feather.json](../../feather.json) | 白羽八例、状态优先级和偏好柄 |
| [forge-overlay.js](../../gemini/world/src/forge-overlay.js) 与 [forge-tx.js](../../gemini/world/src/forge-tx.js) | 玩家可用操作、解锁和成品字段，实际交货与订金 |
| [state.js](../../gemini/world/src/state.js) 与 [inventory.js](../../gemini/world/src/inventory.js) | 初始库存、存档字段、扣料，避免重复累加汇总库存 |
| [forge-combat.js](../../gemini/world/src/forge-combat.js) | computeWielderCombatProfile、computeLiveStrikeDamage、simulateSparringTrial 和随机源 |
| [world-engine.js](../../gemini/world/src/world-engine.js) 与 [world.ts](../../../../src/sim/world.ts) | 核实大世界、护车、装备与实际耐久路径，区分各场景伤害口径 |

## 固定对照

1. 可用基础料按 ID 为 iron、steel、copper、silver、gold、mithril。可用合金为 redCopperSteel、featherSteel、goldGleamSteel。12 种基础料清单包含预留项。不要把配方表的 8 个研究条目都当作可炼。初始 18 铁 4 钢，满十格单次可用 0 至 4 份钢，共 5 种库存可行配比，不能把这当作五种都能交白羽。
2. 满格计数按 C(10+k−1,10)。仅铁钢为 11，六基础料为 3,003，九种全开为 43,758。按多项式系数加权合计 9¹⁰ = 3,486,784,401。按原料 ID 固定顺序编码九维计数。检查输入非负整数且总量为 10，再调用 expandRecipeToSlots，避免自动补铁或截断掩盖输入错误。若核对浮点结果，报告显示舍入和实际比较的差异。
3. 八铁二钢的重量 12、锋利度 24、韧性 22。木柄巡防首单 108 金，改皮柄对照白羽 138 金。巡防签收人为哈克，用剑人为艾琳。白羽认钢当量，破壳重剑要求纯钢。纯金剑另有收藏用途。合格只表示单件符合规则，另列订单可取得的阶段，勿假定能无限重复出售。
4. 铜纹剑表列韧性 22，计算后 24。铜钢剑表列 24，计算后 26。核实四铁两铜门槛和维修折扣。不要把加成重复计一次。羽钢三格的精钢当量按 24/12 算，配方估值与整炉投入的舍入尾差分列。
5. 五人按 lea、bran、smith、lin、eileen 对照。莉雅舒适重量 8–12，布兰 14–18，掌柜 10–16，琳 6–10，艾琳 11–15。订单阈值单列。对每人比较区间内、恰好边界、边界外 ±0.01 的结果。标注哪些只能用函数探测。
6. 参考工艺是 light 轮廓、宽 [14,12,6]、长度 226、木柄、不留脊、标准护手、淬火和开刃均 0、无去料。这是函数输入样本。该点已测工艺暴击率 5.5%、暴伤 1.50 倍。设计稿举例的 3% 是另一口径，先检查重心加成。再做 armorPiercer 和两个柄的对照。去料、技能锁、满分等参数要确认界面能否实际选到。早中晚 3%/1.50、12%/1.65、24%/1.80 是设计对照，勿伪造匹配。
7. 燕返参考坯三铁三钢四秘银，重 11、锋利度 30、韧性 19。当前看成形、成品重量 ≤11.5、初坯锋利度 ≥28、初坯韧性 ≥16、至少两种料、留脊且护手内折。另做取消其中一项的反例。不能直接把配比占比报告为 S 级出货率。

## 计算要求

- 全量精确枚举用在十格数量向量和离散条件。随机模拟用在操作误差、暴击序列和玩家探索路径。每批先执行小规模对照再扩大。用相同随机序列比较两套参数，默认主种子 104729，至少再取两个独立种子。披露分布、试验次数、停止条件和失败样本。保留一组不参与调参的检验样本。
- 建议用 12 秒短战、120 秒连续护送和护甲 0、4、12 做统一对照。这些是测试工况。耐久为零后的行为按真实代码单列，额外维修停手假设做敏感性分析。比较解析收益 p×(m−1) 与实际逐次取整。不要把木桩 DPS、桥上单击、大世界伤害相加。
- 每个重点结论至少给一行可复测记录，包含场景 ID、材料数量向量、工艺输入、使用者、订单、限制、成本、成品属性、伤害口径和结论。随机结果另附种子、样本量与 95% 区间。可采用明确的误差容限，达不到就报告区间和余量。
- 为检验建议是否牺牲其他玩法，做调整前后逐项对照，特别保留新手初始库存、两钢八铁、布兰重剑、纯金收藏、铜套、低阶料和燕返。对建议调节的每个参数写明现值、候选值、单位、收益、受损人群与撤回条件。首轮只测 X01–X06，商业模拟 X07 以后另排。
