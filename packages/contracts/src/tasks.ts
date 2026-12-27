import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import {
  DailyAttributeSchema,
  DateOnlySchema,
  EvidenceDataSchema,
  EvidenceFilenameSchema,
  TaskDetailsSchema,
  TaskTitleSchema,
} from "./common.js";

export const TaskLaneSchema = Type.Union([
  Type.Literal("main"),
  Type.Literal("side"),
  Type.Literal("growth"),
  Type.Literal("routine"),
]);

export const TaskKindSchema = Type.Union([
  Type.Literal("main"),
  Type.Literal("side"),
  Type.Literal("daily"),
]);

export const TaskFormSchema = Type.Union([
  Type.Literal("one_off"),
  Type.Literal("routine"),
  Type.Literal("challenge"),
  Type.Literal("event"),
]);

export const TaskTimeBlockSchema = Type.Union([
  Type.Literal("anytime"),
  Type.Literal("morning"),
  Type.Literal("afternoon"),
  Type.Literal("evening"),
]);

export const TaskStatusSchema = Type.Union([
  Type.Literal("planned"),
  Type.Literal("in_progress"),
  Type.Literal("paused"),
  Type.Literal("interrupted"),
  Type.Literal("completed"),
  Type.Literal("incomplete"),
  Type.Literal("pending_resolution"),
  Type.Literal("abandoned"),
  Type.Literal("closed"),
]);

export const TaskCompletionModeSchema = Type.Union([
  Type.Literal("direct"),
  Type.Literal("result_report"),
]);

export const TaskRewardStatusSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("locked"),
  Type.Literal("available"),
  Type.Literal("claimed"),
  Type.Literal("forfeited"),
]);

export const TaskPenaltyKindSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("money"),
  Type.Literal("physical"),
  Type.Literal("custom"),
]);

export const TaskPenaltyStatusSchema = Type.Union([
  Type.Literal("none"),
  Type.Literal("armed"),
  Type.Literal("pending"),
  Type.Literal("fulfilled"),
  Type.Literal("waived"),
]);

export const TaskSelfAssessmentSchema = Type.Union([
  Type.Literal("basic"),
  Type.Literal("solid"),
  Type.Literal("excellent"),
]);

const TaskRewardTitleSchema = Type.String({ maxLength: 120 });
const TaskPenaltyDetailSchema = Type.String({ maxLength: 300 });
const TaskIncompleteReasonSchema = Type.String({ maxLength: 300 });
const TaskResultSummarySchema = Type.String({ minLength: 1, maxLength: 1000 });
const TaskGoalIdSchema = Type.String({ minLength: 1, maxLength: 64 });
const TaskExperienceSchema = Type.Integer({ minimum: 1, maximum: 100 });
const GrantedExperienceSchema = Type.Integer({ minimum: 0, maximum: 150 });
const PenaltyAmountSchema = Type.Integer({ minimum: 1, maximum: 100_000 });
const TaskInterruptionReasonSchema = Type.String({ minLength: 1, maxLength: 300 });

export const TaskEvidenceKindSchema = Type.Literal("penalty");
export const TaskEvidenceMimeTypeSchema = Type.Union([
  Type.Literal("image/jpeg"),
  Type.Literal("image/png"),
  Type.Literal("image/webp"),
]);

export const TaskSchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    title: TaskTitleSchema,
    details: TaskDetailsSchema,
    goalId: Type.Union([TaskGoalIdSchema, Type.Null()]),
    lane: TaskLaneSchema,
    form: TaskFormSchema,
    kind: TaskKindSchema,
    templateId: Type.Union([Type.String({ minLength: 1, maxLength: 64 }), Type.Null()]),
    scheduledDate: DateOnlySchema,
    timeBlock: TaskTimeBlockSchema,
    completionMode: TaskCompletionModeSchema,
    dailyRequired: Type.Boolean(),
    attribute: DailyAttributeSchema,
    attributeAmount: Type.Integer({ minimum: 0, maximum: 20 }),
    instantReward: Type.String({ maxLength: 120 }),
    experienceReward: TaskExperienceSchema,
    experienceGranted: GrantedExperienceSchema,
    rewardTitle: TaskRewardTitleSchema,
    rewardStatus: TaskRewardStatusSchema,
    penaltyKind: TaskPenaltyKindSchema,
    penaltyDetail: TaskPenaltyDetailSchema,
    penaltyAmount: Type.Union([PenaltyAmountSchema, Type.Null()]),
    penaltyStatus: TaskPenaltyStatusSchema,
    penaltyDueAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    resultSummary: Type.Union([TaskResultSummarySchema, Type.Null()]),
    selfAssessment: Type.Union([TaskSelfAssessmentSchema, Type.Null()]),
    resultSubmittedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    incompleteReason: Type.Union([TaskIncompleteReasonSchema, Type.Null()]),
    startedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    activeStartedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
    focusSeconds: Type.Integer({ minimum: 0 }),
    interruptionCount: Type.Integer({ minimum: 0 }),
    status: TaskStatusSchema,
    createdAt: Type.String({ minLength: 1 }),
    updatedAt: Type.String({ minLength: 1 }),
    completedAt: Type.Union([Type.String({ minLength: 1 }), Type.Null()]),
  },
  { additionalProperties: false },
);

