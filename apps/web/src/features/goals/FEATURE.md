---
feature_id: chapters-and-goals
name: 多领域章节与目标
status: active
last_reviewed: 2026-08-14
---

# 多领域章节与目标（Web）

- `GoalsScreen.tsx`：人生地图、目标创建和编辑、用户手动进度、归档与恢复。
- `goals-design.css`：地图概览、章节和响应式里程碑卡片。
- `api.ts`：本地章节目标 API 边界。
- `apps/web/src/features/avatar/assets/district-at-dusk.webp`：Mainline 原创城市街区插画，以本地 WebP 加载。

## 页面规则

- 地图概览显示真实章节数和进行中的目标数。进度卡显示目标值、当前进度、状态和已关联任务数。
- 只有进行中的目标可以编辑进度。失去焦点时提交有效变更，使用 API 返回的该目标更新视图。
- 创建表单提供键盘焦点管理和保存反馈。保存失败时保留表单内容。
- 编辑沿用已有目标资料，支持清除期限与调整目标数值。存在历史进度的目标保留原衡量方式。
- 「当前目标」和「归档」分开展示。用户明确确认归档或恢复后才保存；目标关联历史仍可查看。

```mermaid
flowchart LR
    Current["当前目标"] --> Editor["编辑资料或确认归档"]
    Editor --> API["目标 PATCH API"]
    API --> Current
    API --> Archive["归档"]
    Archive --> Restore["确认恢复"]
    Restore --> API
```

## 主要测试

- `GoalsScreen.test.tsx`：空值不会重置进度，超过目标值时标记达成，以及编辑预填、明确确认归档与恢复。

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 接入目标页、章节创建与用户手动进度 | `pnpm check` |
| 2026-12-23 | 改版人生地图与进度展示，采用馆藏风景插画，支持表单键盘操作 | `pnpm check` |
| 2026-12-23 | 人生地图采用和角色关联的原创都市街区插画 | `pnpm check` |
| 2026-12-23 | 目标编辑与可恢复归档，保留历史进度和任务关联 | `pnpm check` |
