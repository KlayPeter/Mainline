---
feature_id: local-runtime
name: 本地运行时
status: active
last_reviewed: 2026-12-27
---

# 本地运行时

为 Mainline 提供本地 Fastify API 的启动、健康检查和配置边界。

## 实现流程图

```mermaid
flowchart LR
    Web["Web/PWA"] --> Health["GET /health"]
    Health --> App["Fastify App"]
    App --> Result["类型化健康结果"]
    Web --> Preview["POST /system/backup/preview"]
    Preview --> Validation["隔离库校验与预览"]
    Web --> Confirm["确认后 POST /system/backup/restore"]
    Confirm --> Snapshot["先保存当前备份"]
    Snapshot --> Restore["替换本机存档"]
    Web --> Recovery["GET /system/backup/recovery/:filename"]
    Week["周复盘装配"] --> Day["当前逻辑日"]
    Day --> Stats["GET /stats/weekly-review"]
    Plan["POST /reviews/:date/next-step-task"] --> Review["ReviewService"]
    Review --> Task["在同一 SQLite 连接调用 TaskService"]
```

## 能力边界

### 目标

- 启动本地 Fastify 服务。
- 提供 TypeBox 定义的健康检查响应。
- 读取安全的本地服务端口配置。
- 提供不含用户内容的本地存储就绪状态。
- 提供用户主动下载的本机备份文件。
- 提供备份预览、明确确认后的恢复，以及本机安全副本下载。
- 装配本机每日提醒的 HTTP 模块，不承担提醒规则本身。
- 装配首次问卷与本机人生资料的 HTTP 模块，不替用户创建章节或目标。
- 将同一逻辑日边界提供给任务接续、目标进度和周复盘。

### 非目标

- 不创建业务数据表。
- 不调用 AI 服务。
- 不提供登录和账号能力。

## 核心规则

1. 路由只负责 HTTP 输入输出，业务逻辑将在后续领域服务中实现。
2. TypeBox 是运行时请求和响应边界。
3. API Key 只可由服务端环境读取，不返回给浏览器。

## 代码地图

### 主要实现

- `apps/api/src/app.ts`：Fastify 实例、路由注册与复盘下一步安排的任务服务装配。
- `apps/api/src/index.ts`：本地服务启动、`.env` 读取与 `SIGINT`/`SIGTERM` 优雅关闭。
- `apps/api/src/modules/system/routes.ts`：健康检查、存储状态、AI 连接状态（`GET /system/ai-status`，不含密钥）、备份下载、预览、恢复与安全副本下载的 HTTP 边界。
- `apps/api/src/modules/system/service.ts`：健康检查事实数据。
- `apps/api/src/modules/reminders/routes.ts`：由应用装配的每日提醒 HTTP 边界。
- `apps/api/src/modules/onboarding/routes.ts`：由应用装配的首次问卷 HTTP 边界。

### 主要测试

- `apps/api/src/app.test.ts`：健康检查、存储状态与本机备份响应。
- `apps/api/src/modules/system/backup.test.ts`：预览不写入、恢复前安全副本、图片与存档重开、恢复失败时保留当前数据。
- `apps/api/src/platform/database/local-database.test.ts`：本地存储迁移。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 完成本地健康检查与存储状态 | `pnpm check` |
| 2026-08-14 | 共享任务与目标 Repository 实例，供本地应用装配关联校验 | `pnpm check` |
| 2026-08-14 | 注入本机凭据目录，仅供任务惩罚图片读写 | `pnpm check` |
| 2026-08-14 | 增加用户主动下载的本机备份端点 | `pnpm check` |
| 2026-08-14 | 装配本机每日提醒 API 模块 | `pnpm check` |
| 2026-08-14 | 装配首次问卷与人生状态 API 模块 | `pnpm check` |
| 2026-12-23 | 增加本机备份预览、恢复与安全副本下载 | `pnpm check` |
| 2026-12-23 | 装配目标进度与周复盘的逻辑日读写 | `pnpm check` |
| 2026-12-23 | 装配共享 SQLite 连接的复盘下一步与任务创建 | `pnpm check` |
| 2026-12-27 | 新增只读 `GET /system/ai-status` 接口暴露 DeepSeek 配置与模型信息（不含密钥） | `pnpm check` |
| 2026-12-27 | 增加 `SIGINT`/`SIGTERM` 优雅停机与生产 `pnpm build && pnpm start` 产物运行支持 | `pnpm check` |
