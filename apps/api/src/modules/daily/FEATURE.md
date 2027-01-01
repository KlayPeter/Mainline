---
feature_id: daily-loop
name: 日常任务与睡前结算
status: active
last_reviewed: 2027-01-01
---

# 日常任务与睡前结算

让用户维护少数每天都要做的小事，按本地逻辑日生成实例，并在睡前统一结算、记录心情与属性。

## 实现流程图

```mermaid
flowchart LR
    Template["日常模板 CRUD"] --> Ensure["ensureActiveDay"]
    Ensure --> Instance["tasks kind=daily 当日实例"]
    Instance --> Validate["勾选时先同步逻辑日，确认当天尚未结算"]
    Validate --> Complete["勾选完成"]
    Complete --> Task["TaskRepository.complete +5 经验"]
    Complete --> Ledger["stat_ledger +2 积分 +2 心情 +属性"]
    Instance --> Sleep["准备睡了 / 延迟 / 请假"]
    Sleep --> Close["日结：漏做、全完成奖励、心情回落"]
    Close --> Day[("days 结算记录")]
    Close --> Pause["暂停该日普通任务的专注计时"]
    Day --> Refresh["跨午夜时保留撤销窗口"]
    Undo["5 分钟内撤销并重开逻辑日"] --> Ensure
```

## 能力边界

### 目标

- 用户维护日常模板：标题、详情、时间窗、目标时长、必做/可选、属性奖励、即时奖励。
- 只给当前逻辑日生成实例；同一模板同一天最多一条。
- 完成日常立即结算积分、经验和属性；睡前统一结算漏做。
- 支持延迟睡觉（每次 30 分钟，最晚 02:00）、请假、病假与 5 分钟撤销。
- 为“我的”页提供心情、健康、技术、知识、经验与积分快照。

### 非目标

- 不生成周计划、周末活动或商店兑换。
- 不调用 AI 判断日常内容或属性。
- 不发送浏览器通知；提醒仍由 `daily-reminders` 负责。
- 不自动惩罚未完成的其他任务。

## 核心规则

1. `daily_task_templates` 保存模板；实例复用 `tasks`，`kind='daily'`、`template_id` 指向模板。
2. 实例只为当前活动逻辑日生成；`template_id + scheduled_date` 唯一，重复调用不会重复生成。模板停用后不再生成未来实例，历史实例保留。
3. 模板修改会同步当天尚未完成的实例；已结算实例不改写。
4. 日常完成由 `/daily-tasks/:id/complete` 收口。勾选先推进到当前逻辑日，再检查任务是否属于尚未结算的当天。已完成实例可安全重试，过期的未完成实例不会入账。普通 `/tasks/:id/complete` 与 `/mark-incomplete` 拒绝日常任务。
5. 完成一条日常：+2 积分、+5 经验、+2 心情，并按模板给属性；必做全部完成在日结时再 +2 积分、+2 心情。
6. 日结把未完成的日常标为 `incomplete` 并写原因；必做漏做每项心情 -2、单日封顶 -6；请假/病假不扣心情。
7. 日结的 `mode` 为 `sleep`、`auto`、`leave` 或 `sick_leave`。同一事务暂停该日进行中的普通任务专注。手动结算按当前时刻计时，自动结算按当日截止时间计时，自动结算不做心情自然回落。
8. 默认截止到本地 24:00，每次手动延迟 30 分钟，最晚次日 02:00。已跨午夜的手动结算在 5 分钟撤销窗口内保留刚结算的逻辑日。API 通过 `refreshAt` 告知前端下次可能发生日结、撤销到期或切日的时刻。
9. 撤销只允许最近一次结算且不超过 5 分钟。撤销回滚漏做状态与本次 `day_close` 账本，已完成日常的积分与经验保留。重开后的截止至少比撤销时间晚 5 分钟，已暂停的专注需手动继续。
10. 请假每月 4 天；病假不占额度但必须写原因。多日未打开时逐日补结算，跳过更早于 30 天的日期，总心情扣分封顶 -10。
11. SQL 只出现在 Repository；路由负责 TypeBox 边界与错误映射。

## 代码地图

### 主要实现

- `apps/api/src/modules/daily/domain/day-rules.ts`：日常模板规范化、时间段映射、日结结算与心情封顶纯规则。
- `apps/api/src/modules/daily/repository.ts`、`repositories/template-repository.ts`、`repositories/day-repository.ts`：日常模板、`days` 表与事务仓储。
- `apps/api/src/modules/daily/service.ts`、`services/daily-template-service.ts`：逻辑日推进、实例生成、打卡入账、睡前结算/撤销与模板管理服务。
- `apps/api/src/modules/daily/routes.ts`：模板 CRUD、日结状态/延迟/结算/撤销、日常完成接口。
- `apps/api/src/modules/daily/time.ts`：本地日期与截止时间计算。
- `apps/api/src/modules/stats/repository.ts`：`stat_ledger` 追加式账本与快照。
- `apps/api/src/modules/tasks/repository.ts`：日常实例的建、查、误标、回滚和计数。
- `apps/api/src/platform/database/migrations.ts`：`daily_task_templates`、任务类型扩展、`days`、`stat_ledger`。
- `apps/web/src/features/daily/`：Today 日常清单、睡前面板、模板管理和 API Client。
- `apps/web/src/features/stats/`：属性快照展示。

### 主要测试

- `apps/api/src/modules/daily/domain/day-rules.test.ts`：日常纯领域规则单元测试。
- `apps/api/src/modules/daily/routes.test.ts`：生成幂等、完成入账、日结漏做、撤销、延迟与逻辑日、请假、补结算封顶、模板同步与停用。
- `apps/web/src/features/daily/DailySection.test.tsx`、`SleepPanel.test.tsx`：清单、关闭态、睡前结算与请假。
- `apps/web/src/features/stats/StatsPanel.test.tsx`：五属性与积分展示。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-06 | 建立日常模板、逻辑日、睡前结算、属性账本与 Today/我的界面 | `pnpm check` |
| 2026-12-23 | 修复午夜勾选竞态与撤销窗口，结算时暂停当天仍进行的专注 | `pnpm check` |
| 2026-12-27 | 将日常后端拆分为 domain / services / repositories 子模块并补充纯规则单测 | `pnpm check` |
| 2027-01-01 | 优化 `ensureInstances` 为批量查当日已生成模板 ID 并在有缺失时单事务写入，消除 `GET /days/state` 的 N+1 查询；并将月度请假统计由 `LIKE` 改为日期范围查询以命中主键索引 | `pnpm check` |
