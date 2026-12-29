---
feature_id: task-management
name: Today 与任务管理
status: active
last_reviewed: 2026-12-29
---

# Today 与任务管理（Web）

此目录是任务功能的浏览器入口；功能规则与 API 归属共同记录在 `apps/api/src/modules/tasks/FEATURE.md`。

## 实现流程图

```mermaid
flowchart LR
    Today["TodayScreen"] --> Client["任务 API Client"]
    Composer["TaskComposer"] --> Client
    Result["成果 / 未完成结算"] --> Client
    Progress["成长档案 · 漫画页签"] --> Client
    Client --> Api["本地 /api/tasks"]
    Api --> Refresh["刷新 Today 事实列表"]
    Refresh --> Avatar["当前逻辑日角色姿态"]
    Today --> Cover["漫画分镜与主线专注操作"]
    Cover --> Tools["更多操作 · 编辑、删除、未完成结算"]
    Today --> Close["日常结算"]
    Close --> Review["当天复盘"]
    Review --> Next["下一逻辑日的行动提醒"]
    Next -->|"手动确认安排"| Composer
    Composer -->|"有复盘来源且确认保存"| PlanReview["复盘下一步任务 API"]
    PlanReview --> Refresh
    Today --> Carry["昨天或往日未完成清单"]
    Carry -->|"单条接续或改期"| Api
    Carry -->|"多项时确认全部接到今天"| Api
    Progress --> Wardrobe["角色 · 美漫换装与自定义图片"]
    Progress --> Weekly["周复盘 · 本周与每日"]
    Progress --> Archive["存档 · 备份与凭据"]
```

## 核心规则

1. 用户操作发送到 API 后才刷新任务事实；React 状态只承载加载、表单和临时交互状态。
2. “记录”顶栏按钮打开任务录入，不产生一个空白独立页面。
3. 同日主线冲突要保留服务端原始中文提示，不能在前端静默替换为其他分类。
4. 中文表单控制项必须有可见标签，提交过程不得重复提交。
5. 完成、领取奖励、确认未完成和兑现承诺都必须有显式操作；关闭面板不形成任何任务事实。
6. 今日主线优先展示未结算的主线任务；同日已结算的主线在其他安排中保留。只有支线时标题为「支线任务」，混有其他类别时显示「其他安排」。添加支线打开草稿。
7. 当前逻辑日结算后，用户可以直接从“今天”填写当天复盘。新的一天可把上次复盘的下一步带入可编辑表单，取消关闭草稿。确认保存后，同一来源只会创建一次任务，Today 隐藏已安排提醒。
8. 当前逻辑日未结算时，主线场景下方展示全部早于今天的未结算普通任务（跨多日不再漏掉）。每条任务标注原日期与状态，支持单条「接到今天 / 改到明天 / 未完成结算（走承诺规则）」，仅在有多项时显示底部「全部接到今天」快捷入口，并在主线冲突时提示降为支线。
9. 创建任务时无法选择已归档目标。编辑已经关联该目标的任务时，原选项保留并标注已归档。

## 代码地图

