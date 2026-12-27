# AGENTS.md

> Mainline 仓库 AI 协作总纲（Machine-facing README）。详细执行步骤见 [SOP.md](./SOP.md)，产品需求基线见 [docs/README.md](./docs/README.md)，功能能力索引见 [docs/features/README.md](./docs/features/README.md)。

## 1. 项目概览与技术栈

Mainline 是一个**本地优先（Local-first）的人生任务与自我管理系统**，无账号、无云同步，SQLite 是唯一业务事实来源。

- **Monorepo**：pnpm workspaces + Turborepo，固定三个工作区：
  - `packages/contracts`：TypeBox 运行时 Schema、DTO 类型与类型守卫（前后端共享唯一契约）。
  - `apps/api`：Node.js 22+ / Fastify 5 / TypeScript / 内置 `node:sqlite` 本地服务（默认端口 `4174`）。
  - `apps/web`：React 19 / Vite 8 / TypeScript / Phosphor Icons / PWA（默认端口 `5173`，`/api` 代理至 `4174`）。
- **外部 AI**：仅由 `apps/api` 读取根目录 `.env` 中的 `DEEPSEEK_API_KEY` 调用 DeepSeek，密钥绝不暴露给浏览器；AI 建议必须经用户显式确认才能改变正式数据。

## 2. 常用命令（Quick Commands）

```bash
# 全量门禁：类型检查 + 单元测试 + 生产构建（提交前必跑）
pnpm check

# 分别执行
pnpm typecheck
pnpm test
pnpm build

# 启动本地开发（Web: http://127.0.0.1:5173, API: http://127.0.0.1:4174）
pnpm dev

# 单工作区测试（调试阶段加速）
pnpm --filter @mainline/api test
pnpm --filter @mainline/web test

# 提交前格式与空白检查
git diff --check
```

> 若本地 `pnpm` 版本低于 `packageManager` 声明且暂未升级，可临时设置 `COREPACK_ENABLE_STRICT=0`（PowerShell: `$env:COREPACK_ENABLE_STRICT="0"`）。

## 3. 操作红线（Operational Boundaries）

### ALWAYS（必须始终做到）
- **先想后写**：动手前明确假设、边界和验证标准；存在多种理解或更简方案时先摆到台面上沟通。
- **最小修改（Surgical Changes）**：每行 diff 都应直接追溯到当前需求；只清理自己造成的孤立导入/代码，不顺手“美化”无关代码。
- **分层解耦**：
  - 路由处理器只做 TypeBox 边界校验与错误映射，**禁止堆业务逻辑或写 SQL**。
  - SQL、外部 AI 请求与本地文件读写必须收口在 Repository / Platform Adapter。
  - 前端业务事实来自 API；React Context/State 只存会话、表单和临时交互态，不伪造未持久化事实。
- **模块化体量控制**：单文件软上限 **~250 行**，超过 **350 行** 时按职责拆分为 Hook / 组件 / 领域规则 / 子服务，禁止继续向巨型文件堆叠代码。
- **同步 `FEATURE.md`**：修改任何功能前先查 [docs/features/README.md](./docs/features/README.md)，阅读受影响的 `FEATURE.md`；代码与 `FEATURE.md`（含内联 Mermaid 流程图）必须在**同一提交**内同步更新。
- **先测后交、节点必提交**：每次完成一个独立节点，必须跑通与改动相称的测试（及 `pnpm check`、`git diff --check`），再执行有意义的 Conventional Commit。

### ASK FIRST（先确认再动）
- 引入新的 npm 依赖（优先使用 Node 标准库与现有依赖）。
- 修改对外 HTTP 契约破坏性字段、删除既有数据库列，或重构超出当前任务范围的跨模块结构。
- 涉及用户产品语义取舍（如默认惩罚规则、积分换算比例、AI 自动化程度）。

### NEVER（绝对禁止）
- 提交 `.env`、API Key、本地 `data/*.sqlite` 或个人凭据图片。
- 让 AI 在未经用户显式确认的情况下自动创建、修改、改期或删除任务、目标、奖惩或长期记忆。
- 让定时任务或后台轮询静默修改用户计划。
- 额外生成独立 `.mmd` 或 PNG 流程图替代 `FEATURE.md` 内的内联 Mermaid，或在业务目录下新建分散的 `AGENTS.md`。

## 4. 目录与架构地图

```text
packages/contracts/src/     # 共享契约（按领域拆分子模块，由 index.ts 统一导出）
apps/api/src/
  ├── app.ts                # Fastify 应用装配与依赖注入
  ├── modules/<domain>/     # routes / service / domain(rules) / repository / errors / FEATURE.md
  └── platform/             # database(migrations) / ai / backup / evidence
apps/web/src/
  ├── app/                  # 应用外壳、顶层导航与全局路由状态
  ├── components/           # 跨功能通用基础组件（Dialog、Banner、EmptyState 等）
  ├── features/<feature>/   # <Feature>Screen / components / hooks / api / presentation / FEATURE.md
  └── styles/               # 设计 Token 与基础样式（功能样式随 feature 存放）
docs/
  ├── README.md             # 产品权威文档索引（PRD / MVP / 交互 / 技术设计）
  └── features/             # README.md（代码路径→功能文档映射）与 FEATURE_TEMPLATE.md
.agents/skills/             # 仓库级按需加载 Agent Skills
```

## 5. 仓库已安装 Skills（按需激活）

开始特定领域工作前，优先读取对应 `.agents/skills/<name>/SKILL.md`：

| Skill | 路径 | 适用场景 |
| --- | --- | --- |
| `karpathy-guidelines` | `.agents/skills/karpathy-guidelines/SKILL.md` | 编码纪律：先思考、简洁优先、最小修改（Surgical Changes）、目标驱动验证 |
| `mainline-modular-refactor` | `.agents/skills/mainline-modular-refactor/SKILL.md` | Mainline 模块拆分、文件体量控制、前后端解耦与 `FEATURE.md` 同步 |
| `vercel-react-best-practices` | `.agents/skills/vercel-react-best-practices/SKILL.md` | React 性能、避免请求瀑布、重渲染控制与包体优化 |
| `vercel-composition-patterns` | `.agents/skills/vercel-composition-patterns/SKILL.md` | React 19 组件组合模式、消除 boolean props 爆炸、状态解耦 |
| `fastify-best-practices` | `.agents/skills/fastify-best-practices/SKILL.md` | Fastify 5 插件封装、路由、Schema、错误处理与 `app.inject` 测试 |
| `node` | `.agents/skills/node/SKILL.md` | Node.js 22+ TypeScript、异步健壮性、优雅退出与测试稳定性 |
| `typescript-magician` | `.agents/skills/typescript-magician/SKILL.md` | 严格类型设计、泛型推断、消除 `any` 与类型守卫 |

## 6. 工作流入口

- 新功能开发、模块化重构、Bug 修复、数据库迁移与提交门禁的逐步执行规范，统一遵循 **[SOP.md](./SOP.md)**。
- 代码索引若配置了 CodeGraph，修改前先执行探索与影响面分析；若当前环境未挂载 CodeGraph，则以 `docs/features/README.md` 与对应 `FEATURE.md` 为起点定位调用链。
