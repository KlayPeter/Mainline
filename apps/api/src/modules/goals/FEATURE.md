---
feature_id: chapters-and-goals
name: 多领域章节与目标
status: active
last_reviewed: 2026-12-29
---

# 多领域章节与目标

保存用户自己的长期章节与可量化目标；它们与每日主线不同，可并行存在于多个领域。

## 实现流程图

```mermaid
flowchart LR
    Map["人生地图 · 城市分镜"] --> Chapter["选择章节和目标"] --> User
    User["编辑或归档目标"] --> GoalApi["PATCH /goals/:id 或 /goals/:id/archive"]
    GoalApi --> Store["保留目标 ID、关联任务与累计进度"]
    Progress["更新目标进度"] --> Day["当前逻辑日"]
    Day --> History["同一事务记录进度变更"]
    History --> Weekly["周复盘"]
```

## 核心规则

1. 领域固定为职业、学习、创作、健康、生活，用户可在每个领域建立多个章节。
2. 目标归属于一个章节；用户更新进度，达到目标值时才自动标记为已达成。
3. 章节与目标均为本机 SQLite 事实；AI 后续只能提供规划建议，不能自行创建。
4. 任务可由用户关联到进行中的目标；目标页显示关联任务数作为执行证据，但目标数值仍只由用户依据成果更新。
5. 已归档目标保留原状态、累计进度和任务关联。恢复后沿用归档前状态；归档期间不能新增任务关联、编辑目标或更新进度。
6. 编辑目标值时根据当前进度重新判断进行中或已达成，暂停和放弃状态照旧。目标有进度记录后锁定衡量方式，确保历史数字可比较。
7. 实际进度变化与 `goal_progress_events` 同事务写入，逻辑日来自 `DailyService`。编辑目标值、归档和进度未变化的请求不写入历史。

## 代码地图

- `apps/web/src/features/goals/GoalsScreen.tsx`：地图横幅复用 `avatar/assets/skyline.webp`，章节选择和进度展示使用 `apps/web/src/styles/waterfront-progress.css`，编辑及归档使用共用纸面弹窗。

- `repository.ts`：章节、目标读写与层级映射。
- `service.ts`：日期、归属与用户进度规则。
- `routes.ts`：`/chapters`、目标创建与进度，`PATCH /goals/:id` 编辑、`PATCH /goals/:id/archive` 归档和恢复。
- `routes.test.ts`：章节与目标达成、归档恢复以及任务关联保留。
- `apps/api/src/modules/tasks/service.ts`：保存或修改任务时校验目标归属。
- `apps/web/src/features/tasks/TaskComposer.tsx`：任务录入时选择可关联的进行中目标。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 建立章节、目标、用户手动进度与 SQLite 迁移 | `pnpm check` |
| 2026-08-14 | 增加用户选择的任务关联与关联任务数展示，不自动改变目标进度 | `pnpm check` |
| 2026-12-23 | 目标编辑、归档恢复及跨周进度历史 | `pnpm check` |
| 2026-12-29 | 同步目标页漫画横幅展示 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 目标列表和确认弹窗共用漫画样式，进度及归档流程不变 | `pnpm check`、浏览器桌面及窄屏回归 |
