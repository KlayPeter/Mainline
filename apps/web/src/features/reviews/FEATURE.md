---
feature_id: reviews-and-memory
name: 本地复盘与长期记忆
status: active
last_reviewed: 2026-12-23
---

# 本地复盘与长期记忆（Web）

- `ReviewPanel.tsx`：从“我的”页及睡前结算后打开每日复盘并回看用户保留的记忆。“我的”入口采用本地服务当前逻辑日，睡前入口采用结算日期。编辑前按日期加载旧记录并回填。读取失败时可重试。
- `NextStepFromReview.tsx`：把最近一个早于当前逻辑日的非空下一步显示在 Today。用户点击安排时把这一步填入任务草稿。
- `api.ts`：本地 `/reviews` API 客户端，编辑前支持按日期查询。
- `ReviewPanel.test.tsx`：按逻辑日回填、加载失败保护和下一步确认。

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 接入“我的”页每日复盘和长期记忆回看 | `pnpm check` |
| 2026-12-23 | 防止重开复盘时覆盖旧内容，支持将上次复盘的下一步带入新的任务 | `pnpm check` |
