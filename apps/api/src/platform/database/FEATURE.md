---
feature_id: local-persistence
name: 本地持久化
status: active
last_reviewed: 2027-01-01
---

# 本地持久化

为 Mainline 提供单用户、本地优先的 SQLite 数据存储和可重复执行的迁移机制。

## 实现流程图

```mermaid
flowchart LR
    Boot["Fastify 启动"] --> Database["LocalDatabase Adapter"]
    Database --> Migration["迁移执行器"]
    Migration --> File[("data/mainline.sqlite")]
    Database --> Status["只读存储状态"]
    Status --> Api["GET /system/storage"]
    Import["备份文件"] --> Preview["隔离 SQLite 校验"]
    Preview --> Confirm["用户确认替换"]
    Confirm --> Safety["保存当前安全副本"]
    Safety --> Replace["事务替换 SQLite 业务数据"]
    Progress["目标进度变更"] --> Events["目标进度事件"]
    Events --> Export["完整本机备份"]
    Replace --> Events
    Review["确认安排复盘下一步"] --> Marker["复盘已安排标记"]
    Marker --> Export
    Replace --> Marker
    Portrait["迁移 020 · 可空 avatar_image"] --> Export
    Preview --> Image["校验头像，旧资料缺字段使用 null"]
    Image --> Replace
```

## 能力边界

### 目标

- 默认将数据保存到工作区本地 SQLite 文件。
- 使用 `schema_migrations` 记录已完成迁移。
- 支持测试使用内存数据库，不污染真实用户数据。
- 向本地 API 提供不含用户内容的存储就绪状态。
- 由用户主动下载完整本机备份，不依赖云端或账号。
- 校验历史和当前 v1 本机备份，允许用户预览并确认恢复。

### 非目标

- 不提供任意 SQL 执行能力。
- 不允许 Web 直接连接 SQLite。
- 不存放 API Key、凭证图片二进制或云同步状态；凭据只在 SQLite 留存元数据，图片位于本机文件目录。
- 不自动上传或合并备份。恢复会替换当前本机业务记录。

## 核心规则

1. SQL 只能位于本 Adapter 或后续领域 Repository，不能出现在 Fastify 路由。
2. 迁移一旦记录完成，不得在后续启动时重新执行。
3. 新业务表必须以新的、不可变的迁移加入；禁止修改既有迁移。
4. 浏览器只能获知存储是否可用，不能获知文件路径或数据内容。
5. 本地备份由用户主动下载，记录表数据与凭据图片 Base64；缺失的本机图片会以 `null` 记录，不阻塞其余数据导出。新增日常模板、逻辑日与属性账本后，备份必须包含 `dailyTaskTemplates`、`days` 与 `statLedger`。
6. 角色服装偏好随 `onboarding_profile` 的 `avatar_outfit` 列保存，并随备份的 `onboardingProfile` 导出。迁移为已有资料填充默认服装 `black`。
7. 预览与恢复分别重验备份。按当前 SQLite 字段类型、约束与外键导入隔离库，旧版 v1 备份适用当前迁移默认值。空缺凭据保留元数据并在预览提示。
8. 恢复前先在数据库旁的 `backups/` 目录落盘安全副本。图片使用新文件名写入，业务记录在一个 SQLite 事务中替换；失败回滚，并回收本次新增的图片。
9. JSON 导入有 32 MiB 请求上限。备份下载允许更大文件；当前存档超过可恢复的大小时，系统会拒绝替换。
10. 目标归档时间随 `goals` 导出，进度事件随 `goalProgressEvents` 导出和恢复。旧 v1 文件省略事件时采用空历史，保留目标当前进度与默认未归档状态。
11. 复盘已安排时间随 `dailyReviews` 导出和恢复。旧 v1 备份没有此字段时，迁移后默认为空。

12. 自定义图以 JPEG Data URL 随 `onboardingProfile` 导出，恢复和预览都检查格式及尺寸。旧资料缺此列时默认为 null，独立的任务凭据图片存储方式不变。

## 代码地图

### 主要实现

