import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { DateOnlySchema, TaskDetailsSchema, TaskIdParamsSchema, TaskTitleSchema } from "./common.js";
import { TaskFormSchema, TaskLaneSchema, TaskSchema, TaskTimeBlockSchema } from "./tasks.js";

export const AiProposalStatusSchema = Type.Union([
  Type.Literal("pending"),
  Type.Literal("accepted"),
  Type.Literal("dismissed"),
]);

export const AiTaskPlanRequestSchema = Type.Object(
  {
    title: TaskTitleSchema,
    details: TaskDetailsSchema,
    scheduledDate: DateOnlySchema,
  },
  { additionalProperties: false },
);

export const AiInterruptionRequestSchema = Type.Object(
  {
    message: Type.String({ minLength: 1, maxLength: 1000 }),
    taskId: Type.Optional(Type.String({ minLength: 1, maxLength: 64 })),
  },
  { additionalProperties: false },
);

export const AiTaskPlanContentSchema = Type.Object(
  {
    analysis: Type.String({ minLength: 1, maxLength: 600 }),
    suggestedLane: TaskLaneSchema,
    suggestedForm: TaskFormSchema,
    suggestedTimeBlock: TaskTimeBlockSchema,
    suggestedSteps: Type.Array(
      Type.Object(
        {
          title: Type.String({ minLength: 1, maxLength: 120 }),
          details: Type.String({ maxLength: 600 }),
        },
        { additionalProperties: false },
      ),
      { maxItems: 5 },
    ),
  },
  { additionalProperties: false },
);

export const AiInterruptionContentSchema = Type.Object(
  {
    summary: Type.String({ minLength: 1, maxLength: 400 }),
    suggestedAction: Type.Union([
      Type.Literal("keep"),
      Type.Literal("reduce"),
      Type.Literal("reschedule"),
      Type.Literal("pause"),
    ]),
    suggestedAdjustment: Type.String({ minLength: 1, maxLength: 600 }),
  },
  { additionalProperties: false },
);

export const AiTaskPlanProposalSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    kind: Type.Literal("task_plan"),
    status: AiProposalStatusSchema,
    request: AiTaskPlanRequestSchema,
    content: AiTaskPlanContentSchema,
    createdAt: Type.String({ minLength: 1 }),
    resolvedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const AiInterruptionProposalSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    kind: Type.Literal("interruption"),
    status: AiProposalStatusSchema,
    request: AiInterruptionRequestSchema,
    content: AiInterruptionContentSchema,
    createdAt: Type.String({ minLength: 1 }),
    resolvedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const AiProposalSchema = Type.Union([AiTaskPlanProposalSchema, AiInterruptionProposalSchema]);

export const AiProposalListResponseSchema = Type.Object(
  {
    proposals: Type.Array(AiProposalSchema),
  },
  { additionalProperties: false },
);

export const AiProposalIdParamsSchema = TaskIdParamsSchema;

export const AiInterruptionApplyInputSchema = Type.Object(
  {
    action: Type.Union([
      Type.Literal("keep"),
      Type.Literal("reduce"),
      Type.Literal("reschedule"),
      Type.Literal("pause"),
    ]),
    scheduledDate: Type.Optional(DateOnlySchema),
    title: Type.Optional(TaskTitleSchema),
    details: Type.Optional(TaskDetailsSchema),
  },
  { additionalProperties: false },
);

export const AiInterruptionApplyResponseSchema = Type.Object(
  {
    proposal: AiInterruptionProposalSchema,
    task: Type.Union([TaskSchema, Type.Null()]),
  },
  { additionalProperties: false },
);

export type AiProposalStatus = Static<typeof AiProposalStatusSchema>;
export type AiTaskPlanRequest = Static<typeof AiTaskPlanRequestSchema>;
export type AiInterruptionRequest = Static<typeof AiInterruptionRequestSchema>;
export type AiTaskPlanContent = Static<typeof AiTaskPlanContentSchema>;
export type AiInterruptionContent = Static<typeof AiInterruptionContentSchema>;
export type AiTaskPlanProposal = Static<typeof AiTaskPlanProposalSchema>;
export type AiInterruptionProposal = Static<typeof AiInterruptionProposalSchema>;
export type AiProposal = Static<typeof AiProposalSchema>;
export type AiProposalListResponse = Static<typeof AiProposalListResponseSchema>;
export type AiInterruptionApplyInput = Static<typeof AiInterruptionApplyInputSchema>;
export type AiInterruptionApplyResponse = Static<typeof AiInterruptionApplyResponseSchema>;

export function isAiTaskPlanContent(value: unknown): value is AiTaskPlanContent {
  return Value.Check(AiTaskPlanContentSchema, value);
}

export function isAiInterruptionContent(value: unknown): value is AiInterruptionContent {
  return Value.Check(AiInterruptionContentSchema, value);
}

export function isAiProposal(value: unknown): value is AiProposal {
  return Value.Check(AiProposalSchema, value);
}

export function isAiTaskPlanProposal(value: unknown): value is AiTaskPlanProposal {
  return isAiProposal(value) && value.kind === "task_plan";
}

export function isAiInterruptionProposal(value: unknown): value is AiInterruptionProposal {
  return isAiProposal(value) && value.kind === "interruption";
}

export function isAiProposalListResponse(value: unknown): value is AiProposalListResponse {
  return Value.Check(AiProposalListResponseSchema, value);
}

export function isAiInterruptionApplyResponse(value: unknown): value is AiInterruptionApplyResponse {
  return Value.Check(AiInterruptionApplyResponseSchema, value);
}
