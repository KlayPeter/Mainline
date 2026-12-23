---
feature_id: stats-ledger
name: 属性快照（Web）
status: active
last_reviewed: 2026-12-06
---

# 属性快照（Web）

在“我的 → 角色”的角色档案内展示心情、健康、技术、知识、经验与积分。展示层只读取快照。

## 实现流程图

```mermaid
flowchart LR
    My["ProgressScreen"] --> Panel["StatsPanel"]
    Panel --> Client["/api/stats"]
    Client --> Api["StatsService"]
    Api --> Ledger[("stat_ledger + tasks")]
    Panel --> Cards["心情 / 健康 / 知识 / 经验 / 积分 / 技术"]
```

## 核心规则

1. 只读展示 API 返回的快照；不在浏览器累加或推断属性。
2. 心情同时显示数值和五档文案（很糟/低落/平稳/不错/很好），不只依赖颜色。
3. 技术显示总数与知识型/运动型/其他三段；三项都为 0 时给出空状态说明。
4. 加载失败保留重试入口；展示层不修改账本。

## 代码地图

- `StatsPanel.tsx`：状态卡、心情条、技术分类与重试。
- `api.ts`：`/api/stats` 请求与契约校验。
- `presentation.ts`：心情分档与色调。
- `apps/web/src/features/tasks/ProgressScreen.tsx`：“我的”页挂载入口。
- `apps/web/src/features/tasks/progress-design.css`：角色档案内的经验与属性布局。

## 主要测试

- `StatsPanel.test.tsx`：五属性、积分与技术分类渲染。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-06 | 新增“我的”页属性状态卡 | `pnpm check` |
| 2026-12-23 | 成长属性与角色档案并列展示，单独突出累计经验 | `pnpm check` |
