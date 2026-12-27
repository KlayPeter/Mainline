# SOP.md — Mainline 标准作业程序

> 本文档定义 Mainline 开发、重构、排障、数据迁移与提交的标准流程。使用 RFC 2119 关键词：`MUST`（必须）、`SHOULD`（应当）、`MUST NOT`（禁止）。总纲规范见 [AGENTS.md](./AGENTS.md)。

---

## SOP-1：新功能开发流程（Feature Delivery）

### Phase 1｜探索与对齐（Explore & Clarify）
1. `MUST` 先查阅 [docs/features/README.md](./docs/features/README.md)，定位所有受影响的 `FEATURE.md` 并完整阅读。
2. `MUST` 若文档与代码不一致，以代码和测试为现状事实，并记录待同步的文档修正项。
3. `MUST` 列出本次改动的核心假设、影响文件与验证标准；如需求存在多种产品理解或需引入新依赖，`MUST` 先向用户确认。
4. `MUST NOT` 在探索阶段修改任何生产代码。

### Phase 2｜契约与数据先行（Contract & Schema First）
1. `MUST` 先在 `packages/contracts/src/` 定义或更新 TypeBox Schema、DTO 类型和类型守卫，保持 `@mainline/contracts` 统一导出兼容。
2. 若涉及新表或字段变更，`MUST` 执行 **SOP-4（数据库迁移与备份兼容）**。

### Phase 3｜后端分层实现（Backend TDD）
1. `SHOULD` 按 `routes -> service -> domain/rules -> repository` 分层编写，先补测试再补实现或同批次编写测试：
   - 纯状态机、校验和计算逻辑放进 `domain.ts` / `rules.ts`（无 DB 依赖，易单测）；
   - SQL 读写与行映射收口在 `repository.ts`；
   - 事务与跨模块编排放进 `service.ts`；
   - Fastify `routes.ts` 仅保留 Schema 声明与 `DomainError` 映射。
2. `MUST` 对新增或修改的接口编写 Fastify `app.inject()` 集成测试，覆盖正常流、边界输入（422）与状态冲突（409）。

### Phase 4｜前端组件化实现（Frontend Composition）
1. `MUST` 将 API 请求封装在 `features/<feature>/api.ts`，将状态与副作用抽离到 `hooks/use-*.ts`，保持 `<Feature>Screen.tsx` 专注布局编排。
2. `SHOULD` 复用 `apps/web/src/components/` 下的通用基础组件（如弹窗、提示条、空状态），避免重复编写焦点管理与 Esc 关闭逻辑。
3. `MUST` 为新增交互编写 Testing Library 测试，覆盖真实用户操作路径和错误反馈，不伪造未持久化成功态。

### Phase 5｜文档同步与门禁（Sync & Gate）
1. 新增功能 `MUST` 从 [docs/features/FEATURE_TEMPLATE.md](./docs/features/FEATURE_TEMPLATE.md) 复制建立主 Owner `FEATURE.md`，并登记到 [docs/features/README.md](./docs/features/README.md)。
2. 流程、状态、接口或文件位置变动 `MUST` 同步更新对应 `FEATURE.md` 的核心规则、内联 Mermaid 和代码地图。
3. 执行 **SOP-5（提交前质量门禁）**。

---

## SOP-2：模块化重构流程（Modular Refactoring）

> 适用场景：拆分 >350 行的超大文件、抽取通用组件/Hook、拆分巨型 Service/Repository/Contracts。激活 `.agents/skills/mainline-modular-refactor/SKILL.md` 与 `karpathy-guidelines`。

1. **锁定基线**：重构前 `MUST` 先运行 `pnpm check`，确认当前所有测试通过且工作区干净。
2. **结构与行为分离**：
   - `SHOULD` 先做“纯结构拆分”（保持对外导出、API 行为和测试 100% 不变），提交一个独立的 `refactor:` commit；
   - 再在清晰结构上叠加新功能或行为变更，提交独立的 `feat:` / `fix:` commit。
3. **按职责拆解，而非机械切行**：
   - 后端拆分优先分离「纯领域规则」「持久化查询/映射」「独立子用例服务」「多资源路由文件」；
   - 前端拆分优先分离「页面数据 Hook」「独立卡片/表单子组件」「跨模块通用弹窗/状态原语」「按 feature 归属的样式」。
4. **清理孤立代码**：`MUST` 移除本次拆分产生的未使用导入、空文件与旧路径引用，并同步更新 `FEATURE.md` 代码地图。
5. **零回归验证**：每个拆分切片完成后 `MUST` 立刻跑目标测试 + `pnpm check`。

---

## SOP-3：Bug 修复流程（Bugfix & Regression）

1. **先复现**：`MUST` 先写一个能稳定复现该 Bug 的自动化测试，确认它在修复前失败。
2. **定位根因**：`MUST` 追踪真实调用链找到根因，避免在表层打补丁掩盖状态不一致。
3. **最小修改**：遵循 `karpathy-guidelines`，只修改解决问题必需的最小范围，不夹带无关格式化或重构。
4. **验证回归**：运行复现测试确认变绿，随后执行全量 `pnpm check` 与 `git diff --check`。

---

## SOP-4：数据库迁移与本地备份兼容（Schema & Backup SOP）

> 任何 SQLite 表结构变动都会影响导出/导入备份，漏改备份会导致旧存档无法恢复或新数据丢失。

1. `MUST` 在 `apps/api/src/platform/database/migrations/` 中新增按时间顺序编号的幂等迁移，**绝不修改已发布的历史迁移**。
2. `MUST` 同步检查并更新：
   - `apps/api/src/platform/backup/local-backup-service.ts`（导出数据字段）；
   - `apps/api/src/platform/backup/restore-data.ts`（导入校验、向后兼容旧版备份默认值与表替换顺序）；
   - `packages/contracts/src/` 中 `BackupDocumentSchema` 与 `BackupPreviewSchema`。
3. `MUST` 更新或新增 `apps/api/src/modules/system/backup.test.ts` 与 `local-database.test.ts`，验证：
   - 全新库迁移成功；
   - 新数据导出后再恢复完全一致；
   - **旧版本备份文件（不含新表/新字段）仍能安全预览并恢复**。

---

## SOP-5：提交前质量门禁（Pre-Commit Gate）

完成每个独立节点并执行 `git commit` 前，`MUST` 逐项核对：

- [ ] `pnpm check` 全部通过（`@mainline/contracts`、`@mainline/api`、`@mainline/web` 的 `typecheck`、`test`、`build` 全绿）。
- [ ] 若修改了前端重要布局/交互，已完成本地启动冒烟或界面核对。
- [ ] `git diff --check` 无尾随空格或冲突标记。
- [ ] `git status` 检查无 `.env`、`data/*.sqlite`、临时调试文件或误删文件。
- [ ] 所有新增/改动的源文件路径、接口、配置与测试已在受影响的 `FEATURE.md` 中真实对应。
- [ ] Commit 信息遵循 Conventional Commits（如 `feat(tasks): ...`、`refactor(web): ...`、`fix(daily): ...`、`docs(agents): ...`），一次提交对应一个完整可回滚节点。
