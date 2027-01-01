---
feature_id: task-management
name: Today 与任务管理
status: active
last_reviewed: 2027-01-01
---

# Today 与任务管理

让用户手动把事情安排到具体一天，并在 Today 中认领、结算和保存真实任务结果。

## 实现流程图

```mermaid
flowchart LR
    User["用户录入任务"] --> Web["Today / 任务录入面板"]
    Web --> Api["Fastify /tasks"]
    Api --> Service["TaskService"]
    Service --> Goals["GoalRepository 校验关联"]
    Service --> Repository["TaskRepository"]
    Repository --> SQLite[("SQLite tasks")]
    User --> Evidence["本机凭据图片"]
    Evidence --> EvidenceApi["Fastify /evidence"]
    EvidenceApi --> EvidenceStore["LocalEvidenceStore"]
    EvidenceStore --> EvidenceFiles[("data/evidence")]
    SQLite --> Today["按日期返回 Today"]
    Today --> Panels["漫画主线分镜与其他安排"]
    Panels -->|查看奖励与承诺| Dossier["我的 · 成长档案"]
    User --> Carry["预览往日任务，逐条或批量确认接续"]
    Carry --> Rollover["GET / POST /tasks/carryover"]
    Rollover --> Day["DailyService 当前逻辑日"]
    Day --> Service
    Day --> CloseFocus["日结暂停当日普通专注"]
    CloseFocus --> Repository
    Service --> Move["事务内改期，保留任务记录"]
    Move --> SQLite
```

## 能力边界

### 目标

- 保存和读取用户手动创建的日程任务。
- 保证同一天最多一个有效主线任务。
- 支持未形成结果任务的编辑、认领和删除，以及普通任务完成。
- 支持成果提交、自评确认、经验累计、奖励领取和未完成承诺兑现。
- 给移动端提供可读、低密度的 Today 任务面板。
- 用户可以把昨天未结算的普通任务一键接到当前逻辑日。

### 非目标

- 不自动安排任务或自行改写用户计划。
- 不自动判断成果质量、调用支付或强制执行现实惩罚。
- 不把任务自动转移到其他日期。
- 不把凭据图片发送给 AI、上传云端或存入 SQLite 二进制列。

## 核心规则

1. `main` 任务在同一 `scheduledDate` 只能存在一条尚未结算的记录，包括计划中、专注中、暂停、中断与待结算状态。
2. `direct` 任务可直接完成；`result_report` 任务必须先提交成果与自评，再由用户确认完成。
3. `incomplete` 只能由用户主动结算；有预设承诺时才生成 24 小时内待兑现记录，绝不自动滚期或自动处罚。
4. 完成、领取奖励和兑现承诺都是不可由普通编辑接口篡改的事实操作。
5. 所有数据库访问收口在 Repository；路由只负责 TypeBox HTTP 边界与错误映射。
6. 任务可由用户选择关联一个进行中且未归档的目标；关联只是执行归属，不会自动增加目标进度。已有目标关联继续保留，目标归档后不影响任务改期或编辑。
7. 仅待兑现的惩罚可以由用户选择留存 JPEG、PNG 或 WebP 凭据；图片先写入本机文件，再记录 SQLite 元数据，用户仍可跳过凭据直接兑现。
8. 用户开始专注后，系统保存开始时间、累计专注秒数和当前计时起点；暂停、中断、成果提交、完成或未完成结算都会停止当前计时，刷新页面不会丢失已投入时间。日结暂停当日正在计时的普通任务，手动结算计到提交时刻，自动结算计到原定截止时间。撤销日结或次日接续后，暂停的任务可由用户恢复，休息期间不累计专注时长。
9. 中断必须由用户填写原因并显式记录；它不会自动改期、缩小范围或把 AI 建议变成事实。
10. `kind='daily'` 的任务实例归 `daily-loop` 所有；普通任务的完成与未完成接口拒绝日常实例，避免绕过睡前结算和属性入账。
11. 接续的目标必须仍是当前未结算的逻辑日。API 扫描所有早于当前逻辑日（`scheduled_date < date`）且尚未结算的普通任务，支持批量接续到今天、按 `taskIds` 单条接续，或通过 `targetDate` 改期到未来日期，并保留原任务 ID、专注计时、中断记录、已提交成果与目标关联。目标日已有主线或一次接续多条历史主线时，最多保留最新一条为主线，其余转为支线并在预览与结果中说明。已结算任务和日常实例留在原日，重复接续不会生成副本。

## 代码地图

### 主要实现

