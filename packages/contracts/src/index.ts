/**
 * Shared API contracts for Mainline Web and API.
 * Domain schemas live in sibling modules and are re-exported here to preserve
 * a single stable `@mainline/contracts` entrypoint.
 */
export {
  ApiProblemSchema,
  ClockTimeSchema,
  DailyAttributeSchema,
  NoContentSchema,
  TaskIdParamsSchema,
  type ApiProblem,
  type DailyAttribute,
} from "./common.js";
export * from "./system.js";
export * from "./tasks.js";
export * from "./daily.js";
export * from "./goals.js";
export * from "./stats.js";
export * from "./reviews.js";
export * from "./onboarding.js";
export * from "./reminders.js";
export * from "./ai-proposals.js";
export * from "./shop.js";
