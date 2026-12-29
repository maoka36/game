# E · 铁砧预览对照：6 铁 + 4 钢 · 破壳重剑

浏览器实测，未改正式代码。真实入口：`forge-overlay.js` 配料预览 + `capital/forge` 四工序台。

```bash
npm run dev -- --host 127.0.0.1 --port 5180
python3 docs/collab/p1/forge-audit/e/preview-ui.py http://127.0.0.1:5180
```

## 结论

预览与交货不一致，**界面上已经看到**，不只是规则函数返回值。

| 步骤 | 界面 |
|---|---|
| 配料预览 | 重量 **14**，双手重剑，皮缠柄。硬条件 **达标 · 总价 184 金** |
| 拨掉 1 块灰渣 | 损耗 0.4，坯重 **13.6** |
| 出炉成品 | 重 **13**（拨渣 2 块，回炉 1 次）。破壳重剑单 · **太轻拒收：低于此单要求的最低重量** |

成品按钮是「留在货架上」，没有「上架，去柜台交单」。

复现输入：订单 `heavyBreaker`，配比 `{iron:6, steel:4}`，剑型 `armorPiercer`，柄 `leather`。预览按坯重 14 报价；交货按 `technique.finalWeight`。

截图：`preview-ui/preview-6iron-4steel.png`、`preview-ui/after-gray-skim.png`（台上重量 13.6，下限仍写至少 14）、`preview-ui/finished-delivery.png`。原始记录：`preview-ui-result.json`。