- `apps/api/src/modules/tasks/routes.ts`、`routes/task-routes.ts`、`routes/outcome-routes.ts`、`routes/evidence-routes.ts`：TypeBox HTTP 边界拆分（任务核心与接续、成果与奖惩进度、本机凭据）。
- `apps/api/src/modules/tasks/domain/task-rules.ts`：纯领域校验、专注计时与自评经验计算规则。
- `apps/api/src/modules/tasks/service.ts`、`services/task-outcome-service.ts`、`services/task-carryover-service.ts`：任务生命周期、成果奖惩结算与跨日接续服务。
- `apps/api/src/modules/tasks/repository.ts`、`repositories/task-mapper.ts`、`repositories/task-outcome-repository.ts`、`repositories/daily-task-repository.ts`：任务 SQL 读写、专注事件、成果进度与日常实例仓储。
- `apps/api/src/modules/daily/FEATURE.md`：日常模板、逻辑日与睡前结算的领域规则。
- `apps/api/src/modules/tasks/evidence-repository.ts`、`evidence-service.ts`：惩罚凭据元数据、任务状态校验和文件读取。
- `apps/api/src/platform/evidence/local-evidence-store.ts`：本机图片目录、固定扩展名读写和路径边界。
- `apps/api/src/platform/evidence/image-signature.ts`：上传与备份恢复共用 JPEG、PNG、WebP 文件识别。
- `apps/api/src/platform/database/migrations.ts`：任务表、唯一主线约束与结果/承诺字段迁移。
- `apps/web/src/features/tasks/TodayScreen.tsx`、`TaskCarryoverPanel.tsx`：Today 页面（`today-design.css`、`task-carryover.css`、`art/*.webp`）、`components/TaskCard.tsx` 次要操作折叠、`hooks/use-today-screen.ts` 任务分组、任务接续、结果确认、奖励与惩罚操作。
- `apps/web/src/features/tasks/TaskInterruptionComposer.tsx`：不依赖 AI 的用户中断记录面板。
- `apps/web/src/features/tasks/TaskComposer.tsx`：任务录入、完成方式与承诺快照表单。
- `apps/web/src/features/goals/api.ts`：任务录入时读取可选的进行中目标。
- `apps/web/src/features/tasks/ResultComposer.tsx`、`IncompleteComposer.tsx`：成果提交与主动未完成结算。
- `apps/web/src/features/tasks/ProgressScreen.tsx`、`progress-design.css`：成长档案中的经验、待领取奖励和待兑现承诺。
- `apps/web/src/features/tasks/ProgressScreen.tsx`：经验、待领取奖励、待兑现承诺与本机备份入口。
- `apps/web/src/features/tasks/PenaltyEvidenceComposer.tsx`：可选的本机凭据选择与兑现面板。
- `apps/web/src/features/tasks/api.ts`：浏览器任务 API 客户端。
- `packages/contracts/src/index.ts`：任务 DTO 与 TypeBox Schema。

### 主要测试

- `apps/api/src/modules/tasks/domain/task-rules.test.ts`：任务纯领域规则单元测试。
- `apps/api/src/modules/tasks/routes.test.ts`：CRUD、主线冲突、专注暂停恢复、中断事件、成果结算、奖励承诺、本机凭据读写与跨逻辑日接续。
- `apps/api/src/modules/tasks/day-close-focus.test.ts`：主动及超时日结暂停普通专注，撤销、接续与恢复的计时核对。
- `apps/web/src/features/tasks/TodayScreen.test.tsx`、`outcomes.test.tsx`、`TaskComposer.test.tsx`、`TaskInterruptionComposer.test.tsx`、`PenaltyEvidenceComposer.test.tsx`：Today、专注中断、成果、目标关联和凭据交互反馈。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 完成任务 API、主线约束与生命周期基础 | `pnpm check` |
| 2026-08-14 | 接入任务结果、经验、奖励领取与本地承诺兑现 | `pnpm check` |
| 2026-08-14 | 支持用户将任务关联到进行中的目标，并允许在任务形成事实前取消关联 | `pnpm check` |
| 2026-08-14 | 支持本机惩罚凭据留存、回看与跳过凭据的手动兑现 | `pnpm check` |
| 2026-08-14 | 在“我的”页提供用户主动下载的本机备份入口 | `pnpm check` |
| 2026-08-14 | 支持任务专注计时、暂停、恢复与用户记录中断，时间和事件均在本机保存 | `pnpm check` |
| 2026-12-06 | 任务增加 `kind`/`templateId` 与日常快照字段；普通接口拒绝日常实例 | `pnpm check` |
| 2026-12-23 | 支持在当前逻辑日预览并批量接续前一日未结算的普通任务 | `pnpm check` |
| 2026-12-23 | 日结暂停当日普通任务专注并保留可接续的累计时长 | `pnpm check` |
| 2026-12-27 | 将任务后端按 domain / services / repositories / routes 分层拆分，保持契约与行为不变 | `pnpm check` |
| 2026-12-27 | 升级跨多日任务结转，支持扫描全部历史未完成普通任务、单条接续与改期到未来日期 | `pnpm check` |
| 2026-12-29 | 主线漫画布局与支线录入复用原任务接口 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 今天页有多项时显示批量接续，单项沿用指定任务 ID 的接口 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 成长档案与任务弹窗统一使用漫画版式，任务接口不变 | `pnpm check`、浏览器桌面及窄屏回归 |
| 2027-01-01 | 为不可变本机凭据文件接口增加 `Cache-Control: private, max-age=31536000, immutable`，补充按日批量读取已生成日常模板 ID 方法；成长档案凭据列表改为进入「存档」页签后再按需请求，且 `FocusDuration` 在浏览器切后台时暂停每秒计时 | `pnpm check` |
