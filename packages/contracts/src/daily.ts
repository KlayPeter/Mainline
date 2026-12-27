import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import {
  ClockTimeSchema,
  DailyAttributeSchema,
  DateOnlySchema,
  TaskTitleSchema,
} from "./common.js";

export const DailyTaskTemplateSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
    title: TaskTitleSchema,
    details: Type.String({ maxLength: 1000 }),
    windowStart: Type.Union([ClockTimeSchema, Type.Null()]),
    windowEnd: Type.Union([ClockTimeSchema, Type.Null()]),
    targetMinutes: Type.Union([Type.Integer({ minimum: 1, maximum: 600 }), Type.Null()]),
    required: Type.Boolean(),
    attribute: DailyAttributeSchema,
    attributeAmount: Type.Integer({ minimum: 0, maximum: 20 }),
    instantReward: Type.String({ maxLength: 120 }),
    active: Type.Boolean(),
    startsOn: DateOnlySchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const DailyTaskTemplateCreateInputSchema = Type.Object(
  {
    title: TaskTitleSchema,
    details: Type.Optional(Type.String({ maxLength: 1000 })),
    windowStart: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    windowEnd: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    targetMinutes: Type.Optional(Type.Union([Type.Integer({ minimum: 1, maximum: 600 }), Type.Null()])),
    required: Type.Optional(Type.Boolean()),
    attribute: Type.Optional(DailyAttributeSchema),
    attributeAmount: Type.Optional(Type.Integer({ minimum: 0, maximum: 20 })),
    instantReward: Type.Optional(Type.String({ maxLength: 120 })),
  },
  { additionalProperties: false },
);

export const DailyTaskTemplateUpdateInputSchema = Type.Object(
  {
    title: Type.Optional(TaskTitleSchema),
    details: Type.Optional(Type.String({ maxLength: 1000 })),
    windowStart: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    windowEnd: Type.Optional(Type.Union([ClockTimeSchema, Type.Null()])),
    targetMinutes: Type.Optional(Type.Union([Type.Integer({ minimum: 1, maximum: 600 }), Type.Null()])),
    required: Type.Optional(Type.Boolean()),
    attribute: Type.Optional(DailyAttributeSchema),
    attributeAmount: Type.Optional(Type.Integer({ minimum: 0, maximum: 20 })),
    instantReward: Type.Optional(Type.String({ maxLength: 120 })),
    active: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false, minProperties: 1 },
);

export const DailyTaskTemplateListResponseSchema = Type.Object(
  { templates: Type.Array(DailyTaskTemplateSchema) },
  { additionalProperties: false },
);

export const DayModeSchema = Type.Union([
  Type.Literal("sleep"),
  Type.Literal("auto"),
  Type.Literal("leave"),
  Type.Literal("sick_leave"),
]);

export const DayStateSchema = Type.Object(
  {
    date: DateOnlySchema,
    closed: Type.Boolean(),
    closeDueAt: Type.String({ minLength: 1 }),
    refreshAt: Type.Optional(Type.String({ minLength: 1 })),
    extensionCount: Type.Integer({ minimum: 0 }),
    mode: Type.Union([DayModeSchema, Type.Null()]),
    leaveReason: Type.Union([Type.String({ maxLength: 200 }), Type.Null()]),
    requiredTotal: Type.Integer({ minimum: 0 }),
    requiredCompleted: Type.Integer({ minimum: 0 }),
    dailyTotal: Type.Integer({ minimum: 0 }),
    dailyCompleted: Type.Integer({ minimum: 0 }),
    canUndo: Type.Boolean(),
    mood: Type.Integer({ minimum: 0, maximum: 100 }),
    leaveDaysUsed: Type.Integer({ minimum: 0 }),
    leaveDaysLimit: Type.Integer({ minimum: 1 }),
  },
  { additionalProperties: false },
);

export const DayCloseInputSchema = Type.Object(
  {
    mode: Type.Union([Type.Literal("sleep"), Type.Literal("leave"), Type.Literal("sick_leave")]),
    reason: Type.Optional(Type.String({ maxLength: 200 })),
  },
  { additionalProperties: false },
);

export const DayDateParamsSchema = Type.Object(
  { date: DateOnlySchema },
  { additionalProperties: false },
);

export type DailyTaskTemplate = Static<typeof DailyTaskTemplateSchema>;
export type DailyTaskTemplateCreateInput = Static<typeof DailyTaskTemplateCreateInputSchema>;
export type DailyTaskTemplateUpdateInput = Static<typeof DailyTaskTemplateUpdateInputSchema>;
export type DailyTaskTemplateListResponse = Static<typeof DailyTaskTemplateListResponseSchema>;
export type DayMode = Static<typeof DayModeSchema>;
export type DayState = Static<typeof DayStateSchema>;
export type DayCloseInput = Static<typeof DayCloseInputSchema>;

export function isDailyTaskTemplate(value: unknown): value is DailyTaskTemplate {
  return Value.Check(DailyTaskTemplateSchema, value);
}

export function isDailyTaskTemplateListResponse(
  value: unknown,
): value is DailyTaskTemplateListResponse {
  return Value.Check(DailyTaskTemplateListResponseSchema, value);
}

export function isDayState(value: unknown): value is DayState {
  return Value.Check(DayStateSchema, value);
}
