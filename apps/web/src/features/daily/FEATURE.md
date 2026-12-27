---
feature_id: daily-loop
name: 日常任务与睡前结算（Web）
status: active
last_reviewed: 2026-12-27
---

# 日常任务与睡前结算（Web）

此目录是日常功能的浏览器入口；领域规则与 API 归属记录在 `apps/api/src/modules/daily/FEATURE.md`。

## 实现流程图

```mermaid
flowchart LR
    Today["TodayScreen"] --> State["/api/days/state"]
    Today --> Daily["DailySection 清单"]
    Daily --> Complete["/api/daily-tasks/:id/complete"]
    Daily --> Sleep["SleepPanel"]
    Today --> Recap["当日主线和支线完成情况"]
    Recap --> Sleep
    Sleep --> Extend["延迟 / 请假 / 病假"]
    Sleep --> Close["确认睡觉 · 日结"]
    Close --> Review["复盘当日"]
    Daily --> Undo["5 分钟内撤销"]
    Daily --> Manager["日常模板管理"]
    State --> Mood["心情 chip"]
    State --> Tick["refreshAt 定时读取状态"]
    Tick --> State
    Today --> Refresh["静默刷新任务与日结状态"]
```

## 核心规则

1. Today 先读取逻辑日状态，再读取任务列表；跨午夜时仍展示未结算的前一天。
2. 日常勾选以服务端结果为准，前端不乐观写入。完成后静默刷新并保留滚动位置。遇到过期或已结算冲突时重新读取日状态，再展示服务端提示。
3. 日结面板展示日常完成数、未完成日常、心情代价和主线与支线的完成情况。当仍有任务在专注时，提示结算会暂停计时。
4. 手动延迟每次 30 分钟，最晚 02:00。请假或病假必须写原因。按 `refreshAt` 刷新，跨午夜的手动结算在撤销窗口结束后才显示新一天。
5. 结算后当天只读，5 分钟内可撤销。撤销后仍暂停的普通任务可以手动继续。模板管理和睡前面板使用对话框语义、初始焦点和 Tab 焦点循环。
6. 所有日常操作的中文错误信息直接来自 API，不静默替换。
7. 模板修改后同步当天未完成实例；停用的模板不再出现在“管理”默认操作中。

## 代码地图

- `DailySection.tsx`：日常清单、进度、心情 chip、睡前入口、已结算横幅。
- `SleepPanel.tsx`：睡前回顾、延迟、请假/病假、确认睡觉。
- `DailyTemplateManager.tsx`、`components/DailyTemplateForm.tsx`、`components/DailyTemplateList.tsx`：日常模板管理弹窗、模板表单与列表子组件。
- `use-dialog-focus.ts`：透传 `apps/web/src/components/use-dialog-focus.ts`。
- `api.ts`：日结与模板请求、响应校验。
- `daily-presentation.ts`：属性、时间和进度文案。
- `apps/web/src/features/tasks/TodayScreen.tsx`：挂载日常区并协调日结状态刷新。

## 主要测试

- `DailySection.test.tsx`：清单渲染、勾选回调、已结算锁定与撤销。
- `SleepPanel.test.tsx`：回顾数字、漏做代价、确认睡觉、延迟与请假表单。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-12-06 | 新增 Today 日常清单、睡前面板与模板管理 | `pnpm check` |
| 2026-12-23 | 睡前回顾展示主线和支线进度，结算后可继续填写复盘 | `pnpm check` |
| 2026-12-23 | 午夜结算保留撤销入口，旧页面勾选冲突时刷新逻辑日 | `pnpm check` |
| 2026-12-27 | 拆分日常模板管理表单与列表子组件并复用公共 ModalDialog | `pnpm check` |
