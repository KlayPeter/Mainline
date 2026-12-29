---
feature_id: shared-contracts
name: 共享契约
status: active
last_reviewed: 2026-12-29
---

# 共享契约

为 Web 与 API 提供稳定的 TypeScript 类型和 TypeBox Schema，避免客户端自行猜测接口结构。

## 实现流程图

```mermaid
flowchart LR
    Contract["TypeBox Schema"] --> Api["Fastify 响应边界"]
    Contract --> Web["Web 类型消费"]
    Web --> Image["AvatarImageUpdateInput · JPEG 或 null"] --> Api
```

## 能力边界

### 目标

- 集中维护跨工作区 DTO 和状态枚举。
- 让 API 使用同一份 Schema 校验输出。
- 让 Web 使用静态类型读取 API 结果。

### 非目标

- 不承载领域服务。
- 不连接数据库。
- 不保存运行时状态。

## 核心规则

1. 跨 API 边界的对象先定义在本包，再由 API 和 Web 消费。
2. 修改 DTO 时必须同步修改所有消费者的功能文档和测试。
3. TypeBox Schema 是 API 运行时边界，静态类型由 Schema 推导。

## 代码地图

### 主要实现

- `packages/contracts/src/index.ts`：统一聚合导出入口，保持 `@mainline/contracts` 对外稳定。
- `packages/contracts/src/common.ts`：公共基础 Schema（日期/时间格式、`ApiProblemSchema`、`NoContentSchema`、`DailyAttributeSchema`、`TaskIdParamsSchema`）。
- `packages/contracts/src/system.ts`：健康检查、存储状态与 v1 本地备份/预览/恢复契约。
- `packages/contracts/src/tasks.ts`：任务、专注计时、成果结算、奖惩承诺、本机凭据、接续与进度快照契约。
- `packages/contracts/src/daily.ts`：日常模板与逻辑日状态/日结契约（含 `DayStateSchema.refreshAt`）。
- `packages/contracts/src/goals.ts`：多领域章节、目标编辑/归档与进度契约。
- `packages/contracts/src/stats.ts`：五维属性快照与周复盘契约。
- `packages/contracts/src/reviews.ts`：每日复盘与长期记忆契约（含下一步安排时间）。
- `packages/contracts/src/onboarding.ts`：首次问卷资料、换装和自定义图片契约。`avatarImage` 可选，旧资料兼容；更新输入 `image` 可为 null，JPEG Data URL 最多 350000 字符。
- `packages/contracts/src/reminders.ts`：本机每日提醒契约。
- `packages/contracts/src/ai-proposals.ts`：DeepSeek 任务规划与现实中断提案契约。

### 主要测试

- `packages/contracts/src/contracts.test.ts`：直接验证核心 TypeBox Schema 约束与类型守卫。
- 由 API 健康检查测试及各模块路由测试验证 Schema 与实际 HTTP 响应一致。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 完成健康检查与存储状态 TypeBox 契约 | `pnpm check` |
| 2026-08-14 | 完成任务 API TypeBox 契约 | `pnpm check` |
| 2026-08-14 | 扩展成果结算、奖励承诺与进度快照契约 | `pnpm check` |
| 2026-08-14 | 扩展多领域章节、目标与进度契约 | `pnpm check` |
| 2026-08-14 | 扩展每日复盘与长期记忆选择契约 | `pnpm check` |
| 2026-08-14 | 扩展任务 `goalId` 与目标关联任务数契约 | `pnpm check` |
| 2026-08-14 | 扩展本机惩罚凭据上传、列表与元数据契约 | `pnpm check` |
| 2026-08-14 | 扩展每日提醒读取与更新契约 | `pnpm check` |
| 2026-08-14 | 扩展首次问卷与用户人生状态资料契约 | `pnpm check` |
| 2026-08-14 | 扩展任务专注时间、暂停恢复与中断记录契约 | `pnpm check` |
| 2026-12-06 | 扩展任务 `kind`/日常快照、日常模板、日结状态与属性快照契约 | `pnpm check` |
| 2026-12-23 | 新增角色服装与换装请求契约，个人资料响应包含当前服装 | `pnpm check` |
| 2026-12-23 | 新增备份导入、预览计数与恢复结果契约 | `pnpm check` |
| 2026-12-23 | 新增任务接续响应契约，包含涉及任务与主线降为支线的结果 | `pnpm check` |
| 2026-12-23 | 新增周复盘契约，v1 备份可携带目标进度事件 | `pnpm check` |
| 2026-12-23 | 每日复盘响应支持下一步安排时间，兼容省略此字段的旧数据 | `pnpm check` |
| 2026-12-27 | 将单体契约按领域拆分为 10 个子模块并补充契约单元测试 | `pnpm check` |
| 2026-12-29 | 增加角色图片更新请求和可选响应字段 | `pnpm check`、本地浏览器回归 |
