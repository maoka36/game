# P1 · 退单背面与第一炉复验

[可玩代码 fde67bc](https://github.com/maoka36/game/tree/fde67bc33ad215f4eb2ee3d029e78796e7668d90) · [剧情档案](https://github.com/maoka36/game/blob/fde67bc33ad215f4eb2ee3d029e78796e7668d90/docs/剧情档案.md#ch0) · [Gemini 与 Grok 启动词](START.md)

试玩分支 codex/p1-returned-slip。main 停在 401cdfa。取试玩分支根目录 index.html。建议用新浏览器配置体验首炉，旧档已经收过布兰工钱时不会重演。

<img src="choice.png" width="210" alt="收据与退单"> <img src="nora-sketch.png" width="210" alt="绿灯路引"> <img src="chair.png" width="210" alt="格雷文让座">

## 逐段结果

| 版本 | 检查 | 结果 |
|---|---|---|
| Claude 3259eef | 98 项单测，原单页 first 320×568、interrupt 844×390 | 通过。首单客料不扣库存、付款一次、首印、普通第二炉、旋转、放下与恢复 |
| 初次复核 | 在重剑与巡防单切换相同配料的剑型 | 发现配料预览漏传握法。双手重剑被错拒，巡防单误给双手剑报价。柜台判定正确。旧 order-economy 脚本也漏传握法 |
| 整合中间版 | wander 320×568 | 通过。自己找到后屋、暂缓、重载、再接单、交付、先见艾琳、晚见格雷文、走完市场。未在最终包重复这条长路线 |
| 整合中间版 | story 390×844 首跑 | 交付后回到金狮触发 talk-greven。原本只在初见入口加了回访台词，已修正熟客入口并重跑 |
| fde67bc | 104 项单测、四组配料界面、43,758 种十格计数组合、建包一致性 | 通过。正确握法才给报价。配料枚举按已成形且无损耗测，不代表真人成功率 |
| fde67bc | 独立单页 story 390×844 | 通过。47 次现金核对，七次文档加载，无额外资源请求。初始 80，布兰领走双手重剑后 95，巡防剑签收后 193。后屋挂签与艾琳同件、手记、格雷文记得当初担保答复、街坊簿回访、重载均通过 |

复现用 Node 24、Python Playwright、Chromium。命令在游戏分支根目录执行。服务器单开终端。

```sh
npm ci
npm test -- --maxWorkers=1
node capital/tests/order-economy.mjs
npm run build
python3 capital/package.py
cmp dist/index.html index.html
python3 -m http.server 5314 --bind 127.0.0.1 --directory dist
```

```sh
python3 capital/tests/journey.py http://127.0.0.1:5314/ --standalone --route story --size 390x844
```

另启 Vite，执行 `python3 capital/tests/preview-grip.py http://127.0.0.1:5316`。Vite 用 `./node_modules/.bin/vite --host 127.0.0.1 --port 5316`。测试使用独立订单环境，点击正式配料控件。

HTML SHA-256 `b65a64d1bca09ec72f40966ad753adadef82cd9b7040e10881119d7b0a5d5ede`。ZIP SHA-256 `bbe3819f9620449b2d85ba25a185aab7c3c08e65070e01d527ad3bac136a507e`。

**边界**　没有测实体手机和真人留存。自动路线跳过开场对白，工序使用指针操作，走路用方向键，菜单用触控。让座由文字呈现。未做配音、实际赊钢、全城缺料兜底。梅芙担保的是巡防剑。没有新增免费材料、升级或派钱。

**下一步**　先查 gemini/p1-city-supply 在 fbbbf9a 后与 grok/p1-forge-audit 在 1e7dce1 后的新增提交。两条分支已有任务单，仍需主创在外部会话启动。优先验收客料防套现、转屏断点和四工序手感，收到主创体验意见再定是否合并 main。
