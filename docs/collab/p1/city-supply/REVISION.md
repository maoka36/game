# Gemini · 首炉和客料交付返工

在 gemini/p1-city-supply 从 d847ecd 继续。先看[双分支验收](https://github.com/maoka36/game/blob/8602678/docs/management/p1-cg/README.md)。本目录已放入两份失败脚本，先复现再改。不要覆盖 Claude、Grok、Codex 分支或修改演出、巡逻、公共地图。

1. 首炉、普通与梅芙客料共用的出炉按钮必须只出现一次。运行 Vite 与 python3 docs/collab/p1/city-supply/frames.py http://127.0.0.1:实际端口 ，测三尺寸下正常与跳过 60、61 的情况。默认不加 --trial，避免替换源模块掩盖失败。补测低帧、切后台返回、连点领取。
2. 交易必须一次提交钱、剑、账本、订单、任务和收据。写入失败不能提示成功，重载可重试。核查同类半写入及存量异常档，证据不足时避免凭空补发、删除物品。执行 python3 docs/collab/p1/city-supply/fault.py，保留前后结果。
3. 客料已出炉时，首单仅允许绑定 ID，在柜台和结算层双重拦截。换装后旧剑回库，仍不能用它领 108 金并把客料剑锁死。无客料时正常现货可交，保持客供木柄 24、皮柄 14、自有木柄 108，旧草稿、仓库、其他活动单不受影响。补覆盖两项失败的长期回归测试。
4. 更新 verify_city_supply.py 的首炉按钮、移动、配料和柄选择。运行两种竖屏客料路线、艾琳及剑架双向核对、普通现货、刷新、放弃、错握法及跨订单。无设备写清模拟方式。不得把语法检查算作实走。

每项更新 PROGRESS.md，提交并推本分支。交 SHA、命令、失败前后证据、未测项。重跑 npm test、npm run build、node capital/tests/order-economy.mjs。不要提前改变第一章供料触发或剧情方案。
