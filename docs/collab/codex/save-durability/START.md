# 给 Gemini 的启动提示词

```text
直接开始《炉印与远征》补修。获取 maoka36/game 的 gemini/save-durability 最新分支，保留本地工作，确认包含 e301e74 以及 docs/collab/GEMINI_SAVE_DURABILITY.md。若只有源码 ZIP，解压后从同一任务单开始。先读任务单，按说明启动大地图并运行 node docs/collab/codex/save-durability/verify.mjs。

连续完成 S1 和 S2。临时试玩不得覆盖不兼容原档。野外武器磨损要按同一把剑保存，读档不能回满。先复现，再改实现、补回归并重跑验收。保留西桥通车后停止空闲写档、正常回城磨修、摇杆探索和现有美术接口。不要改验收脚本、正式游戏、main 或 Claude 的工作。按项提交并推送本分支，不要停在计划或第一项。最后给我完整提交号、修前修后实测结果、测试命令、未通过项和试玩路线。无法推送时交可应用补丁，不合并、不发布。
```
