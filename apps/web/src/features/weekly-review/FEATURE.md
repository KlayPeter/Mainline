---
feature_id: stats-ledger
name: 周复盘（Web）
status: active
last_reviewed: 2026-12-23
---

# 周复盘（Web）

“我的 → 周复盘”展示当前逻辑周的主线和目标净进度，并提供每日复盘入口。日期范围、完成数和进度变化以本地 API 返回为准。

## 实现流程图

```mermaid
flowchart LR
    Profile["我的 · 周复盘"] --> Panel["WeeklyReviewPanel"]
    Panel --> Client["GET /api/stats/weekly-review"]
    Client --> Facts["周日期、主线和目标进度"]
    Facts --> Panel
```

## 核心规则

- 标注周一至周日及主线的计划或完成日期。
- 目标进展展示变更前、变更后和带符号的净变化。没有真实变更记录时展示空状态。
- 首次读取显示状态。失败后保留重试按钮。

## 代码地图

- `WeeklyReviewPanel.tsx`、`weekly-review.css`：报告和响应式布局。
- `api.ts`：本地周复盘 API 读取和共享契约校验。
- `apps/web/src/features/tasks/ProgressScreen.tsx`：“我的”页复盘页签，切换至该页签时读取本周报告。

## 主要测试

- `WeeklyReviewPanel.test.tsx`：日期范围、主线、目标净进度、读取错误、重试及空报告。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-23 | 在“我的”展示当前逻辑周复盘 | `pnpm check` |
