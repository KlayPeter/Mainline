---
feature_id: reviews-and-memory
name: 本地复盘与长期记忆
status: active
last_reviewed: 2026-12-23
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
    Recent --> Suggestion["过去一天留下的下一步"]
    Suggestion --> Task["确认后打开今天的任务草稿"]
```

默认读取最近 30 条复盘。`GET /reviews?date=YYYY-MM-DD` 可读取指定日期的记录，供编辑前安全回填。此前留存的下一步可在后来打开的逻辑日作为任务草稿，用户仍需确认并提交表单。

## 代码地图

- `repository.ts`：SQLite 每日复盘读取和幂等保存。
- `service.ts`：日期与文本归一化。
- `routes.ts`：`/reviews` 本地 API。
- `routes.test.ts`：复盘创建、更新、回看及按日查询测试。
- `apps/web/src/features/reviews/ReviewPanel.tsx`：按逻辑日期读取、回填和保存。
- `apps/web/src/features/reviews/NextStepFromReview.tsx`：根据早于当前逻辑日的最新有效记录展示下一步。