export const TaskCreateInputSchema = Type.Object(
  {
    title: TaskTitleSchema,
    details: TaskDetailsSchema,
    lane: TaskLaneSchema,
    form: TaskFormSchema,
    scheduledDate: DateOnlySchema,
    timeBlock: TaskTimeBlockSchema,
    goalId: Type.Optional(TaskGoalIdSchema),
    completionMode: Type.Optional(TaskCompletionModeSchema),
    experienceReward: Type.Optional(TaskExperienceSchema),
    rewardTitle: Type.Optional(TaskRewardTitleSchema),
    penaltyKind: Type.Optional(TaskPenaltyKindSchema),
    penaltyDetail: Type.Optional(TaskPenaltyDetailSchema),
    penaltyAmount: Type.Optional(PenaltyAmountSchema),
  },
  { additionalProperties: false },
);

export const TaskUpdateInputSchema = Type.Object(
  {
    title: Type.Optional(TaskTitleSchema),
    details: Type.Optional(TaskDetailsSchema),
    lane: Type.Optional(TaskLaneSchema),
    form: Type.Optional(TaskFormSchema),
    scheduledDate: Type.Optional(DateOnlySchema),
    timeBlock: Type.Optional(TaskTimeBlockSchema),
    goalId: Type.Optional(Type.Union([TaskGoalIdSchema, Type.Null()])),
  },
  { additionalProperties: false, minProperties: 1 },
);

