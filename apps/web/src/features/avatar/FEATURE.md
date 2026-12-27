---
feature_id: pixel-avatar
name: 3D 都市角色与换装
status: active
last_reviewed: 2026-12-27
---

# 3D 都市角色与换装

“今天”显示随行动变化的风格化 3D 都市角色立绘，“我的”在滨海露台场景中展示同一角色并提供两套穿搭切换。角色素材保留原有眼镜、褐色微卷发与双套穿搭设定，由旧像素风升级为平滑高光 3D 渲染透明立绘。

## 实现流程图

```mermaid
flowchart LR
    Profile["本机资料"] --> Outfit["黑色夹克 / 橙色卫衣"]
    Wardrobe["我的 · 换装"] --> Save["PATCH /api/onboarding/avatar-outfit"]
    Save --> Profile
    Outfit --> Avatar["风格化 3D 角色立绘"]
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
4. 任务完成仍由任务域授予经验，角色姿态用于展示。当前姿态只加载一张高分辨率透明 3D PNG（`image-rendering: auto`），悬浮呼吸与完成动效遵循系统的减弱动态效果偏好。
5. “我的 → 角色”在滨海黄昏露台 3D 档案内展示角色立绘、成长属性、当前人生阶段和穿搭。选中穿搭同时用勾选图标和按钮状态表达。

## 代码地图

- `Avatar.tsx`、`avatar.css`：姿态映射、角色展示、3D 光影与换装。
- `apps/web/public/avatar/`：两套服装（`black` / `orange`）在四种姿态（`idle` / `focus` / `complete` / `rest`）下的 512×512 透明风格化 3D PNG。
- `apps/web/src/features/avatar/assets/`：3D 滨海都市高清场景素材。`waterfront-night.jpg` 用于今日深色夜景，`waterfront-day.jpg` 用于今日浅色日景，`waterfront-terrace.jpg` 用于角色露台档案，`waterfront-map.jpg` 用于人生地图。
- `apps/web/src/features/tasks/TodayScreen.tsx`、`ProgressScreen.tsx`：今天和我的角色入口。
- `apps/web/src/app/App.tsx`：共享角色姿态和资料中的当前穿搭。
- `apps/web/src/features/onboarding/OnboardingContext.tsx`、`api.ts`：读取并保存穿搭。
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
