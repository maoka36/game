# P01 独立手记版本迁移与存档保护说明 (`MIGRATION.md`)

- **当前版本**：`schemaVersion = 2`（标识 `journalId = "p01-shop-journal"`）
- **实现位置**：`docs/collab/gemini/p01-shop-life/src/journal.js`
- **隔离边界**：核心解析与迁移函数为 100% 纯函数，不调用 `localStorage`。隔离样片若需本地体验保存，**仅允许**使用专用键 `gemini_p01_shop_journal_demo_v2`，通过 `assertIsolatedStorageKey()` 硬阻断以下全部正式与历史存档键：
  - `forge_world_v01`（正式像素王都）
  - `gemini_world_v1`（旧大地图原型）
  - `forge-squad-v1`（旧版主工程）
  - `gemini_feather_proto_v1`（第一轮白羽小票样片）

## 版本演进对照（v0 / v1 → v2）

| 字段 | v0（无版本号草稿） | v1（早期单日稿） | v2（当前正式独立手记） | 迁移策略 |
|---|---|---|---|---|
| 版本标识 | 缺省 | `schemaVersion: 1` | `journalId: "p01-shop-journal"`, `schemaVersion: 2` | 补齐标识与版本号 |
| 天数与状态 | `day`, `isOpen` | `dayNumber`, `open` / `phase` | `dayNumber >= 1`, `phase: 'opening' \| 'open' \| 'closed'` | 映射并校正非法值 |
| 事件表 | `jobs` 数组或对象 | `events` 数组或对象 | `events` 对象索引（以 `eventId` 为键） | 去重合并，状态优先级 `settled > accepted > deferred > declined > offered` |
| 暂存与借物 | 无 | 无 | `custody{}`、`loans{}` | 补空表；若关联事件已结则自动清理残留占用 |
| 跨日快照 | 无 | 无 | `carryOverSnapshots[]`、`daySummaries[]` | 补空数组并受上限裁剪 |
| 订金镜像 | `heldDeposit` | `depositMirror` | `depositMirror { status, ledgerId, refundLedgerId, amount, lastSeenDay }` | 结合 `reconcileJournalWithWorld(world, journal)` 按真实账本对账 |
| 防重与防复庆 | 无 | 部分缺失 | `committedOps[]`、`settlements{}`、`seenReactions[]` | 去重且按上限裁剪 |

## 七类边界场景处理契约

1. **老档（`v0` / `v1`）**：返回 `ok: true, mode: 'migrated', migratedFrom: 0 | 1, canPersist: true`，无损保留历史天数、事件状态与笔记，并记录 `migrationSteps`。
2. **损坏档（非法 JSON、空字符串 `""`、非对象根节点、无效版本号）**：返回 `ok: false, mode: 'ephemeral_fallback', preserveRaw: true, canPersist: false`；立即切入内存临时手记供继续体验，**严禁覆盖原始损坏键值**。
3. **异版本 / 误传主存档（`schemaVersion > 2`、未知 `journalId`、误传含 `smith/ledger/warehouseMaterials` 的主世界存档）**：返回 `ok: false, mode: 'readonly_temp', preserveRaw: true, canPersist: false`，拒绝降级覆盖。
4. **重复事件（数组中重复 `eventId`、重复 `log`、重复 `notes.id`、重复 `settlementKey`）**：解析期严格去重，单一 `settlementKey` 仅保留首条唯一结算记录。
5. **第二次营业（`dayNumber >= 2`）**：完整保留 `daySummaries`、`carryOverSnapshots`、`dailyOffers` 与已结历史，不重开已结单次事件。
6. **跨天未完成（`accepted` / `deferred` 承诺、未还 `custody` / `loans`）**：随 `closeDay` 与 `parseAndMigrateJournal` 完整保留，确保同一 `objectId` 仅有一个在途持有人。
7. **订金退款（`world.social.smallGuild.depositActive.status === 'refunded'` 且存在 `small_guild_deposit_refund` 流水）**：`reconcileJournalWithWorld` 将旧的 `held` 镜像更新为 `refunded` 并记入日志，绝不误判续单已成交。

## 体积与日志上限（防膨胀）

- `log`: 最多 **96** 条
- `committedOps`: 最多 **128** 条
- `seenReactions`: 最多 **128** 条
- `notes`: 最多 **64** 条
- `daySummaries` / `carryOverSnapshots`: 各最多 **32** 条
- 序列化体积上限：`MAX_SERIALIZED_BYTES = 48 KB`（`49,152` 字节）
