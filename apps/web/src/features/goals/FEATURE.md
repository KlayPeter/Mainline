---
feature_id: chapters-and-goals
name: 多领域章节与目标
status: active
last_reviewed: 2026-12-29
---

# 多领域章节与目标（Web）

- `GoalsScreen.tsx`、`components/GoalEditorDialog.tsx`、`components/ChapterRail.tsx`、`components/GoalMilestoneCard.tsx`、`components/domains.ts`：人生地图页面壳、章节筛选栏、目标进度卡片与新建/编辑/归档弹窗。
- `goals-design.css`：城市地图页头、宽屏章节导航与响应式目标清单。`apps/web/src/styles/waterfront-progress.css` 提供目标页签与进度条，`waterfront-screens.css` 提供纸面与弹窗样式。
- `api.ts`：本地章节目标 API 边界。
- `apps/web/src/features/avatar/assets/skyline.webp`：人生地图横幅使用的原创漫画列车街景，以本地 WebP 加载。

## 页面规则

- 地图概览显示真实章节数和进行中的目标数。进度卡显示目标值、当前进度、状态和已关联任务数。
- 只有进行中的目标可以编辑进度。失去焦点时提交有效变更，使用 API 返回的该目标更新视图。
- 创建表单提供键盘焦点管理和保存反馈。保存失败时保留表单内容。
- 编辑沿用已有目标资料，支持清除期限与调整目标数值。存在历史进度的目标保留原衡量方式。
- 「当前目标」和「归档」分开展示。用户明确确认归档或恢复后才保存；目标关联历史仍可查看。
- 宽屏左侧列出符合筛选条件的章节，右侧展示当前选择的章节及目标。小屏使用原生章节选择框，切换章节不改动已保存的数据。

```mermaid
flowchart LR
    Banner["漫画街景与章节汇总"] --> Scope
    Scope["当前目标或归档页签"] --> Chapter["选择章节"]
    Chapter --> Current["当前章节的目标清单"]
    Current --> Editor["纸面弹窗编辑资料或确认归档"]
    Editor --> API["目标 PATCH API"]
    API --> Current
    API --> Archive["归档"]
    Archive --> Restore["确认恢复"]
    Restore --> API
```

## 主要测试

- `GoalsScreen.test.tsx`：章节导航与归档筛选、空值不会重置进度、超过目标值时标记达成，以及编辑预填与确认归档恢复。

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 接入目标页、章节创建与用户手动进度 | `pnpm check` |
| 2026-12-23 | 改版人生地图与进度展示，采用馆藏风景插画，支持表单键盘操作 | `pnpm check` |
| 2026-12-23 | 人生地图采用和角色关联的原创都市街区插画 | `pnpm check` |
| 2026-12-23 | 目标编辑与可恢复归档，保留历史进度和任务关联 | `pnpm check` |
| 2026-12-23 | 改为章节导航与目标清单并排，触屏使用原生章节选择 | `pnpm check` |
| 2026-12-27 | 将人生地图拆分为章节栏、目标卡片与编辑弹窗子组件 | `pnpm check` |
| 2026-12-29 | 共用漫画街景，取消鼠标视差 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 统一章节选择、目标进度、空状态和编辑确认弹窗 | `pnpm check`、浏览器桌面及窄屏回归 |