- `apps/web/src/components/ModalDialog.tsx`、`FeedbackBanner.tsx`、`use-dialog-focus.ts`：跨功能通用弹窗壳、反馈条与键盘焦点管理。
- `TodayScreen.tsx`、`hooks/use-today-screen.ts`、`components/TaskCard.tsx`、`components/FocusDuration.tsx`、`components/DateSwitcher.tsx`：Today 页面壳、状态与动作 Hook、任务卡片、实时专注计时与日期切换。
- `TaskComposer.tsx`、`components/TaskCommitmentFields.tsx`：任务创建/编辑弹窗与奖惩承诺字段子组件。
- `api.ts`、`api/tasks-api.ts`、`api/progress-api.ts`、`api/evidence-api.ts`、`api/http.ts`：按领域拆分的任务、进度与凭据 API 客户端。
- `TaskCarryoverPanel.tsx`、`task-carryover.css`：往日任务预览、逐条操作与批量接续。宽屏多项分两列，单项和窄屏用单列。
- `today-design.css`：配合 `art/*.webp` 显示街景、按笔、信封与球鞋分镜，宽屏将主线操作排在人物右边，窄屏先展示当前角色和日期，再展示任务操作。接续、日常、支线和复盘与成长档案及各页弹窗共用 `styles/waterfront-screens.css` 的纸面样式。
- `ProgressScreen.tsx`、`progress-design.css`：角色与成长档案分镜、待领取奖励、待兑现承诺与 `stats-ledger` 的属性状态卡；属性事实仍归该功能。
- `TaskComposer.tsx`：创建和编辑面板；有来源复盘日期的草稿用复盘下一步任务 API 保存。
- 创建和编辑面板支持 Esc 关闭，并将焦点还给打开面板的按钮。
- `ResultComposer.tsx`、`IncompleteComposer.tsx`：成果提交和主动未完成结算面板。
- `ProgressScreen.tsx`：经验、待领取奖励与待兑现承诺。
- `ProgressScreen.tsx` 同时挂载 `reviews-and-memory` 的复盘入口；复盘事实仍归属该功能。
- `ProgressScreen.tsx` 挂载 `apps/web/src/features/weekly-review/WeeklyReviewPanel.tsx`。周复盘展示本周主线与目标的净进度。
- `ProgressScreen.tsx` 同时挂载 `daily-reminders` 的提醒入口；提醒设置事实仍归属该功能。
- `ProgressScreen.tsx` 同时挂载 `initial-onboarding` 的个人资料摘要；资料事实仍归属该功能。
- `ProgressScreen.tsx` 的“存档”页签挂载 `apps/web/src/features/backup/BackupPanel.tsx` 的备份导出和导入恢复，数据规则由 `apps/api/src/platform/database/FEATURE.md` 记录。
- `TodayScreen.tsx`、`ProgressScreen.tsx` 挂载 `pixel-avatar`。角色姿态读取当前逻辑日的任务与结算状态。
- `api.ts`：任务请求与响应校验。
- `task-presentation.ts`：任务枚举对应的中文呈现。
- `ProgressScreen.test.tsx`：角色、周复盘与存档之间的键盘切换及入口验证。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 完成 Today、任务录入与普通完成体验 | `pnpm check` |
| 2026-08-14 | 接入成果确认、奖励领取、承诺结算与个人进度 | `pnpm check` |
| 2026-08-14 | 在“我的”页挂载本机每日提醒入口 | `pnpm check` |
| 2026-08-14 | 在“我的”页挂载当前人生状态摘要与编辑入口 | `pnpm check` |
| 2026-12-06 | Today 挂载日常清单与睡前面板；“我的”挂载属性状态卡 | `pnpm check` |
| 2026-12-23 | 展示当前行动的角色姿态，避免已完成主线挡住当天的新主线 | `pnpm check` |
| 2026-12-23 | 更新行动日志和成长档案布局，支持结算后直接复盘和次日复盘转任务 | `pnpm check` |
| 2026-12-23 | 当前逻辑日的一键接续入口显示昨天未结算的普通任务，并提示主线冲突处理 | `pnpm check` |
| 2026-12-23 | “我的”接入周复盘 | `pnpm check` |
| 2026-12-23 | 将成长档案整理为角色、周复盘和存档页签，支持方向键、Home 和 End 导航 | `pnpm check` |
| 2026-12-23 | 重做“今天”首屏，合并当前角色场景与主线操作，接续和日常置于下方 | `pnpm check`、Playwright |
| 2026-12-27 | 解耦 TodayScreen、TaskComposer 与任务 API 客户端，抽离公共 ModalDialog / FeedbackBanner 原语 | `pnpm check` |
| 2026-12-27 | 升级往日未完成结转面板：支持跨多日展示原日期、单条接续/改到明天/未完成结算 | `pnpm check` |
| 2026-12-29 | 按屏宽编排漫画任务页并折叠次要任务操作 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 接续区与其他分镜统一，单项隐藏重复的批量按钮 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 统一今天和成长档案的清单与表单，宽屏并排展示奖励与资料 | `pnpm check`、浏览器桌面及窄屏回归 |
