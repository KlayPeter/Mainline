---
feature_id: pixel-avatar
name: 美漫角色、换装与自定义图片
status: active
last_reviewed: 2026-12-29
---

# 美漫角色、换装与自定义图片

“今天”和“我的”使用同一份本机角色资料。默认人物随行动换姿态，也可以在“我的”上传静态图片。

## 实现流程图

```mermaid
flowchart LR
    Profile["本机资料"] --> Outfit["黑色夹克 / 橙色卫衣"]
    Wardrobe["我的 · 换装"] --> Save["PATCH /api/onboarding/avatar-outfit"]
    Save --> Profile
    Outfit --> Avatar["按需读取美漫立绘"]
    Pick["选择本地图片"] --> Preview["裁剪与可选网点滤镜"]
    Preview -->|保存| Patch["PATCH /api/onboarding/avatar-image"]
    Reset["确认恢复默认人物"] -->|null| Patch
    Patch --> Profile
    Profile -->|自定义图片| Cover["角色分镜和状态标签"]
    Avatar --> Cover
    Day["逻辑日状态"] --> Pose["待机 / 专注 / 完成 / 休息"]
    Tasks["逻辑日任务状态"] --> Pose
    Pose --> Avatar
    Complete["任务完成"] --> Experience["任务经验 · 成长存档"]
    Complete --> Tasks
    Close["睡前结算"] --> Day
    NewDay["下一逻辑日"] --> Day
```

## 核心规则

1. 穿搭保存到本机资料。首次进入默认为黑色夹克，服务端确认后更新两页展示。切换服装与问卷完成状态独立。
2. 当前逻辑日已结算时角色进入休息。未结算时，按进行中、暂停或中断、已完成、待机的顺序读取任务事实。重新打开应用时重新读取当前日状态。
3. 浏览其他日期时显示所选日期的日常进度，场景用 Game-Icons 日历纹章代替角色。应用壳在页面切换期间保留最近读取到的当前逻辑日角色姿态。
4. 默认人物只加载当前穿搭和姿态的一张 WebP。自定义图固定显示，状态标签照常变化。恢复默认需确认，保留上次穿搭。
5. 允许 10 MiB 以内的 JPEG、PNG 和 WebP。浏览器解码后可放大、拖动、用滑杆定位和切换印刷滤镜。滤镜不生成新姿态。只有确认保存后才向本地服务提交 512×512 JPEG，不提交源文件。备份含此裁剪图。

## 代码地图

- `Avatar.tsx`、`avatar.css`：姿态映射、角色展示、状态标签与换装。
- `PortraitEditor.tsx`、`portrait.ts`、`PortraitEditor.test.tsx`：按需加载的选择、取景、Canvas 色阶和网点效果、失败与取消测试。
- `apps/web/public/avatar/`：两套服装（`black` / `orange`）在四种姿态（`idle` / `focus` / `complete` / `rest`）下的 600×600 WebP。
- `apps/web/src/features/avatar/assets/`：`skyline.webp` 由桌面主线、历史日期和人生地图共用。
- `apps/web/src/features/tasks/TodayScreen.tsx`、`ProgressScreen.tsx`：今天和我的角色入口。
- `apps/web/src/app/App.tsx`：共享角色姿态和资料中的当前穿搭。
- `apps/web/src/features/onboarding/OnboardingContext.tsx`、`api.ts`：读取并保存穿搭与头像。
- `apps/api/src/modules/onboarding/FEATURE.md`：穿搭持久化边界。

## 主要测试

- `apps/web/src/features/tasks/TodayScreen.test.tsx`：专注、暂停、恢复、完成、历史日期、睡前和次日姿态。
- `apps/web/src/app/App.test.tsx`：选装、重进页面后读取已保存的穿搭。
- `apps/api/src/modules/onboarding/routes.test.ts`：校验穿搭输入，保持问卷状态。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-23 | 角色随任务状态变化，「我的」可切换两套服装 | `pnpm check` |
| 2026-12-23 | 增大角色立绘，加入当前人生阶段和明确的穿搭选中状态 | `pnpm check` |
| 2026-12-23 | 将立绘、经验、属性与穿搭并入都市角色场景 | `pnpm check` |
| 2026-12-27 | 将像素角色全面升级为风格化 3D 透明立绘（8 张双服装四姿态），并替换为 4 套 GTA VI 滨海都市 3D 场景原画 | `pnpm check` |
| 2026-12-29 | 替换角色资源，增加自定义静态图和恢复默认入口 | `pnpm check`、本地浏览器回归 |
