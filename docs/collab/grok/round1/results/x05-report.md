# X05 战斗口径与随机对照

纸面 DPS、训练场 12 秒、西桥单击、大世界 atk 分列，不相加。暴击只从工艺进入一次。

配对仿真样本量 400，种子 104729/130363/155921，检验样本 196613。

| 角色 | 场景 | 种子 | 第一名 | 燕返-轻剑均值差 |
|---|---|---:|---|---:|
| lea | short12 | 104729 | swallow | 88.71 |
| lea | escort120 | 104729 | swallow | 568.45 |
| bran | short12 | 104729 | swallow | 72.73 |
| bran | escort120 | 104729 | heavy | 480.07 |
| smith | short12 | 104729 | heavy | 78.02 |
| smith | escort120 | 104729 | heavy | 517.68 |
| lea | short12 | 196613 | swallow | 90.88 |
| lea | escort120 | 196613 | swallow | 564.28 |
| bran | short12 | 196613 | swallow | 72.86 |
| bran | escort120 | 196613 | heavy | 476.41 |
| smith | short12 | 196613 | heavy | 78.97 |
| smith | escort120 | 196613 | heavy | 514.1 |

名次是否随种子翻转：
- lea:short12: swallow
- lea:escort120: swallow
- bran:short12: swallow
- bran:escort120: heavy
- smith:short12: heavy
- smith:escort120: heavy

建议默认保留基线；最小改动先修羽钢小数与维修可见性。详见 `proposals.json`。

耗时 482 ms。
