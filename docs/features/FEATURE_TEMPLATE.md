---
feature_id: <kebab-case-feature-id>
name: <中文功能名称>
status: active
last_reviewed: YYYY-MM-DD
---

# <中文功能名称>

一句话描述该功能解决什么用户问题，以及它的核心职责边界。

## 实现流程图

```mermaid
flowchart LR
    User["用户操作"] --> Web["Web 页面 / 组件"]
    Web --> Api["Fastify 路由"]
    Api --> Service["领域服务"]
    Service --> Repo["SQLite Repository"]
    Repo --> Db[("SQLite")]
```

## 能力边界

### 目标

- 明确本功能必须交付的能力。

### 非目标

- 明确本功能刻意不做的内容，防止范围蔓延。

## 核心规则

1. 列出关键不变量、状态机约束与数据归属规则。
2. 列出边界错误与冲突处理规则。

## 代码地图

### 主要实现

- `packages/contracts/src/<domain>.ts`：请求/响应 TypeBox Schema 与类型。
- `apps/api/src/modules/<domain>/routes.ts`：HTTP 边界与错误映射。
- `apps/api/src/modules/<domain>/service.ts`：领域规则与事务编排。
- `apps/api/src/modules/<domain>/repository.ts`：SQLite 持久化。
- `apps/web/src/features/<feature>/...`：前端页面、组件、Hook 与 API 客户端。

### 主要测试

- `apps/api/src/modules/<domain>/routes.test.ts`：API 契约与核心规则回归测试。
- `apps/web/src/features/<feature>/<Feature>.test.tsx`：关键用户交互测试。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| YYYY-MM-DD | 初始化功能文档与基线实现 | `pnpm check` |
