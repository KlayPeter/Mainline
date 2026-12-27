import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { DateOnlySchema } from "./common.js";

export const LifeDomainSchema = Type.Union([
  Type.Literal("career"),
  Type.Literal("learning"),
  Type.Literal("creation"),
  Type.Literal("health"),
  Type.Literal("life"),
]);

export const ChapterStatusSchema = Type.Union([
  Type.Literal("active"),
  Type.Literal("completed"),
  Type.Literal("archived"),
]);

export const GoalStatusSchema = Type.Union([
  Type.Literal("active"),
  Type.Literal("achieved"),
  Type.Literal("paused"),
  Type.Literal("abandoned"),
]);

const ChapterTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
const ChapterDescriptionSchema = Type.String({ maxLength: 1000 });
const GoalTitleSchema = Type.String({ minLength: 1, maxLength: 120 });
const GoalDefinitionSchema = Type.String({ maxLength: 1000 });
const GoalMetricSchema = Type.String({ maxLength: 120 });

export const ChapterSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    domain: LifeDomainSchema,
    title: ChapterTitleSchema,
    description: ChapterDescriptionSchema,
    startedOn: DateOnlySchema,
    endsOn: Type.Union([DateOnlySchema, Type.Null()]),
    status: ChapterStatusSchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const GoalSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    chapterId: Type.String({ minLength: 1 }),
    title: GoalTitleSchema,
    definition: GoalDefinitionSchema,
    metric: GoalMetricSchema,
    targetValue: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
    currentValue: Type.Integer({ minimum: 0, maximum: 1_000_000 }),
    linkedTaskCount: Type.Integer({ minimum: 0 }),
    metricLocked: Type.Boolean(),
    targetDate: Type.Union([DateOnlySchema, Type.Null()]),
    status: GoalStatusSchema,
    archivedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const ChapterWithGoalsSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    domain: LifeDomainSchema,
    title: ChapterTitleSchema,
    description: ChapterDescriptionSchema,
    startedOn: DateOnlySchema,
    endsOn: Type.Union([DateOnlySchema, Type.Null()]),
    status: ChapterStatusSchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
    goals: Type.Array(GoalSchema),
  },
  { additionalProperties: false },
);

export const GoalMapResponseSchema = Type.Object(
  { chapters: Type.Array(ChapterWithGoalsSchema) },
  { additionalProperties: false },
);

export const ChapterCreateInputSchema = Type.Object(
  {
    domain: LifeDomainSchema,
    title: ChapterTitleSchema,
    description: ChapterDescriptionSchema,
    startedOn: DateOnlySchema,
    endsOn: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const GoalCreateInputSchema = Type.Object(
  {
    chapterId: Type.String({ minLength: 1, maxLength: 64 }),
    title: GoalTitleSchema,
    definition: GoalDefinitionSchema,
    metric: GoalMetricSchema,
    targetValue: Type.Integer({ minimum: 1, maximum: 1_000_000 }),
    targetDate: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const GoalProgressInputSchema = Type.Object(
  {
    currentValue: Type.Integer({ minimum: 0, maximum: 1_000_000 }),
  },
  { additionalProperties: false },
);

export const GoalEditInputSchema = Type.Object(
  {
    ...GoalCreateInputSchema.properties,
    targetDate: Type.Union([DateOnlySchema, Type.Null()]),
  },
  { additionalProperties: false },
);

export const GoalArchiveInputSchema = Type.Object(
  { archived: Type.Boolean() },
  { additionalProperties: false },
);

export type LifeDomain = Static<typeof LifeDomainSchema>;
export type ChapterStatus = Static<typeof ChapterStatusSchema>;
export type GoalStatus = Static<typeof GoalStatusSchema>;
export type Chapter = Static<typeof ChapterSchema>;
export type Goal = Static<typeof GoalSchema>;
export type ChapterWithGoals = Static<typeof ChapterWithGoalsSchema>;
export type GoalMapResponse = Static<typeof GoalMapResponseSchema>;
export type ChapterCreateInput = Static<typeof ChapterCreateInputSchema>;
export type GoalCreateInput = Static<typeof GoalCreateInputSchema>;
export type GoalProgressInput = Static<typeof GoalProgressInputSchema>;
export type GoalEditInput = Static<typeof GoalEditInputSchema>;
export type GoalArchiveInput = Static<typeof GoalArchiveInputSchema>;

export function isGoalMapResponse(value: unknown): value is GoalMapResponse {
  return Value.Check(GoalMapResponseSchema, value);
}

export function isChapter(value: unknown): value is Chapter {
  return Value.Check(ChapterSchema, value);
}

export function isGoal(value: unknown): value is Goal {
  return Value.Check(GoalSchema, value);
}
