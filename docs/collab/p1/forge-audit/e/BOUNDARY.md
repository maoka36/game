# E 握法与报价 · 边界小样

规则入口：`computeBilletMetrics`、`evaluateCraftOrder`、`evaluateFeatherOrder`、`evaluateTechniqueOutcome`、`checkForgeMaterialAvailability`、`commitForgedSword`、`orderQuote`、`bookPlans`。不自算重量/钢当量/握法公式。

```bash
node docs/collab/p1/forge-audit/e/boundary.mjs
```

成品：`boundary-result.json`。十格计数配比枚举器先核对 **43758**。

## 已跑边界

- 全部实际订单：白羽、破壳重剑、纯金仪剑、巡防、订金续单、大公会、布兰首单。
- 每单推荐/客供配比 × 单手 / 双手 / 旧档无握法 × 木柄 / 皮缠柄。
- 材料预览（坯重、未扣料）与成品（`trimmedScrap` 0 与上限 2）分开交货判定。
- 重剑单与巡防单握法拒收双向：正确材料 + 错握法。
- 合金（羽钢/赤铜钢/金辉钢）对纯钢单。
- 最低重量附近：预览合格，灰渣损耗 0.4 或上限 2 之后是否仍够。
- 新档城内库存铁 18 / 钢 4，与理论合格分开。

## 本小样已见到的错位

1. **最低重量不够用。** 破壳重剑 `6铁+4钢` 坯重 14，双手、皮缠柄，预览 `ok`。`trimmedScrap: 0.4` 后成品重 13.6，交货 `tooLight`。复现：`counts={iron:6,steel:4}, grip=two, handle=leather, trim=0.4`。
2. **错剑型。** `4铁+6钢` 重 16，单手成品对重剑单 `needTwoHand`；`8铁+2钢` 双手成品对巡防单 `needOneHand`。旧档无握法：单手单可过，双手单 `needTwoHand`。
3. **合金≠纯钢。** `2铁+8羽钢` 纯钢 0、当量 ≥ 4、重 14，重剑单仍按纯钢拒。巡防单接受当量。
4. **预览≠扣料。** 纯金十格预览公式可过，新档库存黄金 0，报价因缺料为 `null`。预览本身不扣料。
5. **理论≠第一章。** 新档钢 4，`4铁+6钢` 不能从城内库存出炉。布兰首单用客供 `铁4钢6`，不走玩家仓。
6. **手记方案预览写死订单握法。** `bookPlans` 把 `grip` 设成订单握法，不读铁砧当前剑型。

柄只改小费，不改硬条件合格。全量 43758 见后续 `mix.mjs`。