- `apps/api/src/platform/database/local-database.ts`：SQLite 连接、WAL/`synchronous=NORMAL`/`busy_timeout=5000`/`temp_store=MEMORY` 参数调优、路径解析和状态读取。
- `apps/api/src/platform/database/migrations.ts`、`migrations/types.ts`、`migrations/001-011-core.ts`、`migrations/012-018-daily-and-growth.ts`、`migrations/019-reward-shop.ts`、`migrations/020-avatar-image.ts`、`migrations/021-performance-indexes.ts`：分阶段组织的迁移清单（21 项，含任务经验/跨日结转/周主线部分索引）与幂等执行器。
- `apps/api/src/container.ts`、`apps/api/src/app.ts`：依赖注入装配与应用生命周期管理。
- `apps/api/src/modules/system/routes.ts`：只读存储状态接口。
- `apps/api/src/platform/backup/local-backup-service.ts`：将本机数据与凭据图片整理为可下载的版本化 JSON。
- `apps/api/src/platform/backup/restore-data.ts`：校验版本、图片与导入记录，在隔离 SQLite 中应用关系约束和迁移默认值。
- `apps/web/src/features/backup/BackupPanel.tsx`、`api.ts`、`backup.css`：备份选择、预览、确认、结果与下载。
- `packages/contracts/src/index.ts`：存储状态响应契约。

### 主要测试

- `apps/api/src/platform/database/local-database.test.ts`：内存和文件数据库迁移回归。
- `apps/api/src/app.test.ts`：存储状态与空白本机备份 API 响应。
- `apps/api/src/modules/onboarding/routes.test.ts`：换装后备份包含当前服装。
- `apps/api/src/modules/system/backup.test.ts`：旧版本兼容、图片恢复、安全副本和异常回滚。
- `apps/api/src/modules/stats/routes.test.ts`：旧备份保留进度与新备份恢复进度事件。
- `apps/web/src/features/backup/BackupPanel.test.tsx`：浏览器备份预览与明确确认恢复。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 建立本地 SQLite 与迁移基础 | `pnpm check` |
| 2026-08-14 | 新增任务表与单日有效主线唯一索引 | `pnpm check` |
| 2026-08-14 | 新增任务到目标的可空外键和查询索引 | `pnpm check` |
| 2026-08-14 | 新增惩罚凭据元数据表；图片文件仍只存本机目录 | `pnpm check` |
| 2026-08-14 | 新增用户主动下载的完整本机 JSON 备份 | `pnpm check` |
| 2026-08-14 | 新增唯一的本机每日提醒设置表，并纳入本机备份 | `pnpm check` |
| 2026-08-14 | 新增唯一的本机首次问卷与人生状态资料表，并纳入本机备份 | `pnpm check` |
| 2026-08-14 | 新增任务专注字段与暂停、恢复、中断事件表；维持每日唯一未结算主线规则 | `pnpm check` |
| 2026-12-06 | 新增日常模板、逻辑日、属性账本和任务 `kind` 快照字段；备份同步扩展 | `pnpm check` |
| 2026-12-23 | 本机资料迁移新增角色服装列，继续通过资料快照导出 | `pnpm check` |
| 2026-12-23 | 备份预览与事务恢复，落盘当前安全副本 | `pnpm check` |
| 2026-12-23 | 迁移目标归档字段和进度事件表，兼容当前与旧 v1 备份 | `pnpm check` |
| 2026-12-23 | 增加复盘下一步安排时间，随 v1 备份导出和恢复 | `pnpm check` |
| 2026-12-27 | 将数据库迁移按阶段拆分并抽离应用依赖装配 `container.ts` | `pnpm check` |
| 2026-12-27 | 新增迁移 019（积分兑换架表）并纳入 v1 备份导出与向后兼容恢复 | `pnpm check` |
| 2026-12-29 | 兼容存档中的可选漫画头像并拒绝损坏的图片头 | `pnpm check`、本地浏览器回归 |
| 2027-01-01 | 优化 SQLite WAL 并发与提交参数（`busy_timeout`/`synchronous=NORMAL`/`temp_store=MEMORY`），并新增迁移 021 为完成经验、跨日未完成和周主线查询建立部分索引 | `pnpm check`、`EXPLAIN QUERY PLAN` 实测 |
