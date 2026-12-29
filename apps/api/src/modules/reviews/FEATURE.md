---
feature_id: reviews-and-memory
name: 本地复盘与长期记忆
status: active
last_reviewed: 2026-12-29
---

# 本地复盘与长期记忆

按日期保存用户的进展、阻碍和下一步。`keepAsMemory` 是用户明确选择，记录不会自动进入 AI 上下文。

## 使用流程

```mermaid
flowchart LR
    Profile["我的 · 复盘"] --> Date["读取当前逻辑日"]
    Close["Today · 睡前结算"] --> Date
    Date --> Exact["按日读取已有复盘"]
    Exact --> Form["回填并编辑"]
    Form --> Save["保存当天记录"]
    Save --> Recent["读取最近复盘"]
    Recent --> Suggestion["今天页展示最近一次历史复盘的下一步"]
    Suggestion --> Draft["打开可编辑任务草稿"]
    Draft -->|"确认保存"| Plan["POST /reviews/:date/next-step-task"]
    Plan --> Tx["同一事务内建任务并标记此复盘已安排"]
    Tx --> Out["刷新任务并隐藏已安排的下一步"]
    Draft -->|"取消"| Exit["关闭草稿"]
```

默认读取最近 30 条复盘。`GET /reviews?date=YYYY-MM-DD` 可读取指定日期的记录，供编辑前安全回填。最近一次历史复盘的非空下一步可在后来打开的逻辑日作为任务草稿。

任务表单可以编辑。确认后以复盘日期关联本次安排，任务创建和 `nextStepPlannedAt` 写入一起提交。并发提交只有一个成功，重复提交返回 409，任务校验失败的草稿可修正重试。修改复盘或任务仍保留已安排标记。旧记录的标记默认为空。

## 代码地图

- `repository.ts`：SQLite 每日复盘读取、幂等保存，以及下一步安排事务。
- `service.ts`：日期与文本归一化。
- `routes.ts`：`/reviews` 本地 API。
- `routes.test.ts`：复盘创建、更新、查询、安排失败重试和并发建任务测试。
- `apps/web/src/features/reviews/ReviewPanel.tsx`：按逻辑日期读取、回填和保存。
- `apps/web/src/features/reviews/NextStepFromReview.tsx`：在今天页的复盘横条展示早于当前逻辑日的最新有效下一步。
