---
feature_id: reviews-and-memory
name: 本地复盘与长期记忆
status: active
last_reviewed: 2026-12-23
---

# 本地复盘与长期记忆（Web）

- `ReviewPanel.tsx`：从“我的”页及睡前结算后打开每日复盘并回看用户保留的记忆。“我的”入口采用本地服务当前逻辑日，睡前入口采用结算日期。编辑前按日期加载旧记录并回填。读取失败时可重试。
- `NextStepFromReview.tsx`：读取最近一个早于当前逻辑日的非空下一步。未安排时显示在 Today，点击后带上来源日期打开可编辑任务草稿。
- `api.ts`：本地 `/reviews` API 客户端，支持按日期查询和提交下一步任务。
- `ReviewPanel.test.tsx`：按逻辑日回填、加载失败保护、下一步来源日期及已安排后隐藏。
- `apps/web/src/features/tasks/TodayScreen.test.tsx`：取消草稿、修改任务标题后确认保存及同一页面隐藏已安排项。

```mermaid
flowchart LR
    Today["Today"] --> Review["最新的历史复盘下一步"]
    Review -->|"未安排"| Draft["预填可编辑任务草稿"]
    Draft -->|"确认保存"| Api["提交来源日期与任务表单"]
    Api -->|"保存成功"| Hide["更新任务并隐藏已安排提醒"]
    Api -->|"已在其他标签页安排"| Show["保留草稿并提示已安排，同步隐藏提醒"]
    Draft -->|"取消"| Close["关闭草稿"]
```

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 接入“我的”页每日复盘和长期记忆回看 | `pnpm check` |
| 2026-12-23 | 防止重开复盘时覆盖旧内容，支持将上次复盘的下一步带入新的任务 | `pnpm check` |
| 2026-12-23 | 按来源复盘日期确认安排一次，同一页面和刷新后隐藏已安排下一步 | `pnpm check` |
