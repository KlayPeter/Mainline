---
feature_id: chapters-and-goals
name: 多领域章节与目标
status: active
last_reviewed: 2026-08-14
---

# 多领域章节与目标（Web）

- `GoalsScreen.tsx`：人生地图、章节与目标创建、用户手动进度。
- `goals-design.css`：地图概览、章节和响应式里程碑卡片。
- `api.ts`：本地章节目标 API 边界。
- `assets/weber-wooded-landscape-1854.webp`：Paul Weber, *Wooded Landscape with Lake and Mountains (from the Cropsey Album)*, 1854。大都会艺术博物馆馆藏编号 1970.9.15，公共领域。图片来自馆方 Open Access，压缩为本地 WebP。 [馆藏页面](https://www.metmuseum.org/art/collection/search/13170)

## 页面规则

- 地图概览显示真实章节数和进行中的目标数。进度卡显示目标值、当前进度、状态和已关联任务数。
- 只有进行中的目标可以编辑进度。失去焦点时提交有效变更，使用 API 返回的该目标更新视图。
- 创建表单提供键盘焦点管理和保存反馈。保存失败时保留表单内容。

## 主要测试

- `GoalsScreen.test.tsx`：清空输入不会重置进度，超过目标值的真实进度已保存并标记达成。

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 接入目标页、章节创建与用户手动进度 | `pnpm check` |
| 2026-12-23 | 改版人生地图与进度展示，采用馆藏风景插画，支持表单键盘操作 | `pnpm check` |
