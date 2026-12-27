---
feature_id: stats-ledger
name: 属性账本与快照
status: active
last_reviewed: 2026-12-27
---

# 属性账本、快照与周复盘

用追加式账本记录心情、健康、技术、知识、经验和积分，展示当前状态而不覆盖历史。
周复盘从任务和目标进度事件读取本周事实。

## 实现流程图

```mermaid
flowchart LR
    Source["日常完成 / 日结 / 补结算 / 商店"] --> Ledger[("stat_ledger")]
    Ledger --> Sum["按 stat 求和"]
    Tasks[("tasks.experience_granted")] --> Sum
    Sum --> Snapshot["GET /stats"]
    Snapshot --> Panel["我的 · 状态卡"]
    Day["当前逻辑日"] --> Week["周一至周日"]
    Tasks --> Report["GET /stats/weekly-review"]
    Week --> Report
    Goals["目标进度变更"] --> Events["goal_progress_events"]
    Events --> Report
    Report --> WeeklyPanel["我的 · 周复盘"]
```

## 能力边界

### 目标

- 所有属性变化都追加记录，不直接覆盖。
- 提供心情、健康、技术（知识型/运动型/其他）、知识、经验与积分快照。
- 心情按 60 基准值加总后夹在 0–100；其他属性只增不减。
- 经验同时包含任务已结算经验和新账本经验，并按确定性阶梯公式计算当前等级与升级进度（`level` / `currentLevelExp` / `nextLevelExp`）。
- 展示本周安排或实际完成的主线，以及有进度记录的目标净变化。

### 非目标

- 不做属性衰减、抽卡或装备系统。
- 不把属性变化反向写回任务事实。
- 不允许 Web 直接修改账本。

## 核心规则

1. `stat_ledger` 以 `(source_type, source_id, stat)` 唯一，重复结算不会重复入账。
2. 心情 = `clamp(60 + SUM(mood), 0, 100)`；健康、知识、技术、经验、积分展示非负值。
3. 技术拆为 `technique_knowledge`、`technique_sport`、`technique_other` 三个计数，快照返回总数与三段。
4. 经验 = 已完成任务 `experience_granted` 之和 + 账本 `experience` 之和。
5. 撤销日结时删除 `source_type='day_close'` 的账本行；已完成日常的 `daily_task` 行保留。
6. 多日未打开时补结算的负向心情可以用 `backfill_cap` 正数行封顶，仍保持账本可追溯。
7. 周范围使用服务端当前逻辑日定位。主线按安排日期和实际完成日期查询，满足任一条件即可进入本周清单，完成数量只统计实际在本周完成的主线。日期按服务端本地日历计算。
8. 目标进度只统计本周新增的进度事件。第一条事件的改前值是起点，最后一条事件的改后值是终点。旧存档已有进度不补写事件，归档目标的已记录进度继续参与周复盘。

## 代码地图

### 主要实现

- `apps/api/src/modules/stats/domain/level-rules.ts`：确定性经验等级计算规则。
- `apps/api/src/modules/stats/repository.ts`：账本写入、按属性求和、快照（含等级进度）、来源删除和周复盘查询。
- `apps/api/src/modules/stats/service.ts`：只读快照、逻辑周范围和完成数。
- `apps/api/src/modules/stats/routes.ts`：`GET /stats`、`GET /stats/weekly-review`。
- `apps/api/src/modules/goals/repository.ts`：目标进度变更与事件事务写入。
- `apps/api/src/modules/daily/service.ts`：日常完成与日结写入账本。
- `apps/web/src/features/stats/StatsPanel.tsx`：状态卡。
- `apps/web/src/features/stats/presentation.ts`：心情分档文案。
- `apps/web/src/features/weekly-review/FEATURE.md`：周复盘页面说明。

### 主要测试

- `apps/api/src/modules/daily/routes.test.ts`：完成、日结、撤销与补结算后的账本结果。
- `apps/web/src/features/stats/StatsPanel.test.tsx`：五属性与积分展示。
- `apps/api/src/modules/stats/routes.test.ts`：周日到周一的边界、主线筛选、历史进度基线和备份恢复。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-06 | 建立追加式属性账本、快照接口与“我的”状态卡 | `pnpm check` |
| 2026-12-23 | 增加主线与目标进展的本地周复盘 | `pnpm check` |
| 2026-12-27 | 增加基于总经验的确定性等级与升级进度条展示，并与积分兑换架联动刷新 | `pnpm check` |