export const TaskDateQuerySchema = Type.Object(
  {
    date: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const TaskListResponseSchema = Type.Object(
  {
    tasks: Type.Array(TaskSchema),
  },
  { additionalProperties: false },
);

export const TaskCarryoverInputSchema = Type.Object(
  {
    date: DateOnlySchema,
    taskIds: Type.Optional(
      Type.Array(Type.String({ minLength: 1, maxLength: 64 }), { minItems: 1, maxItems: 100 }),
    ),
    targetDate: Type.Optional(DateOnlySchema),
  },
  { additionalProperties: false },
);

export const TaskCarryoverResponseSchema = Type.Object(
  {
    tasks: Type.Array(TaskSchema),
    mainBecomesSide: Type.Boolean(),
  },
  { additionalProperties: false },
);

export const TaskResultSubmissionInputSchema = Type.Object(
  {
    summary: TaskResultSummarySchema,
    selfAssessment: TaskSelfAssessmentSchema,
  },
  { additionalProperties: false },
);

export const TaskIncompleteInputSchema = Type.Object(
  {
    reason: Type.Optional(TaskIncompleteReasonSchema),
  },
  { additionalProperties: false },
);

export const TaskInterruptionInputSchema = Type.Object(
  {
    reason: TaskInterruptionReasonSchema,
  },
  { additionalProperties: false },
);

export const TaskEvidenceSchema = Type.Object(
  {
    id: Type.String({ minLength: 1, maxLength: 64 }),
    taskId: Type.String({ minLength: 1, maxLength: 64 }),
    taskTitle: TaskTitleSchema,
    kind: TaskEvidenceKindSchema,
    originalFilename: EvidenceFilenameSchema,
    mimeType: TaskEvidenceMimeTypeSchema,
    byteSize: Type.Integer({ minimum: 1, maximum: 5 * 1024 * 1024 }),
    fileUrl: Type.String({ minLength: 1, maxLength: 180 }),
    createdAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const TaskEvidenceCreateInputSchema = Type.Object(
  {
    taskId: Type.String({ minLength: 1, maxLength: 64 }),
    filename: EvidenceFilenameSchema,
    mimeType: TaskEvidenceMimeTypeSchema,
    dataBase64: EvidenceDataSchema,
  },
  { additionalProperties: false },
);

export const TaskEvidenceListResponseSchema = Type.Object(
  { evidence: Type.Array(TaskEvidenceSchema) },
  { additionalProperties: false },
);

export const ProgressRewardSchema = Type.Object(
  {
    taskId: Type.String({ minLength: 1 }),
    taskTitle: TaskTitleSchema,
    rewardTitle: TaskRewardTitleSchema,
  },
  { additionalProperties: false },
);

export const ProgressPenaltySchema = Type.Object(
  {
    taskId: Type.String({ minLength: 1 }),
    taskTitle: TaskTitleSchema,
    kind: TaskPenaltyKindSchema,
    detail: TaskPenaltyDetailSchema,
    amount: Type.Union([PenaltyAmountSchema, Type.Null()]),
    dueAt: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false },
);

export const ProgressSnapshotSchema = Type.Object(
  {
    experience: Type.Integer({ minimum: 0 }),
    availableRewards: Type.Array(ProgressRewardSchema),
    pendingPenalties: Type.Array(ProgressPenaltySchema),
  },
  { additionalProperties: false },
);

export type Task = Static<typeof TaskSchema>;
export type TaskLane = Static<typeof TaskLaneSchema>;
export type TaskKind = Static<typeof TaskKindSchema>;
export type TaskForm = Static<typeof TaskFormSchema>;
export type TaskTimeBlock = Static<typeof TaskTimeBlockSchema>;
export type TaskStatus = Static<typeof TaskStatusSchema>;
export type TaskCompletionMode = Static<typeof TaskCompletionModeSchema>;
export type TaskRewardStatus = Static<typeof TaskRewardStatusSchema>;
export type TaskPenaltyKind = Static<typeof TaskPenaltyKindSchema>;
export type TaskPenaltyStatus = Static<typeof TaskPenaltyStatusSchema>;
export type TaskSelfAssessment = Static<typeof TaskSelfAssessmentSchema>;
export type TaskCreateInput = Static<typeof TaskCreateInputSchema>;
export type TaskUpdateInput = Static<typeof TaskUpdateInputSchema>;
export type TaskDateQuery = Static<typeof TaskDateQuerySchema>;
export type TaskListResponse = Static<typeof TaskListResponseSchema>;
export type TaskCarryoverInput = Static<typeof TaskCarryoverInputSchema>;
export type TaskCarryoverResponse = Static<typeof TaskCarryoverResponseSchema>;
export type TaskResultSubmissionInput = Static<typeof TaskResultSubmissionInputSchema>;
export type TaskIncompleteInput = Static<typeof TaskIncompleteInputSchema>;
export type TaskInterruptionInput = Static<typeof TaskInterruptionInputSchema>;
export type TaskEvidence = Static<typeof TaskEvidenceSchema>;
export type TaskEvidenceCreateInput = Static<typeof TaskEvidenceCreateInputSchema>;
export type TaskEvidenceListResponse = Static<typeof TaskEvidenceListResponseSchema>;
export type TaskEvidenceMimeType = Static<typeof TaskEvidenceMimeTypeSchema>;
export type ProgressReward = Static<typeof ProgressRewardSchema>;
export type ProgressPenalty = Static<typeof ProgressPenaltySchema>;
export type ProgressSnapshot = Static<typeof ProgressSnapshotSchema>;

export function isTask(value: unknown): value is Task {
  return Value.Check(TaskSchema, value);
}

export function isTaskListResponse(value: unknown): value is TaskListResponse {
  return Value.Check(TaskListResponseSchema, value);
}

export function isTaskCarryoverResponse(value: unknown): value is TaskCarryoverResponse {
  return Value.Check(TaskCarryoverResponseSchema, value);
}

export function isProgressSnapshot(value: unknown): value is ProgressSnapshot {
  return Value.Check(ProgressSnapshotSchema, value);
}

export function isTaskEvidence(value: unknown): value is TaskEvidence {
  return Value.Check(TaskEvidenceSchema, value);
}

export function isTaskEvidenceListResponse(value: unknown): value is TaskEvidenceListResponse {
  return Value.Check(TaskEvidenceListResponseSchema, value);
}
