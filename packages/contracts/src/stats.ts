import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { DateOnlySchema, TaskTitleSchema } from "./common.js";
import { GoalProgressInputSchema, GoalSchema } from "./goals.js";
import { TaskSchema, TaskStatusSchema } from "./tasks.js";

export const TechniqueStatsSchema = Type.Object(
  {
    total: Type.Integer({ minimum: 0 }),
    knowledge: Type.Integer({ minimum: 0 }),
    sport: Type.Integer({ minimum: 0 }),
    other: Type.Integer({ minimum: 0 }),
  },
  { additionalProperties: false },
);

export const StatsSnapshotSchema = Type.Object(
  {
    mood: Type.Integer({ minimum: 0, maximum: 100 }),
    health: Type.Integer({ minimum: 0 }),
    technique: TechniqueStatsSchema,
    knowledge: Type.Integer({ minimum: 0 }),
    experience: Type.Integer({ minimum: 0 }),
    points: Type.Integer({ minimum: 0 }),
    level: Type.Optional(Type.Integer({ minimum: 1 })),
    currentLevelExp: Type.Optional(Type.Integer({ minimum: 0 })),
    nextLevelExp: Type.Optional(Type.Integer({ minimum: 1 })),
  },
  { additionalProperties: false },
);

export const WeeklyReviewSchema = Type.Object(
  {
    weekStart: DateOnlySchema,
    weekEnd: DateOnlySchema,
    completedMainTasks: Type.Integer({ minimum: 0 }),
    mainTasks: Type.Array(
      Type.Object(
        {
          id: TaskSchema.properties.id,
          title: TaskTitleSchema,
          scheduledDate: DateOnlySchema,
          status: TaskStatusSchema,
          completedAt: TaskSchema.properties.completedAt,
          completedDate: Type.Union([DateOnlySchema, Type.Null()]),
        },
        { additionalProperties: false },
      ),
    ),
    goalProgress: Type.Array(
      Type.Object(
        {
          goalId: GoalSchema.properties.id,
          title: GoalSchema.properties.title,
          metric: GoalSchema.properties.metric,
          startValue: GoalProgressInputSchema.properties.currentValue,
          endValue: GoalProgressInputSchema.properties.currentValue,
          delta: Type.Integer({ minimum: -1_000_000, maximum: 1_000_000 }),
        },
        { additionalProperties: false },
      ),
    ),
  },
  { additionalProperties: false },
);

export type StatsSnapshot = Static<typeof StatsSnapshotSchema>;
export type WeeklyReview = Static<typeof WeeklyReviewSchema>;

export function isStatsSnapshot(value: unknown): value is StatsSnapshot {
  return Value.Check(StatsSnapshotSchema, value);
}

export function isWeeklyReview(value: unknown): value is WeeklyReview {
  return Value.Check(WeeklyReviewSchema, value);
}
