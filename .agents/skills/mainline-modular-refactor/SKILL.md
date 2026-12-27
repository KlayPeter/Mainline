---
name: mainline-modular-refactor
description: >-
  Guides modular file organization, component decoupling, and TypeScript backend/frontend refactoring in the Mainline monorepo. Use when splitting oversized files, introducing new domain modules, extracting React hooks/components, or restructuring Fastify services, SQLite repositories, and TypeBox contracts.
---

# Mainline Modular Architecture & Refactoring Skill

Use this skill whenever restructuring files, decoupling oversized modules, or designing new features across `packages/contracts`, `apps/api`, and `apps/web`.

## Core Size & Cohesion Guidelines

- **Soft ceiling:** ~250 lines per `.ts` / `.tsx` source file.
- **Review trigger:** Any source file exceeding 350 lines should be decomposed by **responsibility** (never split mechanically by arbitrary line counts).
- **Single source of truth:** Business facts live in SQLite behind `apps/api`; React state holds only view, form, and transient UI state.
- **Preserve public boundaries:** When splitting large files, keep `@mainline/contracts` exports and HTTP contracts backward-compatible unless an explicit contract change is part of the task.

## Workspace Layering Rules

### 1. `packages/contracts/src/`
Split schemas and types by domain rather than appending to a monolithic `index.ts`:
- `common.ts` — shared primitives (`ApiProblemSchema`, date patterns, IDs, pagination/error helpers)
- `<domain>.ts` — cohesive schemas + `Static<>` types + type guards per domain (`tasks.ts`, `daily.ts`, `goals.ts`, `stats.ts`, `reviews.ts`, `ai-proposals.ts`, `onboarding.ts`, `reminders.ts`, `system.ts`, `shop.ts`, etc.)
- `index.ts` — clean re-export entry point only.

### 2. `apps/api/src/modules/<domain>/`
Maintain strict unidirectional dependencies: `routes -> service -> domain / repository`:
- `routes.ts` (or `routes/*.ts` for multi-resource modules): Fastify plugin registration, TypeBox request/response schemas, HTTP status & error mapping. **No SQL, no business calculations.**
- `domain.ts` / `rules.ts`: pure business rules, state transition validators, and calculations (testable without SQLite or HTTP).
- `service.ts` (or focused use-case services like `carryover-service.ts`, `outcome-service.ts`): transaction orchestration and cross-repository coordination.
- `repository.ts` (and `mapper.ts` when row mapping is verbose): parameterized `node:sqlite` queries and DB row <-> DTO mapping only.
- `errors.ts`: domain error class with stable error codes and HTTP status codes.
- `FEATURE.md`: synchronized capability card.

### 3. `apps/web/src/`
Avoid god screens and copy-pasted dialogs:
- `components/` (shared UI primitives): reusable `ModalDialog` (focus trap + Esc + backdrop), `StatusFeedback`, `EmptyState`, `ConfirmAction`.
- `features/<feature>/`:
  - `api.ts` — focused API client for this feature only (do not mix unrelated endpoints).
  - `hooks/use-*.ts` — data fetching, AbortController cleanup, polling/timers, and mutation handlers.
  - `components/*.tsx` — small, focused presentational and modal/form components (e.g., `TaskCard.tsx`, `FocusDuration.tsx`, `DateSwitcher.tsx`).
  - `<Feature>Screen.tsx` — thin layout composition shell wiring hooks to components (target <200 lines).
  - `presentation.ts` — pure label/formatting helpers.
- `styles/` — keep design tokens (`tokens.css`) and base reset (`base.css`) separate from feature stylesheets; never dump feature-specific styles into `global.css` or `quiet.css`.

## Safe Refactoring Checklist

1. **Baseline green first:** Run tests before moving or splitting code.
2. **Separate structure from behavior:** Land structural splits with unchanged tests passing before layering new behavior, or keep each commit scoped to one cohesive slice.
3. **Avoid prop drilling & boolean prop explosion:** Prefer explicit component variants, composition (`children`), and feature-scoped hooks (see `vercel-composition-patterns`).
4. **Update `FEATURE.md` & `docs/features/README.md`:** Whenever file paths, APIs, or flows change, update the code map and Mermaid diagram in the same commit.
5. **Verify:** Run `pnpm check` and `git diff --check` before committing.
