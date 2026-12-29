# C 手机触控 · 实测结论

基线提交 `1e7dce17cdefd44d386be7da1016b1768c396344`，独立页 `dist/index.html`。命令：

```sh
npm ci && npm test && npm run build
node docs/collab/p1/forge-audit/run.mjs --quick --group C --seed 104729
node docs/collab/p1/forge-audit/c/run.mjs --full --seed 104729 --samples 20
```

`npm test` 104 项通过。quick 8 条、full 20 条均通过。触摸、鼠标、直接函数分开跑。触点、`performance.now()` 时钟、前后 craft 与 `craft-rules` 预测对齐。本轮没有对不上的锤宽、轻重计数或回炉次数。

## 覆盖

- 尺寸：320×568、390×844、844×390
- 四工序加首次落印：三尺寸各走通一炉
- 第二炉：同一坯上回炉两次，按钮变为「化掉重打」
- 轻/重锤：50–118 ms 为轻，184.3 ms 仍为轻，302.7–399 ms 为重。阈值 220 ms
- 拖拽取消、边缘脱手、转屏松手、连点、跳过开场、白亮入水

## 最短复现

1. **后台恢复不取消蓄锤。** 390×844，跳过开场，倒出铁水。在铁砧 `(196, 462)` 按下，触发 `visibilitychange`+`blur` 并假装 `document.hidden`。隐藏期间宽度不变。恢复后再 `touchEnd`，按住约 335 ms，落成重锤；若砸在黑点上会裂。`capital/forge/stage.js` 只处理 pointerup/cancel，没有 blur 取消。
2. **首炉白亮入水先警告。** 成形且热度 > 0.86 时第一次下拖只提示，仍停在锻打。再拖一次才入水，布兰说「这一声……不太对吧？」
3. **轻点对照。** 跳过、倒出、在 `(90, 150)` 轻点。画布触点 `(98, 231)`，原点 `[8, 81]`。轻锤后宽度与 `strike` 预测一致。

## 未验证

- 真机 Android / iOS / B 站容器
- 首单结束后再开的自由锻造第二把剑
- 恰好 220 ms 的按下时长
- 系统真正把页面切到后台，而不是脚本改 `document.hidden`
